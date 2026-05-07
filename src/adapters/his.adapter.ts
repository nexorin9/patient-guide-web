/**
 * HIS 数据适配器 - 对接医院HIS系统的数据访问层
 * 支持从SQLite模拟数据库读取数据，可配置切换真实HIS数据源
 */

import initSqlJs = require('sql.js');
import { Database } from 'sql.js';
import * as path from 'path';
import { Patient, QueueEntry, ExamAppointment, CheckinRecord, PatientStatus } from './types';

// 数据库路径配置
const DEFAULT_DB_PATH = path.join(__dirname, '../../data/mock.db');

export class HisAdapter {
  private db: Database | null = null;
  private dbPath: string;
  private isConnected: boolean = false;

  constructor(dbPath: string = DEFAULT_DB_PATH) {
    this.dbPath = dbPath;
  }

  /**
   * 连接数据库
   */
  async connect(): Promise<void> {
    if (this.isConnected) {
      return;
    }

    const SQL = await initSqlJs();
    const fs = require('fs');

    // 确保数据库文件存在
    if (fs.existsSync(this.dbPath)) {
      const buffer = fs.readFileSync(this.dbPath);
      this.db = new SQL.Database(buffer);
    } else {
      // 如果数据库不存在，创建一个内存数据库
      this.db = new SQL.Database();
      console.warn(`Database file not found at ${this.dbPath}, using empty in-memory database`);
    }

    this.isConnected = true;
  }

  /**
   * 断开数据库连接
   */
  disconnect(): void {
    if (this.db) {
      this.db.close();
      this.db = null;
    }
    this.isConnected = false;
  }

  /**
   * 获取患者信息
   */
  async getPatient(patientId: string): Promise<Patient | null> {
    await this.ensureConnected();

    if (!this.db) {
      throw new Error('Database not initialized');
    }

    const stmt = this.db.prepare('SELECT * FROM patients WHERE patient_id = ?');
    stmt.bind([patientId]);

    if (stmt.step()) {
      const row = stmt.getAsObject();
      stmt.free();
      return this.mapRowToPatient(row);
    }

    stmt.free();
    return null;
  }

  /**
   * 获取科室排队状态
   */
  async getQueueStatus(dept: string): Promise<QueueEntry[]> {
    await this.ensureConnected();

    if (!this.db) {
      throw new Error('Database not initialized');
    }

    const stmt = this.db.prepare('SELECT * FROM queue_status WHERE dept = ? ORDER BY queue_id');
    stmt.bind([dept]);

    const entries: QueueEntry[] = [];
    while (stmt.step()) {
      const row = stmt.getAsObject();
      entries.push(this.mapRowToQueueEntry(row));
    }

    stmt.free();
    return entries;
  }

  /**
   * 获取患者检查预约列表
   */
  async getExamAppointments(patientId: string): Promise<ExamAppointment[]> {
    await this.ensureConnected();

    if (!this.db) {
      throw new Error('Database not initialized');
    }

    const stmt = this.db.prepare('SELECT * FROM exam_appointments WHERE patient_id = ? ORDER BY scheduled_time');
    stmt.bind([patientId]);

    const appointments: ExamAppointment[] = [];
    while (stmt.step()) {
      const row = stmt.getAsObject();
      appointments.push(this.mapRowToExamAppointment(row));
    }

    stmt.free();
    return appointments;
  }

  /**
   * 获取患者报到状态
   */
  async getCheckinStatus(patientId: string): Promise<CheckinRecord | null> {
    await this.ensureConnected();

    if (!this.db) {
      throw new Error('Database not initialized');
    }

    const stmt = this.db.prepare('SELECT * FROM checkin_records WHERE patient_id = ? ORDER BY checkin_time DESC LIMIT 1');
    stmt.bind([patientId]);

    if (stmt.step()) {
      const row = stmt.getAsObject();
      stmt.free();
      return this.mapRowToCheckinRecord(row);
    }

    stmt.free();
    return null;
  }

