/**
 * 路径指引引擎
 * 根据患者科室+待做检查，生成有序指引步骤列表
 */

import * as fs from 'fs';
import * as path from 'path';
import { GuideStep, GuideStepStatus, PatientGuide, ExamAppointment, DeptLayout, PatientStatus } from '../adapters/types';
import { HisAdapter } from '../adapters/his.adapter';
import { QueueWaitEngine } from './queue-wait.engine';

// 配置文件路径
const DEFAULT_LAYOUT_PATH = path.join(__dirname, '../../config/dept-layout.json');

export class GuidePathEngine {
  private layouts: Map<string, DeptLayout> = new Map();
  private layoutPath: string;
  private hisAdapter: HisAdapter;
  private queueWaitEngine: QueueWaitEngine;

  constructor(layoutPath: string = DEFAULT_LAYOUT_PATH, hisAdapter?: HisAdapter, queueWaitEngine?: QueueWaitEngine) {
    this.layoutPath = layoutPath;
    this.hisAdapter = hisAdapter || new HisAdapter();
    this.queueWaitEngine = queueWaitEngine || new QueueWaitEngine();
    this.loadLayouts();
  }

  /**
   * 加载科室布局配置
   */
  private loadLayouts(): void {
    try {
      if (fs.existsSync(this.layoutPath)) {
        const layoutData = fs.readFileSync(this.layoutPath, 'utf-8');
        const config = JSON.parse(layoutData);

        // 加载各科室布局
        if (config.layouts) {
          for (const [deptName, layout] of Object.entries(config.layouts)) {
            this.layouts.set(deptName, layout as DeptLayout);
          }
        }
      } else {
        console.warn(`Layout config file not found at ${this.layoutPath}`);
      }
    } catch (error) {
      console.error('Failed to load layout config:', error);
    }
  }

  /**
   * 获取科室布局
   */
  getLayout(dept: string): DeptLayout | undefined {
    return this.layouts.get(dept);
  }

  /**
   * 为患者生成就诊路径指引
   * @param patientId 患者ID
   * @returns 完整指引对象
   */
  async generatePath(patientId: string): Promise<PatientGuide> {
    // 获取患者信息
    const patient = await this.hisAdapter.getPatient(patientId);
    if (!patient) {
      throw new Error(`Patient not found: ${patientId}`);
    }

    // 获取检查预约
    const appointments = await this.hisAdapter.getExamAppointments(patientId);

    // 获取报到状态
    const checkin = await this.hisAdapter.getCheckinStatus(patientId);

    // 生成指引步骤
    const steps: GuideStep[] = [];
    let stepId = 1;

    // 异常场景1: 患者已过号
    if (patient.status === PatientStatus.PASSED) {
      const deptLayout = this.layouts.get(patient.dept);
      const floor = deptLayout?.floor || '2楼';

      steps.push({
        step_id: stepId++,
        type: 'other',
        destination: `${patient.dept}分诊台`,
        floor: floor,
        window: '',
        estimated_wait: 0,
        status: GuideStepStatus.CURRENT,
        instruction: '您的号已过，请到分诊台重新报到',
      });

      return this.buildGuideResult(patientId, patient, steps);
    }

    // 异常场景2: 获取科室排队数据（用于判断是否有排队信息）
    const queueEntries = await this.hisAdapter.getQueueStatus(patient.dept);
    const hasQueueData = queueEntries && queueEntries.length > 0;

    // 获取科室布局（用于后续步骤）
    const deptLayout = this.layouts.get(patient.dept);
    const clinicFloor = deptLayout?.floor || '2楼';
    const clinicWindow = deptLayout?.windows?.[0] || '';

    // Step 1: 如果未报到，先报到
    if (!checkin || patient.status === PatientStatus.REGISTERED) {
      const floor = clinicFloor;
      const window = clinicWindow;

      steps.push({
        step_id: stepId++,
        type: 'clinic',
        destination: `${patient.dept}分诊台`,
        floor: floor,
        window: window,
        estimated_wait: 0,
        status: GuideStepStatus.PENDING,
        instruction: `请前往${floor}${patient.dept}分诊台报到`,
      });
    }

    // Step 2: 到科室就诊（clinicFloor 和 clinicWindow 已在上面定义）

    // 估算等候时间（无排队数据时返回友好提示）
    let waitTime: number;
    let waitInstruction: string;

    if (!hasQueueData) {
      waitTime = 0;
      waitInstruction = '当前暂无可用排队信息，请等候叫号';
    } else {
      waitTime = await this.queueWaitEngine.estimateWait(patient.dept, patientId);
      waitInstruction = `请到${clinicFloor}${patient.dept}门诊等候就诊`;
    }

    const clinicStep: GuideStep = {
      step_id: stepId++,
      type: 'clinic',
      destination: `${patient.dept}门诊`,
      floor: clinicFloor,
      window: clinicWindow,
      estimated_wait: waitTime,
      status: GuideStepStatus.PENDING,
      instruction: waitInstruction,
    };

    // 如果没有检查预约，仅显示门诊步骤
    if (!appointments || appointments.length === 0) {
      steps.push(clinicStep);
      return this.buildGuideResult(patientId, patient, steps);
    }

    // 有检查预约，添加检查步骤
    // 异常场景3: 检查预约尚未到时间
    const now = new Date();
    const currentTimeStr = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;

    // 找出已到时间的预约和未到时间的预约
    const upcomingAppointments: ExamAppointment[] = [];
    const notYetAppointments: ExamAppointment[] = [];

    for (const appt of appointments) {
      if (appt.scheduled_time <= currentTimeStr) {
        upcomingAppointments.push(appt);
      } else {
        notYetAppointments.push(appt);
      }
    }

    // 添加已到时间的检查
    for (const appt of upcomingAppointments) {
      const examFloor = this.getExamFloor(appt.exam_type);
      const examLocation = this.getExamLocation(appt.exam_type);

      steps.push({
        step_id: stepId++,
        type: 'exam',
        destination: examLocation,
        floor: examFloor,
        window: examLocation,
        estimated_wait: 5,
        status: GuideStepStatus.PENDING,
        instruction: `请前往${examFloor}${examLocation}做${appt.exam_type}`,
      });
    }

    // 添加未到时间的预约提示（作为待办步骤）
    for (const appt of notYetAppointments) {
      const examFloor = this.getExamFloor(appt.exam_type);
      const examLocation = this.getExamLocation(appt.exam_type);

      steps.push({
        step_id: stepId++,
        type: 'exam',
        destination: examLocation,
        floor: examFloor,
        window: examLocation,
        estimated_wait: 0,
        status: GuideStepStatus.PENDING,
        instruction: `请在${appt.scheduled_time}前往${examFloor}${examLocation}做${appt.exam_type}`,
      });
    }

    // 将门诊步骤插入到适当位置（检查之前或作为第一个步骤）
    steps.unshift(clinicStep);

    return this.buildGuideResult(patientId, patient, steps);
  }

