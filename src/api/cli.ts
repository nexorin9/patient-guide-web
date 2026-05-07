/**
 * CLI 命令行工具
 * 支持查询患者指引、科室排队、患者列表等
 *
 * 用法:
 *   npx ts-node src/api/cli.ts guide <patientId>    - 查询患者指引
 *   npx ts-node src/api/cli.ts queue <dept>        - 查询科室排队
 *   npx ts-node src/api/cli.ts list                - 列出所有患者
 *   npx ts-node src/api/cli.ts patient <patientId>  - 查询患者信息
 */

import { HisAdapter } from '../adapters/his.adapter';
import { GuidePathEngine } from '../engine/guide-path.engine';
import { exportPatientGuide, saveExportFile } from './export';
import * as readline from 'readline';

// 颜色输出
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
  red: '\x1b[31m',
  magenta: '\x1b[35m',
};

function colorize(text: string, color: keyof typeof colors): string {
  return `${colors[color]}${text}${colors.reset}`;
}

// 创建 HisAdapter 和 GuidePathEngine 实例
const adapter = new HisAdapter();
const guideEngine = new GuidePathEngine();

/**
 * 格式化输出患者信息
 */
function formatPatient(patient: any): string {
  const statusColors: Record<string, keyof typeof colors> = {
    registered: 'yellow',
    checked_in: 'blue',
    in_queue: 'cyan',
    called: 'green',
    seen: 'green',
    passed: 'red',
  };
  const statusColor = statusColors[patient.status] || 'yellow';

  return `
  患者ID: ${colorize(patient.patient_id, 'bright')}
  姓名: ${patient.name}
  科室: ${patient.dept}
  就诊日期: ${patient.date}
  时段: ${patient.timeslot}
  状态: ${colorize(patient.status, statusColor)}
  `.trim();
}

/**
 * 格式化输出排队信息
 */
function formatQueueEntry(entry: any): string {
  return `  排队号: ${colorize(entry.queue_id, 'bright')} | 窗口: ${entry.window} | 等待: ${colorize(`${entry.wait_time}分钟`, 'yellow')}`;
}

/**
 * 格式化输出指引步骤
 */
function formatGuideStep(step: any, index: number): string {
  const statusIcons: Record<string, string> = {
    pending: '⏳',
    current: '▶️',
    done: '✅',
    skipped: '⏭️',
  };
  const icon = statusIcons[step.status] || '⏳';

  return `
  步骤 ${index + 1}: ${icon} ${colorize(step.destination, 'bright')} (${step.floor})
    类型: ${step.type}
    窗口: ${step.window}
    预计等待: ${colorize(`${step.estimated_wait}分钟`, 'yellow')}
    状态: ${step.status}
    指引: ${step.instruction}
  `.trim();
}

/**
 * 格式化输出完整指引
 */
function formatGuide(guide: any): string {
  const lines = [
    '',
    colorize('═══════════════════════════════════════════', 'cyan'),
    colorize('          患者就诊指引', 'bright'),
    colorize('═══════════════════════════════════════════', 'cyan'),
    '',
    `患者ID: ${colorize(guide.patient_id, 'bright')} | ${guide.patient_name}`,
    `生成时间: ${guide.generated_at}`,
    `总预计等待: ${colorize(`${guide.total_wait_time}分钟`, 'yellow')}`,
    '',
    colorize('▶ 当前步骤', 'green'),
    formatGuideStep(guide.current_step, 0),
  ];

  if (guide.next_step) {
    lines.push('');
    lines.push(colorize('⏭ 下一步', 'blue'));
    lines.push(formatGuideStep(guide.next_step, 1));
  }

  if (guide.all_steps && guide.all_steps.length > 0) {
    lines.push('');
    lines.push(colorize('📋 所有步骤', 'cyan'));
    guide.all_steps.forEach((step: any, index: number) => {
      lines.push(formatGuideStep(step, index));
    });
  }

  lines.push('');
  lines.push(colorize('═══════════════════════════════════════════', 'cyan'));
  lines.push('');

  return lines.join('\n');
}