  /**
   * 获取所有患者列表
   */
  async getAllPatients(): Promise<Patient[]> {
    await this.ensureConnected();

    if (!this.db) {
      throw new Error('Database not initialized');
    }

    const stmt = this.db.prepare('SELECT * FROM patients ORDER BY patient_id');
    const patients: Patient[] = [];

    while (stmt.step()) {
      const row = stmt.getAsObject();
      patients.push(this.mapRowToPatient(row));
    }

    stmt.free();
    return patients;
  }

  /**
   * 获取所有科室列表
   */
  async getAllDepts(): Promise<string[]> {
    await this.ensureConnected();

    if (!this.db) {
      throw new Error('Database not initialized');
    }

    const stmt = this.db.prepare('SELECT DISTINCT dept FROM patients ORDER BY dept');
    const depts: string[] = [];

    while (stmt.step()) {
      const row = stmt.getAsObject();
      depts.push(row.dept as string);
    }

    stmt.free();
    return depts;
  }

  /**
   * 更新患者状态
   */
  async updatePatientStatus(patientId: string, status: PatientStatus): Promise<boolean> {
    await this.ensureConnected();

    if (!this.db) {
      throw new Error('Database not initialized');
    }

    try {
      this.db.run('UPDATE patients SET status = ? WHERE patient_id = ?', [status, patientId]);
      return true;
    } catch (error) {
      console.error('Failed to update patient status:', error);
      return false;
    }
  }

  /**
   * 更新科室当前叫号
   */
  async updateQueueCurrentNumber(dept: string, currentNumber: number): Promise<boolean> {
    await this.ensureConnected();

    if (!this.db) {
      throw new Error('Database not initialized');
    }

    try {
      this.db.run('UPDATE queue_status SET current_number = ? WHERE dept = ? AND queue_id = (SELECT queue_id FROM queue_status WHERE dept = ? ORDER BY queue_id LIMIT 1)', [currentNumber, dept, dept]);
      return true;
    } catch (error) {
      console.error('Failed to update queue current number:', error);
      return false;
    }
  }

  /**
   * 确保数据库已连接
   */
  private async ensureConnected(): Promise<void> {
    if (!this.isConnected) {
      await this.connect();
    }
  }

  /**
   * 将数据库行映射为Patient对象
   */
  private mapRowToPatient(row: any): Patient {
    return {
      patient_id: String(row.patient_id),
      name: String(row.name),
      dept: String(row.dept),
      date: String(row.date),
      timeslot: String(row.timeslot),
      status: this.mapStatusString(row.status),
    };
  }

  /**
   * 将数据库行映射为QueueEntry对象
   */
  private mapRowToQueueEntry(row: any): QueueEntry {
    return {
      queue_id: String(row.queue_id),
      patient_id: String(row.patient_id),
      dept: String(row.dept),
      current_number: Number(row.current_number),
      window: String(row.window),
      wait_time: Number(row.wait_time),
    };
  }

  /**
   * 将数据库行映射为ExamAppointment对象
   */
  private mapRowToExamAppointment(row: any): ExamAppointment {
    return {
      patient_id: String(row.patient_id),
      exam_type: String(row.exam_type),
      scheduled_time: String(row.scheduled_time),
      location: String(row.location),
      floor: String(row.floor),
    };
  }

  /**
   * 将数据库行映射为CheckinRecord对象
   */
  private mapRowToCheckinRecord(row: any): CheckinRecord {
    return {
      patient_id: String(row.patient_id),
      checkin_time: String(row.checkin_time),
      dept: String(row.dept),
      status: String(row.status),
    };
  }

  /**
   * 将状态字符串映射为PatientStatus枚举
   */
  private mapStatusString(status: string): PatientStatus {
    const statusMap: Record<string, PatientStatus> = {
      'registered': PatientStatus.REGISTERED,
      'checked_in': PatientStatus.CHECKED_IN,
      'in_queue': PatientStatus.IN_QUEUE,
      'called': PatientStatus.CALLED,
      'seen': PatientStatus.SEEN,
      'passed': PatientStatus.PASSED,
    };
    return statusMap[status] || PatientStatus.REGISTERED;
  }
}

// 导出单例供直接使用
export const hisAdapter = new HisAdapter();
