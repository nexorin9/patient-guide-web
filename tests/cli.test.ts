/**
 * CLI 命令行工具集成测试
 * 通过子进程执行真实的 CLI 命令并验证输出
 */

import { spawn } from 'child_process';
import path from 'path';

const CLI_SCRIPT = path.join(__dirname, '../src/api/cli.ts');
const PROJECT_ROOT = path.join(__dirname, '..');

/**
 * 执行 CLI 命令并返回输出
 */
function runCli(args: string[]): Promise<{ stdout: string; stderr: string; exitCode: number }> {
  return new Promise((resolve) => {
    const stdout: string[] = [];
    const stderr: string[] = [];

    // 使用 npm run cli 方式执行
    const child = spawn('npx', ['ts-node', CLI_SCRIPT, ...args], {
      cwd: PROJECT_ROOT,
      shell: true,
      env: { ...process.env, DATABASE_PATH: path.join(PROJECT_ROOT, 'data/mock.db') },
    });

    child.stdout.on('data', (data) => {
      stdout.push(data.toString());
    });

    child.stderr.on('data', (data) => {
      stderr.push(data.toString());
    });

    child.on('close', (code) => {
      resolve({
        stdout: stdout.join(''),
        stderr: stderr.join(''),
        exitCode: code ?? 0,
      });
    });

    child.on('error', (err) => {
      resolve({
        stdout: '',
        stderr: err.message,
        exitCode: 1,
      });
    });
  });
}

describe('CLI 工具测试', () => {
  describe('guide 命令', () => {
    it('应该返回患者指引信息当 patientId=1 存在时', async () => {
      const result = await runCli(['guide', '1']);

      // 验证命令执行成功
      expect(result.exitCode).toBe(0);
      // 验证输出包含指引相关信息
      expect(result.stdout).toContain('患者');
    }, 30000);

    it('应该输出错误当 patientId 不存在时', async () => {
      const result = await runCli(['guide', '99999']);

      // 验证命令执行完成
      expect(result.exitCode).toBe(0);
      // 验证输出包含患者不存在提示
      expect(result.stdout + result.stderr).toMatch(/患者不存在|错误/);
    }, 30000);

    it('应该输出错误当 patientId 格式无效时', async () => {
      const result = await runCli(['guide', 'abc']);

      // 验证命令执行完成
      expect(result.exitCode).toBe(0);
      // 验证输出包含格式错误提示
      expect(result.stdout + result.stderr).toMatch(/患者ID.*数字|错误/);
    }, 30000);

    it('应该输出错误当未提供 patientId 时', async () => {
      const result = await runCli(['guide']);

      // 验证命令执行完成
      expect(result.exitCode).toBe(0);
      // 验证输出包含参数错误提示
      expect(result.stdout + result.stderr).toMatch(/需要提供|用法|错误/);
    }, 30000);
  });

  describe('list 命令', () => {
    it('应该返回患者列表', async () => {
      const result = await runCli(['list']);

      // 验证命令执行成功
      expect(result.exitCode).toBe(0);
      // 验证输出包含患者列表相关信息
      expect(result.stdout).toMatch(/患者|list|张三|李四/);
    }, 30000);
  });

  describe('queue 命令', () => {
    it('应该返回科室排队信息', async () => {
      const result = await runCli(['queue', '内科']);

      // 验证命令执行成功
      expect(result.exitCode).toBe(0);
      // 验证输出包含排队相关信息
      expect(result.stdout).toMatch(/排队|内科|等待/);
    }, 30000);

    it('应该输出提示当科室暂无排队信息时', async () => {
      const result = await runCli(['queue', '未知科室']);

      // 验证命令执行完成
      expect(result.exitCode).toBe(0);
      // 验证输出包含暂无信息提示
      expect(result.stdout).toMatch(/暂无|无|等待/);
    }, 30000);

    it('应该输出错误当未提供科室名称时', async () => {
      const result = await runCli(['queue']);

      // 验证命令执行完成
      expect(result.exitCode).toBe(0);
      // 验证输出包含参数错误提示
      expect(result.stdout + result.stderr).toMatch(/需要提供|用法|错误/);
    }, 30000);
  });

  describe('patient 命令', () => {
    it('应该返回患者详细信息', async () => {
      const result = await runCli(['patient', '1']);

      // 验证命令执行成功
      expect(result.exitCode).toBe(0);
      // 验证输出包含患者信息
      expect(result.stdout).toMatch(/患者|张三|内科/);
    }, 30000);

    it('应该输出错误当患者不存在时', async () => {
      const result = await runCli(['patient', '99999']);

      // 验证命令执行完成
      expect(result.exitCode).toBe(0);
      // 验证输出包含患者不存在提示
      expect(result.stdout + result.stderr).toMatch(/患者不存在|错误/);
    }, 30000);

    it('应该输出错误当 patientId 格式无效时', async () => {
      const result = await runCli(['patient', 'abc']);

      // 验证命令执行完成
      expect(result.exitCode).toBe(0);
      // 验证输出包含格式错误提示
      expect(result.stdout + result.stderr).toMatch(/患者ID.*数字|错误/);
    }, 30000);
  });

  describe('help 命令', () => {
    it('应该显示帮助信息', async () => {
      const result = await runCli(['help']);

      // 验证命令执行成功
      expect(result.exitCode).toBe(0);
      // 验证输出包含帮助信息
      expect(result.stdout).toMatch(/CLI|命令|guide|queue|list/);
    }, 30000);
  });

  describe('无命令参数（默认 help）', () => {
    it('应该默认显示帮助信息', async () => {
      const result = await runCli([]);

      // 验证命令执行成功
      expect(result.exitCode).toBe(0);
      // 验证输出包含帮助信息
      expect(result.stdout).toMatch(/CLI|命令|guide|queue|list/);
    }, 30000);
  });
});