  /**
   * 构建指引结果对象
   */
  private buildGuideResult(patientId: string, patient: any, steps: GuideStep[]): PatientGuide {
    // 更新步骤状态
    this.updateStepStatuses(steps);

    // 计算总等候时间
    const totalWaitTime = steps.reduce((sum, step) => sum + step.estimated_wait, 0);

    // 找出当前步骤和下一步
    const currentStep = steps.find(s => s.status === GuideStepStatus.CURRENT) || steps[0];
    const nextStep = steps.find(s => s.status === GuideStepStatus.PENDING && s.step_id > currentStep?.step_id);

    return {
      patient_id: patientId,
      patient_name: this.maskName(patient.name),
      current_step: currentStep,
      next_step: nextStep,
      all_steps: steps,
      total_wait_time: totalWaitTime,
      generated_at: new Date().toISOString(),
    };
  }

  /**
   * 更新步骤状态
   */
  private updateStepStatuses(steps: GuideStep[]): void {
    if (steps.length === 0) return;

    // 第一个待处理步骤设为当前
    const firstPendingIndex = steps.findIndex(s => s.status === GuideStepStatus.PENDING);
    if (firstPendingIndex >= 0) {
      steps[firstPendingIndex].status = GuideStepStatus.CURRENT;
    }

    // 已完成的步骤标记
    for (let i = 0; i < firstPendingIndex; i++) {
      steps[i].status = GuideStepStatus.DONE;
      steps[i].completed_time = new Date().toISOString();
    }
  }

  /**
   * 获取检查类型的所在楼层
   */
  private getExamFloor(examType: string): string {
    const examFloors: Record<string, string> = {
      '抽血': '3楼',
      '心电图': '2楼',
      'B超': '3楼',
      'CT': '1楼',
      'X光': '1楼',
      'MRI': '1楼',
      '验血': '3楼',
    };
    return examFloors[examType] || '3楼';
  }

  /**
   * 获取检查类型的检查地点
   */
  private getExamLocation(examType: string): string {
    const examLocations: Record<string, string> = {
      '抽血': '抽血室',
      '心电图': '心电图室',
      'B超': 'B超室',
      'CT': 'CT室',
      'X光': 'X光室',
      'MRI': 'MRI室',
      '验血': '抽血室',
    };
    return examLocations[examType] || examType + '室';
  }

  /**
   * 脱敏患者姓名
   */
  private maskName(name: string): string {
    if (!name || name.length === 0) return '*';
    return name[0] + '*';
  }

  /**
   * 完成一个步骤
   */
  async completeStep(patientId: string, stepId: number): Promise<PatientGuide> {
    const guide = await this.generatePath(patientId);
    const step = guide.all_steps.find(s => s.step_id === stepId);

    if (step) {
      step.status = GuideStepStatus.DONE;
      step.completed_time = new Date().toISOString();

      // 找出下一个步骤并设为当前
      const nextPendingStep = guide.all_steps.find(s => s.status === GuideStepStatus.PENDING);
      if (nextPendingStep) {
        nextPendingStep.status = GuideStepStatus.CURRENT;
        nextPendingStep.start_time = new Date().toISOString();
      }

      guide.current_step = nextPendingStep || step;
    }

    return guide;
  }

  /**
   * 获取步骤详情
   */
  async getStepDetail(patientId: string, stepId: number): Promise<GuideStep | null> {
    const guide = await this.generatePath(patientId);
    return guide.all_steps.find(s => s.step_id === stepId) || null;
  }
}

// 导出单例
export const guidePathEngine = new GuidePathEngine();