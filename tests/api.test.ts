/**
 * API 路由集成测试
 */

import request from 'supertest';
import express from 'express';
import guideRouter, { setGuidePathEngine, setHisAdapter } from '../src/api/guide.api';
import { GuidePathEngine } from '../src/engine/guide-path.engine';
import { HisAdapter } from '../src/adapters/his.adapter';

// Mock GuidePathEngine
jest.mock('../src/engine/guide-path.engine');

// Mock HisAdapter
jest.mock('../src/adapters/his.adapter');

describe('API 路由测试', () => {
  let mockGuidePathEngine: jest.Mocked<GuidePathEngine>;
  let mockHisAdapter: jest.Mocked<HisAdapter>;
  let app: express.Application;

  beforeEach(() => {
    jest.clearAllMocks();

    // 创建 mock 实例
    mockGuidePathEngine = new GuidePathEngine() as jest.Mocked<GuidePathEngine>;
    mockHisAdapter = new HisAdapter() as jest.Mocked<HisAdapter>;

    // 模拟 GuidePathEngine.generatePath
    mockGuidePathEngine.generatePath = jest.fn().mockImplementation(async (patientId: string) => {
      if (patientId === '99999') {
        throw new Error('Patient not found');
      }
      return [
        {
          current: '内科门诊',
          next: '抽血室',
          destination: '2楼抽血室',
          floor: '2',
          window: '201',
          estimatedWait: 15,
          status: 'waiting'
        }
      ];
    });

    // 模拟 HisAdapter 方法
    mockHisAdapter.connect = jest.fn().mockResolvedValue(undefined);
    mockHisAdapter.getPatient = jest.fn().mockImplementation(async (patientId: string) => {
      if (patientId === '99999') return null;
      return {
        patient_id: patientId,
        name: '测试患者',
        dept: '内科',
        date: '2024-01-01',
        timeslot: '上午',
        status: 'checked_in' as const
      };
    });
    mockHisAdapter.getQueueStatus = jest.fn().mockResolvedValue([
      {
        queue_id: '1',
        patient_id: '1',
        dept: '内科',
        current_number: 5,
        window: 'A201',
        wait_time: 10
      }
    ]);
    mockHisAdapter.getAllPatients = jest.fn().mockResolvedValue([
      {
        patient_id: '1',
        name: '张三',
        dept: '内科',
        date: '2024-01-01',
        timeslot: '上午',
        status: 'checked_in' as const
      }
    ]);
    mockHisAdapter.getAllDepts = jest.fn().mockResolvedValue(['内科', '外科', '儿科']);

    // 注入 mock 实例
    setGuidePathEngine(mockGuidePathEngine);
    setHisAdapter(mockHisAdapter);

    // 创建测试应用
    app = express();
    app.use(express.json());
    app.use('/api', guideRouter);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /api/guide/:patientId', () => {
    it('应该返回 200 和患者指引', async () => {
      const response = await request(app)
        .get('/api/guide/1')
        .expect('Content-Type', /json/)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeInstanceOf(Array);
      expect(response.body.data.length).toBeGreaterThan(0);
    });

    it('应该返回 404 当患者不存在时', async () => {
      const response = await request(app)
        .get('/api/guide/99999')
        .expect('Content-Type', /json/)
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('患者不存在');
    });

    it('应该返回 400 当 patientId 格式无效时', async () => {
      const response = await request(app)
        .get('/api/guide/abc')
        .expect('Content-Type', /json/)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('无效的患者ID格式');
    });

    it('应该返回 500 当服务器错误时', async () => {
      // 模拟 generatePath 抛出异常
      mockGuidePathEngine.generatePath = jest.fn().mockRejectedValue(new Error('Server error'));

      const response = await request(app)
        .get('/api/guide/1')
        .expect('Content-Type', /json/)
        .expect(500);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('服务器错误');
    });
  });

  describe('GET /api/queue/:dept', () => {
    it('应该返回 200 和科室排队状态', async () => {
      const response = await request(app)
        .get('/api/queue/' + encodeURIComponent('内科'))
        .expect('Content-Type', /json/)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeInstanceOf(Array);
    });

    it('应该返回 500 当获取排队状态失败时', async () => {
      mockHisAdapter.getQueueStatus = jest.fn().mockRejectedValue(new Error('Database error'));

      const response = await request(app)
        .get('/api/queue/' + encodeURIComponent('内科'))
        .expect('Content-Type', /json/)
        .expect(500);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('服务器错误');
    });
  });

  describe('GET /api/patient/:patientId', () => {
    it('应该返回 200 和患者信息', async () => {
      const response = await request(app)
        .get('/api/patient/1')
        .expect('Content-Type', /json/)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.patient_id).toBe('1');
      expect(response.body.data.name).toBe('测试患者');
    });

    it('应该返回 404 当患者不存在时', async () => {
      const response = await request(app)
        .get('/api/patient/99999')
        .expect('Content-Type', /json/)
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('患者不存在');
    });

    it('应该返回 400 当 patientId 格式无效时', async () => {
      const response = await request(app)
        .get('/api/patient/abc')
        .expect('Content-Type', /json/)
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('无效的患者ID格式');
    });
  });

  describe('GET /api/patients', () => {
    it('应该返回 200 和患者列表', async () => {
      const response = await request(app)
        .get('/api/patients')
        .expect('Content-Type', /json/)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeInstanceOf(Array);
    });
  });

  describe('GET /api/depts', () => {
    it('应该返回 200 和科室列表', async () => {
      const response = await request(app)
        .get('/api/depts')
        .expect('Content-Type', /json/)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeInstanceOf(Array);
      expect(response.body.data).toContain('内科');
    });
  });
});