/**
 * 解析命令行参数
 */
function parseArgs(argv: string[]): { command: string; args: string[] } {
  const command = argv[2] || 'help';
  const args = argv.slice(3);
  return { command, args };
}

/**
 * 显示帮助信息
 */
function showHelp(): void {
  console.log(`
${colorize('门诊患者实时就诊指引 CLI', 'bright')}
${colorize('═══════════════════════════════════════════', 'cyan')}

用法:
  ${colorize('npx ts-node src/api/cli.ts', 'blue')} <command> [options]

命令:
  ${colorize('guide', 'green')} <patientId>    查询患者就诊指引
  ${colorize('queue', 'yellow')} <dept>        查询科室排队状态
  ${colorize('list', 'cyan')}                 列出所有患者
  ${colorize('patient', 'blue')} <patientId>  查询患者详细信息
  ${colorize('export', 'magenta')} <patientId> [--format json|csv]  导出患者指引
  ${colorize('help', 'reset')}                显示帮助信息

示例:
  ${colorize('npx ts-node src/api/cli.ts guide 1', 'blue')}
  ${colorize('npx ts-node src/api/cli.ts queue 内科', 'yellow')}
  ${colorize('npx ts-node src/api/cli.ts list', 'cyan')}
  ${colorize('npx ts-node src/api/cli.ts export 1', 'magenta')}
  ${colorize('npx ts-node src/api/cli.ts export 1 --format csv', 'magenta')}
  `);
}

/**
 * 命令: guide <patientId>
 */
async function cmdGuide(patientId: string): Promise<void> {
  if (!patientId) {
    console.error(colorize('错误: 需要提供患者ID', 'red'));
    console.log('用法: npx ts-node src/api/cli.ts guide <patientId>');
    return;
  }

  if (!/^\d+$/.test(patientId)) {
    console.error(colorize('错误: 患者ID必须是数字', 'red'));
    return;
  }

  try {
    await adapter.connect();
    const guide = await guideEngine.generatePath(patientId);
    console.log(formatGuide(guide));
  } catch (error: any) {
    if (error.message?.includes('Patient not found')) {
      console.error(colorize(`患者不存在: ${patientId}`, 'red'));
    } else {
      console.error(colorize(`查询指引失败: ${error.message}`, 'red'));
    }
  }
}

/**
 * 命令: queue <dept>
 */
async function cmdQueue(dept: string): Promise<void> {
  if (!dept) {
    console.error(colorize('错误: 需要提供科室名称', 'red'));
    console.log('用法: npx ts-node src/api/cli.ts queue <dept>');
    return;
  }

  try {
    await adapter.connect();
    const entries = await adapter.getQueueStatus(dept);

    if (entries.length === 0) {
      console.log(colorize(`科室 "${dept}" 暂无排队信息`, 'yellow'));
      return;
    }

    console.log(`
${colorize('═══════════════════════════════════════════', 'cyan')}
${colorize(`  科室: ${dept}`, 'bright')} - 排队信息
${colorize('═══════════════════════════════════════════', 'cyan')}
${entries.map(formatQueueEntry).join('\n')}
`);
  } catch (error: any) {
    console.error(colorize(`查询排队失败: ${error.message}`, 'red'));
  }
}

/**
 * 命令: list
 */
async function cmdList(): Promise<void> {
  try {
    await adapter.connect();
    const patients = await adapter.getAllPatients();

    if (patients.length === 0) {
      console.log(colorize('暂无患者数据', 'yellow'));
      return;
    }

    console.log(`
${colorize('═══════════════════════════════════════════', 'cyan')}
${colorize(`  患者列表 (共 ${patients.length} 人)`, 'bright')}
${colorize('═══════════════════════════════════════════', 'cyan')}
${patients.map((p, i) => `  ${i + 1}. ${colorize(p.patient_id.padEnd(6), 'bright')} | ${p.name} | ${p.dept} | ${p.status}`).join('\n')}
`);
  } catch (error: any) {
    console.error(colorize(`获取列表失败: ${error.message}`, 'red'));
  }
}

