/**
 * 等候时间估算引擎
 * 基于「当前叫号 + 预估接诊时长 × 排队人数」估算等候时间
 */

import * as fs from 'fs';
import * as path from 'path';
import initSqlJs = require('sql.js');
import { DeptConfig } from '../adapters/types';
import { HisAdapter } from '../adapters/his.adapter';

// 配置文件路径
const DEFAULT_CONFIG_PATH = path.join(__dirname, '../../config/dept-config.json');

export class QueueWaitEngine {
  private deptConfigs: Map<string, DeptConfig> = new Map();
  private defaultAvgServiceTime: number = 8;
  private minWaitTime: number = 0;
  private maxWaitTime: number = 180;
  private configPath: string;
  private hisAdapter: HisAdapter;

  constructor(configPath: string = DEFAULT_CONFIG_PATH, hisAdapter?: HisAdapter) {
    this.configPath = configPath;
    this.hisAdapter = hisAdapter || new HisAdapter();
    this.loadDeptConfigs();
  }

  /**
   * 加载科室配置
   */
  private loadDeptConfigs(): void {
    try {
      if (fs.existsSync(this.configPath)) {
        const configData = fs.readFileSync(this.configPath, 'utf-8');
        const config = JSON.parse(configData);

        // 加载各科室配置
        if (config.departments) {
          for (const [deptName, deptConfig] of Object.entries(config.departments)) {
            this.deptConfigs.set(deptName, deptConfig as DeptConfig);
          }
        }

        // 加载全局默认配置
        if (config.default_avg_service_time) {
          this.defaultAvgServiceTime = config.default_avg_service_time;
        }
        if (config.min_wait_time !== undefined) {
          this.minWaitTime = config.min_wait_time;
        }
        if (config.max_wait_time !== undefined) {
          this.maxWaitTime = config.max_wait_time;
        }
      } else {
        console.warn(`Config file not found at ${this.configPath}, using defaults`);
      }
    } catch (error) {
      console.error('Failed to load dept config:', error);
    }
  }

  /**
   * 获取科室配置
   */
  getDeptConfig(dept: string): DeptConfig {
    return this.deptConfigs.get(dept) || {
      avg_service_time: this.defaultAvgServiceTime,
      open_hours: {
        morning: '08:00-12:00',
        afternoon: '14:00-17:30'
      }
    };
  }

  /**
   * 估算等候时间（分钟）
   * @param dept 科室名称
   * @param patientId 患者ID
   * @returns 预估等待时间（分钟）
   */
  async estimateWait(dept: string, patientId: string): Promise<number> {
    try {
      // 获取患者在队列中的位置
      const position = await this.getQueuePosition(patientId, dept);

      if (position <= 0) {
        // 患者未被叫到或已在处理中
        return 0;
      }

      // 获取科室平均接诊时长
      const deptConfig = this.getDeptConfig(dept);
      const avgServiceTime = deptConfig.avg_service_time;

      // 计算预估等待时间
      // 公式：位置 × 平均接诊时长
      let waitTime = position * avgServiceTime;

      // 添加随机波动 (±20%) 使估算更真实
      const randomFactor = 0.8 + Math.random() * 0.4; // 0.8 ~ 1.2
      waitTime = Math.round(waitTime * randomFactor);

      // 限制在合理范围内
      waitTime = Math.max(this.minWaitTime, Math.min(this.maxWaitTime, waitTime));

      return waitTime;
    } catch (error) {
      console.error(`Error estimating wait time for patient ${patientId}:`, error);
      return this.defaultAvgServiceTime; // 返回默认值
    }
  }

  /**
   * 获取患者在队列中的位置
   * @param patientId 患者ID
   * @param dept 科室名称
   * @returns 排队位置（前面还有多少人），0表示已叫到或不在队列中
   */
  async getQueuePosition(patientId: string, dept: string): Promise<number> {
    try {
      // 获取该科室所有排队条目
      const queueEntries = await this.hisAdapter.getQueueStatus(dept);

      if (!queueEntries || queueEntries.length === 0) {
        return 0;
      }

      // 获取当前叫号
      const currentNumber = queueEntries[0]?.current_number || 0;

      // 找到患者在队列中的号码
      // 假设 queue_number 通过某种规则生成，这里简化处理
      // 实际上应该查询患者的具体排队号码
      const patientEntry = queueEntries.find(entry => entry.patient_id === patientId);

      if (!patientEntry) {
        // 患者不在当前队列中，可能已就诊或未排队
        return 0;
      }

      // 计算位置：假设 queue_id 递增表示排队顺序
      // 找到当前患者的索引位置
      const patientQueueIndex = queueEntries.findIndex(entry => entry.patient_id === patientId);

      if (patientQueueIndex < 0) {
        return 0;
      }

      // 排队位置 = 所有条目中患者号码大于当前叫号的数量
      // 这里简化处理，使用索引位置
      // 实际场景中应该用 queue_number 来计算
      const patientNumber = patientQueueIndex + 1; // 假设queue_id从1开始

      if (patientNumber <= currentNumber) {
        return 0; // 已叫到
      }

      // 返回前面还有多少人
      const aheadCount = queueEntries.filter((entry, idx) => {
        // 计算每个条目的相对位置
        const entryNumber = idx + 1;
        return entryNumber < patientNumber && entryNumber >= currentNumber;
      }).length;

      return Math.max(1, aheadCount || 1);
    } catch (error) {
      console.error(`Error getting queue position for patient ${patientId}:`, error);
      return 0;
    }
  }

