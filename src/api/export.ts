/**
 * 数据导出模块
 * 支持导出患者就诊指引为 JSON 或 CSV 格式
 */

import * as fs from 'fs';
import * as path from 'path';
import { GuidePathEngine } from '../engine/guide-path.engine';
import { HisAdapter } from '../adapters/his.adapter';

const adapter = new HisAdapter();
const guideEngine = new GuidePathEngine();

/**
 * 导出患者指引
 * @param patientId 患者ID
 * @param format 导出格式: 'json' | 'csv'
 * @returns 导出内容字符串
 */
export async function exportPatientGuide(patientId: string, format: 'json' | 'csv' = 'json'): Promise<string> {
  // 生成指引
  const guide = await guideEngine.generatePath(patientId);

  if (format === 'csv') {
    return exportToCsv(guide);
  }

  return exportToJson(guide);
}

/**
 * 导出为 JSON 格式
 */
function exportToJson(guide: any): string {
  const exportData = {
    patient_id: guide.patient_id,
    patient_name: guide.patient_name,
    total_wait_time: guide.total_wait_time,
    generated_at: guide.generated_at,
    current_step: guide.current_step,
    next_step: guide.next_step,
    steps: guide.all_steps.map((step: any) => ({
      step_id: step.step_id,
      type: step.type,
      destination: step.destination,
      floor: step.floor,
      window: step.window,
      estimated_wait: step.estimated_wait,
      status: step.status,
      instruction: step.instruction,
      start_time: step.start_time || '',
      completed_time: step.completed_time || '',
    })),
  };

  return JSON.stringify(exportData, null, 2);
}

/**
 * 导出为 CSV 格式
 */
function exportToCsv(guide: any): string {
  const headers = [
    '步骤ID',
    '类型',
    '目的地',
    '楼层',
    '窗口',
    '预计等待(分钟)',
    '状态',
    '指引说明',
    '开始时间',
    '完成时间',
  ];

  const rows: string[][] = [];

  // 添加当前步骤
  if (guide.current_step) {
    const step = guide.current_step;
    rows.push([
      String(step.step_id),
      step.type,
      step.destination,
      step.floor,
      step.window,
      String(step.estimated_wait),
      step.status,
      step.instruction,
      step.start_time || '',
      step.completed_time || '',
    ]);
  }

  // 添加所有步骤
  for (const step of guide.all_steps) {
    // 跳过已添加的当前步骤
    if (guide.current_step && step.step_id === guide.current_step.step_id) {
      continue;
    }
    rows.push([
      String(step.step_id),
      step.type,
      step.destination,
      step.floor,
      step.window,
      String(step.estimated_wait),
      step.status,
      step.instruction,
      step.start_time || '',
      step.completed_time || '',
    ]);
  }

  // 构建 CSV
  const csvLines = [
    `# 患者就诊指引导出`,
    `# 患者ID: ${guide.patient_id}`,
    `# 患者姓名: ${guide.patient_name}`,
    `# 导出时间: ${guide.generated_at}`,
    `# 总等待时间: ${guide.total_wait_time}分钟`,
    '',
    headers.join(','),
    ...rows.map(row => row.map(cell => `"${cell.replace(/"/g, '""')}"`).join(',')),
  ];

  return csvLines.join('\n');
}

/**
 * 保存导出文件
 * @param patientId 患者ID
 * @param format 导出格式
 * @param outputDir 输出目录
 */
export async function saveExportFile(
  patientId: string,
  format: 'json' | 'csv',
  outputDir: string = './exports'
): Promise<string> {
  const content = await exportPatientGuide(patientId, format);

  // 确保输出目录存在
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `guide-${patientId}-${timestamp}.${format}`;
  const filepath = path.join(outputDir, filename);

  fs.writeFileSync(filepath, content, 'utf-8');

  return filepath;
}

/**
 * 获取导出格式的 MIME 类型
 */
export function getContentType(format: 'json' | 'csv'): string {
  return format === 'json' ? 'application/json' : 'text/csv';
}