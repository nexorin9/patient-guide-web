/**
 * 数据库初始化脚本 - 创建 SQLite 模拟数据库与示例数据
 * 运行方式: npx ts-node scripts/init-db.ts
 */

import initSqlJs = require('sql.js');
import * as fs from 'fs';
import * as path from 'path';

// 数据库文件路径
const DB_PATH = path.join(__dirname, '../data/mock.db');

// 脱敏患者姓名（生成示例数据）
function generateMaskedName(index: number): string {
  const names = ['张伟', '王芳', '李明', '赵红', '刘洋', '陈静', '杨帆', '周涛', '吴霞', '郑强'];
  const name = names[index % names.length];
  return name[0] + '*'; // 张* 格式
}

async function initDatabase(): Promise<void> {
  console.log('正在初始化数据库...');

  const SQL = await initSqlJs();
  const db = new SQL.Database();

  // 创建 patients 表
  db.run(`
    CREATE TABLE IF NOT EXISTS patients (
      patient_id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      dept TEXT NOT NULL,
      date TEXT NOT NULL,
      timeslot TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'registered'
    )
  `);

  // 创建 queue_status 表
  db.run(`
    CREATE TABLE IF NOT EXISTS queue_status (
      queue_id TEXT PRIMARY KEY,
      patient_id TEXT NOT NULL,
      dept TEXT NOT NULL,
      current_number INTEGER NOT NULL,
      window TEXT NOT NULL,
      wait_time INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (patient_id) REFERENCES patients(patient_id)
    )
  `);

  // 创建 exam_appointments 表
  db.run(`
    CREATE TABLE IF NOT EXISTS exam_appointments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id TEXT NOT NULL,
      exam_type TEXT NOT NULL,
      scheduled_time TEXT NOT NULL,
      location TEXT NOT NULL,
      floor TEXT NOT NULL,
      FOREIGN KEY (patient_id) REFERENCES patients(patient_id)
    )
  `);

  // 创建 checkin_records 表
  db.run(`
    CREATE TABLE IF NOT EXISTS checkin_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id TEXT NOT NULL,
      checkin_time TEXT NOT NULL,
      dept TEXT NOT NULL,
      status TEXT NOT NULL,
      FOREIGN KEY (patient_id) REFERENCES patients(patient_id)
    )
  `);

  console.log('表创建完成');

  // 插入 10 条脱敏模拟患者数据
  const today = new Date().toISOString().split('T')[0];

  // 场景1: 纯门诊患者 (patient_id: 1)
  db.run(`
    INSERT INTO patients (patient_id, name, dept, date, timeslot, status)
    VALUES ('1', '张*', '内科', '${today}', '上午', 'in_queue')
  `);

  // 场景2: 门诊+抽血检查 (patient_id: 2)
  db.run(`
    INSERT INTO patients (patient_id, name, dept, date, timeslot, status)
    VALUES ('2', '王*', '内科', '${today}', '上午', 'checked_in')
  `);

  // 场景3: 门诊+心电图检查 (patient_id: 3)
  db.run(`
    INSERT INTO patients (patient_id, name, dept, date, timeslot, status)
    VALUES ('3', '李*', '心内科', '${today}', '上午', 'in_queue')
  `);

  // 场景4: 已过号患者 (patient_id: 4)
  db.run(`
    INSERT INTO patients (patient_id, name, dept, date, timeslot, status)
    VALUES ('4', '赵*', '内科', '${today}', '上午', 'passed')
  `);

  // 场景5: 门诊+ B超检查 (patient_id: 5)
  db.run(`
    INSERT INTO patients (patient_id, name, dept, date, timeslot, status)
    VALUES ('5', '刘*', '外科', '${today}', '下午', 'checked_in')
  `);

  // 场景6: 纯门诊患者 (patient_id: 6)
  db.run(`
    INSERT INTO patients (patient_id, name, dept, date, timeslot, status)
    VALUES ('6', '陈*', '骨科', '${today}', '上午', 'in_queue')
  `);

  // 场景7: 门诊+ CT检查 (patient_id: 7)
  db.run(`
    INSERT INTO patients (patient_id, name, dept, date, timeslot, status)
    VALUES ('7', '杨*', '神经内科', '${today}', '下午', 'checked_in')
  `);

  // 场景8: 纯门诊患者 (patient_id: 8)
  db.run(`
    INSERT INTO patients (patient_id, name, dept, date, timeslot, status)
    VALUES ('8', '周*', '皮肤科', '${today}', '上午', 'registered')
  `);

  // 场景9: 门诊+ 放射科检查 (patient_id: 9)
  db.run(`
    INSERT INTO patients (patient_id, name, dept, date, timeslot, status)
    VALUES ('9', '吴*', '呼吸内科', '${today}', '下午', 'in_queue')
  `);

  // 场景10: 已就诊患者 (patient_id: 10)
  db.run(`
    INSERT INTO patients (patient_id, name, dept, date, timeslot, status)
    VALUES ('10', '郑*', '内分泌科', '${today}', '上午', 'seen')
  `);

  console.log('患者数据插入完成');

  // 插入排队数据
  const queueData = [
    { queue_id: 'Q001', patient_id: '1', dept: '内科', current_number: 15, window: '2号', wait_time: 25 },
    { queue_id: 'Q002', patient_id: '3', dept: '心内科', current_number: 8, window: '3号', wait_time: 15 },
    { queue_id: 'Q003', patient_id: '6', dept: '骨科', current_number: 22, window: '1号', wait_time: 40 },
    { queue_id: 'Q004', patient_id: '9', dept: '呼吸内科', current_number: 5, window: '4号', wait_time: 10 },
  ];

  for (const q of queueData) {
    db.run(`
      INSERT INTO queue_status (queue_id, patient_id, dept, current_number, window, wait_time)
      VALUES ('${q.queue_id}', '${q.patient_id}', '${q.dept}', ${q.current_number}, '${q.window}', ${q.wait_time})
    `);
  }

  console.log('排队数据插入完成');

  // 插入检查预约数据
  const examData = [
    { patient_id: '2', exam_type: '抽血', scheduled_time: '09:30', location: '检验科', floor: '2楼' },
    { patient_id: '3', exam_type: '心电图', scheduled_time: '10:00', location: '功能科', floor: '3楼' },
    { patient_id: '5', exam_type: 'B超', scheduled_time: '14:00', location: '超声科', floor: '2楼' },
    { patient_id: '7', exam_type: 'CT', scheduled_time: '15:30', location: '放射科', floor: '1楼' },
    { patient_id: '9', exam_type: '放射科(X光)', scheduled_time: '16:00', location: '放射科', floor: '1楼' },
  ];

  for (const e of examData) {
    db.run(`
      INSERT INTO exam_appointments (patient_id, exam_type, scheduled_time, location, floor)
      VALUES ('${e.patient_id}', '${e.exam_type}', '${e.scheduled_time}', '${e.location}', '${e.floor}')
    `);
  }

  console.log('检查预约数据插入完成');

  // 插入报到记录
  const checkinData = [
    { patient_id: '2', checkin_time: `${today} 08:30:00`, dept: '内科', status: 'checked_in' },
    { patient_id: '3', checkin_time: `${today} 08:45:00`, dept: '心内科', status: 'checked_in' },
    { patient_id: '5', checkin_time: `${today} 13:30:00`, dept: '外科', status: 'checked_in' },
    { patient_id: '7', checkin_time: `${today} 14:00:00`, dept: '神经内科', status: 'checked_in' },
    { patient_id: '1', checkin_time: `${today} 08:00:00`, dept: '内科', status: 'in_queue' },
    { patient_id: '6', checkin_time: `${today} 08:15:00`, dept: '骨科', status: 'in_queue' },
    { patient_id: '9', checkin_time: `${today} 14:30:00`, dept: '呼吸内科', status: 'in_queue' },
    { patient_id: '4', checkin_time: `${today} 07:50:00`, dept: '内科', status: 'passed' },
    { patient_id: '10', checkin_time: `${today} 07:30:00`, dept: '内分泌科', status: 'seen' },
  ];

  for (const c of checkinData) {
    db.run(`
      INSERT INTO checkin_records (patient_id, checkin_time, dept, status)
      VALUES ('${c.patient_id}', '${c.checkin_time}', '${c.dept}', '${c.status}')
    `);
  }

  console.log('报到记录插入完成');

  // 确保 data 目录存在
  const dataDir = path.dirname(DB_PATH);
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  // 保存数据库文件
  const data = db.export();
  const buffer = Buffer.from(data);
  fs.writeFileSync(DB_PATH, buffer);

  console.log(`数据库已保存到: ${DB_PATH}`);

  // 验证数据
  console.log('\n--- 数据验证 ---');

  const patientCount = db.exec('SELECT COUNT(*) as count FROM patients')[0].values[0][0];
  console.log(`患者记录数: ${patientCount}`);

  const queueCount = db.exec('SELECT COUNT(*) as count FROM queue_status')[0].values[0][0];
  console.log(`排队记录数: ${queueCount}`);

  const examCount = db.exec('SELECT COUNT(*) as count FROM exam_appointments')[0].values[0][0];
  console.log(`检查预约记录数: ${examCount}`);

  const checkinCount = db.exec('SELECT COUNT(*) as count FROM checkin_records')[0].values[0][0];
  console.log(`报到记录数: ${checkinCount}`);

  db.close();

  console.log('\n数据库初始化完成!');
}

initDatabase().catch(console.error);