  /**
   * 获取科室当前等待人数
   * @param dept 科室名称
   * @returns 当前等待人数
   */
  async getWaitingCount(dept: string): Promise<number> {
    try {
      const queueEntries = await this.hisAdapter.getQueueStatus(dept);
      return queueEntries?.length || 0;
    } catch (error) {
      console.error(`Error getting waiting count for dept ${dept}:`, error);
      return 0;
    }
  }

  /**
   * 获取科室当前叫号
   * @param dept 科室名称
   * @returns 当前叫到的号码
   */
  async getCurrentNumber(dept: string): Promise<number> {
    try {
      const queueEntries = await this.hisAdapter.getQueueStatus(dept);
      return queueEntries[0]?.current_number || 0;
    } catch (error) {
      console.error(`Error getting current number for dept ${dept}:`, error);
      return 0;
    }
  }

  /**
   * 更新科室配置（用于动态校准）
   * @param dept 科室名称
   * @param avgServiceTime 新的平均接诊时长
   */
  updateDeptConfig(dept: string, avgServiceTime: number): void {
    const existingConfig = this.deptConfigs.get(dept) || {
      avg_service_time: this.defaultAvgServiceTime,
      open_hours: {
        morning: '08:00-12:00',
        afternoon: '14:00-17:30'
      }
    };

    this.deptConfigs.set(dept, {
      ...existingConfig,
      avg_service_time: avgServiceTime
    });
  }

  /**
   * 保存配置到文件
   */
  saveConfigs(): void {
    try {
      const configObj: any = {
        departments: Object.fromEntries(this.deptConfigs),
        default_avg_service_time: this.defaultAvgServiceTime,
        min_wait_time: this.minWaitTime,
        max_wait_time: this.maxWaitTime
      };

      fs.writeFileSync(this.configPath, JSON.stringify(configObj, null, 2), 'utf-8');
    } catch (error) {
      console.error('Failed to save dept configs:', error);
    }
  }

  /**
   * 从历史数据校准科室平均接诊时长
   * 读取过去7天历史数据，计算各科室真实平均接诊时长并更新配置
   */
  async calibrate(): Promise<void> {
    try {
      const historyDbPath = path.join(__dirname, '../../data/history.db');
      const fsLocal = require('fs');

      if (!fsLocal.existsSync(historyDbPath)) {
        console.warn(`History database not found at ${historyDbPath}, skipping calibration`);
        return;
      }

      const SQL = await initSqlJs();
      const buffer = fsLocal.readFileSync(historyDbPath);
      const historyDb = new SQL.Database(buffer);

      // 计算7天内各科室的平均接诊时长
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
      const sevenDaysAgoStr = sevenDaysAgo.toISOString().split('T')[0];

      const stmt = historyDb.prepare(`
        SELECT dept, AVG(service_time) as avg_time, COUNT(*) as count
        FROM consultation_history
        WHERE consultation_date >= ?
        GROUP BY dept
      `);
      stmt.bind([sevenDaysAgoStr]);

      const updatedDepts: string[] = [];
      while (stmt.step()) {
        const row = stmt.getAsObject() as { dept: string; avg_time: number; count: number };
        if (row.count >= 10) { // 至少10条记录才校准
          const newAvgTime = Math.round(row.avg_time);
          this.updateDeptConfig(row.dept, newAvgTime);
          updatedDepts.push(`${row.dept}(${newAvgTime}min, ${row.count}条)`);
        }
      }

      stmt.free();
      historyDb.close();

      if (updatedDepts.length > 0) {
        this.saveConfigs();
        console.log(`校准完成，更新了 ${updatedDepts.length} 个科室: ${updatedDepts.join(', ')}`);
      } else {
        console.log('校准完成，但无足够数据进行更新');
      }
    } catch (error) {
      console.error('校准失败:', error);
    }
  }
}

// 导出单例
export const queueWaitEngine = new QueueWaitEngine();