/**
 * 命令: patient <patientId>
 */
async function cmdPatient(patientId: string): Promise<void> {
  if (!patientId) {
    console.error(colorize('错误: 需要提供患者ID', 'red'));
    console.log('用法: npx ts-node src/api/cli.ts patient <patientId>');
    return;
  }

  if (!/^\d+$/.test(patientId)) {
    console.error(colorize('错误: 患者ID必须是数字', 'red'));
    return;
  }

  try {
    await adapter.connect();
    const patient = await adapter.getPatient(patientId);

    if (!patient) {
      console.error(colorize(`患者不存在: ${patientId}`, 'red'));
      return;
    }

    console.log(`
${colorize('═══════════════════════════════════════════', 'cyan')}
${colorize('  患者信息', 'bright')}
${colorize('═══════════════════════════════════════════', 'cyan')}
${formatPatient(patient)}
`);
  } catch (error: any) {
    console.error(colorize(`查询患者失败: ${error.message}`, 'red'));
  }
}

/**
 * 主函数
 */
async function main(): Promise<void> {
  const { command, args } = parseArgs(process.argv);

  switch (command) {
    case 'guide':
      await cmdGuide(args[0]);
      break;
    case 'queue':
      await cmdQueue(args[0]);
      break;
    case 'list':
      await cmdList();
      break;
    case 'patient':
      await cmdPatient(args[0]);
      break;
    case 'export':
      await cmdExport(args[0], args[1]);
      break;
    case 'help':
    default:
      showHelp();
  }

  // 关闭数据库连接
  adapter.disconnect();
}

/**
 * 命令: export <patientId> [--format json|csv]
 */
async function cmdExport(patientId: string, formatArg?: string): Promise<void> {
  if (!patientId) {
    console.error(colorize('错误: 需要提供患者ID', 'red'));
    console.log('用法: npx ts-node src/api/cli.ts export <patientId> [--format json|csv]');
    return;
  }

  if (!/^\d+$/.test(patientId)) {
    console.error(colorize('错误: 患者ID必须是数字', 'red'));
    return;
  }

  // 解析格式参数
  let format: 'json' | 'csv' = 'json';
  if (formatArg === '--format' || formatArg === '-f') {
    // format 是下一个参数
  } else if (formatArg?.startsWith('--format=')) {
    const f = formatArg.split('=')[1];
    if (f === 'csv') format = 'csv';
  } else if (formatArg === 'csv') {
    format = 'csv';
  }

  try {
    await adapter.connect();

    // 获取格式（如果通过第二个参数传递）
    const formatIndex = process.argv.indexOf('--format');
    if (formatIndex !== -1 && process.argv[formatIndex + 1]) {
      const f = process.argv[formatIndex + 1];
      if (f === 'csv') format = 'csv';
    }

    const content = await exportPatientGuide(patientId, format);

    if (format === 'csv') {
      console.log(colorize('CSV 导出内容:', 'cyan'));
      console.log(content);
    } else {
      // JSON 格式化输出
      const parsed = JSON.parse(content);
      console.log(colorize('患者就诊指引导出 (JSON):', 'cyan'));
      console.log(JSON.stringify(parsed, null, 2));
    }

    console.log(colorize('\n如需保存到文件，请使用: patient-guide-web cli export <patientId> --format json|csv', 'yellow'));
  } catch (error: any) {
    if (error.message?.includes('Patient not found')) {
      console.error(colorize(`患者不存在: ${patientId}`, 'red'));
    } else {
      console.error(colorize(`导出失败: ${error.message}`, 'red'));
    }
  }
}

// 运行 CLI
main().catch(console.error);