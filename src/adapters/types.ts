/**
 * 门诊患者实时就诊指引 - 核心类型定义
 */

// 患者状态枚举
export enum PatientStatus {
  REGISTERED = 'registered',      // 已挂号
  CHECKED_IN = 'checked_in',      // 已报到
  IN_QUEUE = 'in_queue',          // 候诊中
  CALLED = 'called',              // 已叫号
  SEEN = 'seen',                 // 已就诊
  PASSED = 'passed',             // 已过号
}

// 患者类型
export interface Patient {
  patient_id: string;      // 挂号ID
  name: string;            // 患者姓名
  dept: string;            // 挂号科室
  date: string;            // 就诊日期 (YYYY-MM-DD)
  timeslot: string;        // 时段 (上午/下午/晚间)
  status: PatientStatus;   // 当前状态
}

// 排队条目类型
export interface QueueEntry {
  queue_id: string;           // 排队ID
  patient_id: string;         // 患者ID
  dept: string;               // 科室
  current_number: number;     // 当前叫号
  window: string;             // 窗口号
  wait_time: number;          // 预估等待时间（分钟）
}

// 检查预约类型
export interface ExamAppointment {
  patient_id: string;         // 患者ID
  exam_type: string;          // 检查类型（如：抽血/心电图/B超/CT）
  scheduled_time: string;     // 预约时间 (HH:MM)
  location: string;           // 检查地点
  floor: string;              // 楼层
}

// 报到记录类型
export interface CheckinRecord {
  patient_id: string;         // 患者ID
  checkin_time: string;       // 报到时间 (ISO string)
  dept: string;               // 报到科室
  status: string;             // 报到状态
}

// 指引步骤状态枚举
export enum GuideStepStatus {
  PENDING = 'pending',        // 待做
  CURRENT = 'current',       // 进行中
  DONE = 'done',             // 已完成
  SKIPPED = 'skipped',        // 已跳过
}

// 指引步骤类型（用于路径指引引擎）
export interface GuideStep {
  step_id: number;            // 步骤序号
  type: 'clinic' | 'exam' | 'pharmacy' | 'payment' | 'other';
  destination: string;        // 目的地名称
  floor: string;              // 目标楼层
  window: string;             // 窗口/科室编号
  estimated_wait: number;     // 预估等待时间（分钟）
  status: GuideStepStatus;    // 步骤状态
  instruction: string;        // 指引说明
  start_time?: string;        // 开始时间（当status为current时）
  completed_time?: string;    // 完成时间（当status为done时）
}

// 完整指引类型
export interface PatientGuide {
  patient_id: string;
  patient_name: string;       // 脱敏后
  current_step: GuideStep;    // 当前步骤
  next_step?: GuideStep;      // 下一步（如有）
  all_steps: GuideStep[];     // 所有步骤
  total_wait_time: number;    // 总预计等待时间
  generated_at: string;       // 指引生成时间
}

// 科室等候配置
export interface DeptConfig {
  avg_service_time: number;    // 平均接诊时长（分钟）
  open_hours: {
    morning: string;           // 上午营业时间
    afternoon: string;         // 下午营业时间
  };
}

// 科室布局配置
export interface DeptLayout {
  dept: string;               // 科室名称
  floor: string;              // 楼层
  windows: string[];          // 可用窗口列表
  exam_rooms?: string[];      // 检查室（若有）
}

// API响应类型
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

// 健康检查响应
export interface HealthResponse {
  status: 'ok' | 'error';
  uptime: number;
  timestamp: string;
  version: string;
}