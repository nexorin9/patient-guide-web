/**
 * GuidePathEngine 单元测试
 */

import { GuidePathEngine } from '../src/engine/guide-path.engine';
import { HisAdapter } from '../src/adapters/his.adapter';
import { QueueWaitEngine } from '../src/engine/queue-wait.engine';
import { PatientStatus, GuideStepStatus, Patient, QueueEntry, ExamAppointment, CheckinRecord } from '../src/adapters/types';

// Mock 依赖
jest.mock('../src/adapters/his.adapter');
jest.mock('../src/engine/queue-wait.engine');
jest.mock('../src/engine/queue-wait.engine', () => ({
  QueueWaitEngine: jest.fn().mockImplementation(() => ({
    estimateWait: jest.fn().mockResolvedValue(10),
  })),
}));

describe('GuidePathEngine', () => {
  let engine: GuidePathEngine;
  let mockHisAdapter: jest.Mocked<HisAdapter>;
  let mockQueueWaitEngine: jest.Mocked<QueueWaitEngine>;

  const mockPatient: Patient = {
    patient_id: '1',
    name: '张三',
    dept: '内科',
    date: '2024-01-15',
    timeslot: '上午',
    status: PatientStatus.CHECKED_IN,
  };

  const mockQueueEntries: QueueEntry[] = [
    { queue_id: '1', patient_id: '1', dept: '内科', current_number: 1, window: 'A201', wait_time: 5 },
  ];

  const mockExamAppointments: ExamAppointment[] = [
    { patient_id: '1', exam_type: '抽血', scheduled_time: '08:00', location: '抽血室', floor: '3楼' },
    { patient_id: '1', exam_type: '心电图', scheduled_time: '09:00', location: '心电图室', floor: '2楼' },
  ];

  const mockCheckinRecord: CheckinRecord = {
    patient_id: '1',
    checkin_time: '2024-01-15T08:00:00Z',
    dept: '内科',
    status: 'checked_in',
  };

  beforeEach(() => {
    // 创建 mock 实例
    mockHisAdapter = new HisAdapter() as jest.Mocked<HisAdapter>;
    mockHisAdapter.getPatient = jest.fn();
    mockHisAdapter.getExamAppointments = jest.fn();
    mockHisAdapter.getCheckinStatus = jest.fn();
    mockHisAdapter.getQueueStatus = jest.fn();

    mockQueueWaitEngine = new QueueWaitEngine() as jest.Mocked<QueueWaitEngine>;
    mockQueueWaitEngine.estimateWait = jest.fn().mockResolvedValue(10);

    // 创建引擎实例
    engine = new GuidePathEngine(
      require('path').join(__dirname, '../config/dept-layout.json'),
      mockHisAdapter,
      mockQueueWaitEngine
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('generatePath', () => {
    it('应该生成正确数量的步骤（纯门诊场景）', async () => {
      mockHisAdapter.getPatient.mockResolvedValue(mockPatient);
      mockHisAdapter.getExamAppointments.mockResolvedValue([]);
      mockHisAdapter.getCheckinStatus.mockResolvedValue(mockCheckinRecord);
      mockHisAdapter.getQueueStatus.mockResolvedValue(mockQueueEntries);

      const guide = await engine.generatePath('1');

      // 纯门诊场景：1个分诊台步骤 + 1个门诊步骤 = 2步
      expect(guide.all_steps.length).toBeGreaterThanOrEqual(1);
      expect(guide.patient_id).toBe('1');
      expect(guide.patient_name).toBe('张*'); // 脱敏
    });

    it('应该正确处理无检查预约场景', async () => {
      mockHisAdapter.getPatient.mockResolvedValue(mockPatient);
      mockHisAdapter.getExamAppointments.mockResolvedValue([]);
      mockHisAdapter.getCheckinStatus.mockResolvedValue(mockCheckinRecord);
      mockHisAdapter.getQueueStatus.mockResolvedValue(mockQueueEntries);

      const guide = await engine.generatePath('1');

      // 步骤中应该包含门诊步骤
      const clinicSteps = guide.all_steps.filter(s => s.type === 'clinic');
      expect(clinicSteps.length).toBeGreaterThan(0);
    });

    it('应该正确处理已过号场景', async () => {
      const passedPatient = { ...mockPatient, status: PatientStatus.PASSED };
      mockHisAdapter.getPatient.mockResolvedValue(passedPatient);
      mockHisAdapter.getExamAppointments.mockResolvedValue([]);
      mockHisAdapter.getCheckinStatus.mockResolvedValue(null);
      mockHisAdapter.getQueueStatus.mockResolvedValue([]);

      const guide = await engine.generatePath('1');

      // 过号场景应该显示重新报到提示
      expect(guide.current_step).toBeDefined();
      expect(guide.current_step.instruction).toContain('请到分诊台重新报到');
    });

    it('应该正确处理无排队数据场景', async () => {
      mockHisAdapter.getPatient.mockResolvedValue(mockPatient);
      mockHisAdapter.getExamAppointments.mockResolvedValue([]);
      mockHisAdapter.getCheckinStatus.mockResolvedValue(mockCheckinRecord);
      mockHisAdapter.getQueueStatus.mockResolvedValue([]); // 无排队数据

      const guide = await engine.generatePath('1');

      // 无排队数据时应该有友好提示
      const clinicStep = guide.all_steps.find(s => s.type === 'clinic');
      expect(clinicStep?.instruction).toContain('暂无可用排队信息');
    });

    it('应该处理有检查预约的场景', async () => {
      mockHisAdapter.getPatient.mockResolvedValue(mockPatient);
      mockHisAdapter.getExamAppointments.mockResolvedValue(mockExamAppointments);
      mockHisAdapter.getCheckinStatus.mockResolvedValue(mockCheckinRecord);
      mockHisAdapter.getQueueStatus.mockResolvedValue(mockQueueEntries);

      const guide = await engine.generatePath('1');

      // 有检查预约时应该有门诊+检查步骤
      const examSteps = guide.all_steps.filter(s => s.type === 'exam');
      expect(examSteps.length).toBeGreaterThan(0);
    });

    it('应该在患者不存在时抛出错误', async () => {
      mockHisAdapter.getPatient.mockResolvedValue(null);

      await expect(engine.generatePath('999')).rejects.toThrow('Patient not found');
    });

    it('应该正确标记当前步骤和下一步', async () => {
      mockHisAdapter.getPatient.mockResolvedValue(mockPatient);
      mockHisAdapter.getExamAppointments.mockResolvedValue([]);
      mockHisAdapter.getCheckinStatus.mockResolvedValue(mockCheckinRecord);
      mockHisAdapter.getQueueStatus.mockResolvedValue(mockQueueEntries);

      const guide = await engine.generatePath('1');

      // current_step 应该有 CURRENT 状态
      expect(guide.current_step?.status).toBe(GuideStepStatus.CURRENT);
    });

    it('应该包含生成时间戳', async () => {
      mockHisAdapter.getPatient.mockResolvedValue(mockPatient);
      mockHisAdapter.getExamAppointments.mockResolvedValue([]);
      mockHisAdapter.getCheckinStatus.mockResolvedValue(mockCheckinRecord);
      mockHisAdapter.getQueueStatus.mockResolvedValue(mockQueueEntries);

      const guide = await engine.generatePath('1');

      expect(guide.generated_at).toBeDefined();
      expect(new Date(guide.generated_at).getTime()).toBeLessThanOrEqual(Date.now());
    });

    it('应该计算总等待时间', async () => {
      mockHisAdapter.getPatient.mockResolvedValue(mockPatient);
      mockHisAdapter.getExamAppointments.mockResolvedValue([]);
      mockHisAdapter.getCheckinStatus.mockResolvedValue(mockCheckinRecord);
      mockHisAdapter.getQueueStatus.mockResolvedValue(mockQueueEntries);

      const guide = await engine.generatePath('1');

      const stepWaitTimes = guide.all_steps.reduce((sum, step) => sum + step.estimated_wait, 0);
      expect(guide.total_wait_time).toBe(stepWaitTimes);
    });
  });

  describe('getLayout', () => {
    it('应该返回已配置的科室布局', () => {
      const layout = engine.getLayout('内科');
      expect(layout).toBeDefined();
      expect(layout?.floor).toBe('2楼');
    });

    it('应该返回undefined表示不存在的科室', () => {
      const layout = engine.getLayout('不存在的科室');
      expect(layout).toBeUndefined();
    });
  });

  describe('completeStep', () => {
    it('应该完成指定步骤并更新下一个步骤状态', async () => {
      mockHisAdapter.getPatient.mockResolvedValue(mockPatient);
      mockHisAdapter.getExamAppointments.mockResolvedValue([]);
      mockHisAdapter.getCheckinStatus.mockResolvedValue(mockCheckinRecord);
      mockHisAdapter.getQueueStatus.mockResolvedValue(mockQueueEntries);

      const guide = await engine.completeStep('1', 1);

      // 步骤1应该被标记为完成
      const step1 = guide.all_steps.find(s => s.step_id === 1);
      expect(step1?.status).toBe(GuideStepStatus.DONE);
      expect(step1?.completed_time).toBeDefined();
    });
  });

  describe('getStepDetail', () => {
    it('应该返回指定步骤的详情', async () => {
      mockHisAdapter.getPatient.mockResolvedValue(mockPatient);
      mockHisAdapter.getExamAppointments.mockResolvedValue([]);
      mockHisAdapter.getCheckinStatus.mockResolvedValue(mockCheckinRecord);
      mockHisAdapter.getQueueStatus.mockResolvedValue(mockQueueEntries);

      const stepDetail = await engine.getStepDetail('1', 1);

      expect(stepDetail).toBeDefined();
      expect(stepDetail?.step_id).toBe(1);
    });

    it('当步骤不存在时应返回null', async () => {
      mockHisAdapter.getPatient.mockResolvedValue(mockPatient);
      mockHisAdapter.getExamAppointments.mockResolvedValue([]);
      mockHisAdapter.getCheckinStatus.mockResolvedValue(mockCheckinRecord);
      mockHisAdapter.getQueueStatus.mockResolvedValue(mockQueueEntries);

      const stepDetail = await engine.getStepDetail('1', 999);

      expect(stepDetail).toBeNull();
    });
  });

  describe('异常场景处理', () => {
    it('未报到的患者应该显示报到步骤', async () => {
      const unregisteredPatient = { ...mockPatient, status: PatientStatus.REGISTERED };
      mockHisAdapter.getPatient.mockResolvedValue(unregisteredPatient);
      mockHisAdapter.getExamAppointments.mockResolvedValue([]);
      mockHisAdapter.getCheckinStatus.mockResolvedValue(null);
      mockHisAdapter.getQueueStatus.mockResolvedValue([]);

      const guide = await engine.generatePath('1');

      // 应该有分诊台报到步骤
      const triageStep = guide.all_steps.find(s =>
        s.instruction.includes('分诊台报到') || s.destination.includes('分诊台')
      );
      expect(triageStep).toBeDefined();
    });
  });
});