/**
 * 历史数据库初始化脚本 - 创建历史接诊记录库
 * 用于存储历史接诊数据，供等候时间引擎校准使用
 * 运行方式: npx ts-node scripts/init-history-db.ts
 */

import initSqlJs = require('sql.js');
import * as fs from 'fs';
import * as path from 'path';

// 历史数据库文件路径
const HISTORY_DB_PATH = path.join(__dirname, '../data/history.db');

// 生成模拟历史数据（过去30天）
function generateMockHistory(): Array<{ dept: string; service_time: number; date: string; hour: number }> {
  const departments = ['内科', '外科', '儿科', '妇产科', '骨科', '眼科', '口腔科', '皮肤科', '神经科', '心内科', '急诊科', '检验科', '影像科', '超声科', '心电图'];
  const baseServiceTimes: Record<string, number> = {
    '内科': 8, '外科': 12, '儿科': 6, '妇产科': 10, '骨科': 15,
    '眼科': 7, '口腔科': 10, '皮肤科': 5, '神经科': 12, '心内科': 10,
    '急诊科': 20, '检验科': 3, '影像科': 15, '超声科': 10, '心电图': 5
  };

  const records: Array<{ dept: string; service_time: number; date: string; hour: number }> = [];

  // 生成过去30天的数据，每天每科约20-50条记录
  const now = new Date();
  for (let dayOffset = 30; dayOffset >= 0; dayOffset--) {
    const date = new Date(now);
    date.setDate(date.getDate() - dayOffset);
    const dateStr = date.toISOString().split('T')[0];

    // 跳过周末
    if (date.getDay() === 0 || date.getDay() === 6) continue;

    for (const dept of departments) {
      const baseTime = baseServiceTimes[dept];
      const recordCount = 20 + Math.floor(Math.random() * 30);

      for (let i = 0; i < recordCount; i++) {
        // 加入随机波动 ±30%
        const variationFactor = 0.7 + Math.random() * 0.6;
        const serviceTime = Math.round(baseTime * variationFactor);
        const hour = 8 + Math.floor(Math.random() * 9); // 8:00-17:00

        records.push({ dept, service_time: serviceTime, date: dateStr, hour });
      }
    }
  }

  return records;
}

async function initHistoryDatabase(): Promise<void> {
  console.log('正在初始化历史数据库...');

  const SQL = await initSqlJs();
  const db = new SQL.Database();

  // 创建历史接诊记录表
  db.run(`
    CREATE TABLE IF NOT EXISTS consultation_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      dept TEXT NOT NULL,
      service_time INTEGER NOT NULL,
      consultation_date TEXT NOT NULL,
      consultation_hour INTEGER NOT NULL,
      doctor_id TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // 创建索引以加速查询
  db.run(`CREATE INDEX IF NOT EXISTS idx_dept_date ON consultation_history(dept, consultation_date)`);

  console.log('历史接诊记录表创建完成');

  // 插入模拟历史数据
  const records = generateMockHistory();
  console.log(`正在插入 ${records.length} 条历史记录...`);

  const stmt = db.prepare(`
    INSERT INTO consultation_history (dept, service_time, consultation_date, consultation_hour)
    VALUES (?, ?, ?, ?)
  `);

  for (const record of records) {
    stmt.run([record.dept, record.service_time, record.date, record.hour]);
  }

  stmt.free();

  console.log('历史记录插入完成');

  // 确保 data 目录存在
  const dataDir = path.dirname(HISTORY_DB_PATH);
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  // 保存数据库文件
  const data = db.export();
  const buffer = Buffer.from(data);
  fs.writeFileSync(HISTORY_DB_PATH, buffer);

  console.log(`历史数据库已保存到: ${HISTORY_DB_PATH}`);

  // 验证数据
  console.log('\n--- 数据验证 ---');
  const totalCount = db.exec('SELECT COUNT(*) as count FROM consultation_history')[0].values[0][0];
  console.log(`历史记录总数: ${totalCount}`);

  // 显示各科室记录数
  const deptStats = db.exec('SELECT dept, COUNT(*) as count FROM consultation_history GROUP BY dept ORDER BY dept');
  if (deptStats.length > 0) {
    console.log('\n各科室记录数:');
    for (const row of deptStats[0].values) {
      console.log(`  ${row[0]}: ${row[1]} 条`);
    }
  }

  db.close();

  console.log('\n历史数据库初始化完成!');
}

initHistoryDatabase().catch(console.error);