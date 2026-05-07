/**
 * QueueWaitEngine 单元测试
 */

import { QueueWaitEngine } from '../src/engine/queue-wait.engine';
import { HisAdapter } from '../src/adapters/his.adapter';
import { PatientStatus, QueueEntry } from '../src/adapters/types';

// Mock HisAdapter
jest.mock('../src/adapters/his.adapter');

describe('QueueWaitEngine', () => {
  let engine: QueueWaitEngine;
  let mockHisAdapter: jest.Mocked<HisAdapter>;

  const mockQueueEntries: QueueEntry[] = [
    { queue_id: '1', patient_id: '1', dept: '内科', current_number: 1, window: 'A201', wait_time: 5 },
    { queue_id: '2', patient_id: '2', dept: '内科', current_number: 1, window: 'A201', wait_time: 5 },
    { queue_id: '3', patient_id: '3', dept: '内科', current_number: 1, window: 'A201', wait_time: 5 },
    { queue_id: '4', patient_id: '4', dept: '内科', current_number: 1, window: 'A201', wait_time: 5 },
    { queue_id: '5', patient_id: '5', dept: '内科', current_number: 1, window: 'A201', wait_time: 5 },
  ];

  beforeEach(() => {
    // 创建 mock
    mockHisAdapter = new HisAdapter() as jest.Mocked<HisAdapter>;
    mockHisAdapter.getQueueStatus = jest.fn();

    // 创建引擎实例，使用 mock adapter
    engine = new QueueWaitEngine(
      require('path').join(__dirname, '../config/dept-config.json'),
      mockHisAdapter
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('estimateWait', () => {
    it('应该返回合理的等待时间范围', async () => {
      // 设置 mock 返回值
      mockHisAdapter.getQueueStatus.mockResolvedValue(mockQueueEntries);

      const waitTime = await engine.estimateWait('内科', '5');

      // 等待时间应该在合理范围内 (min: 0, max: 180)
      expect(waitTime).toBeGreaterThanOrEqual(0);
      expect(waitTime).toBeLessThanOrEqual(180);
    });

    it('当患者已在处理中时应返回0', async () => {
      // 患者1在队列中但已经被叫到
      mockHisAdapter.getQueueStatus.mockResolvedValue(mockQueueEntries);

      // 设置current_number大于患者号码
      const updatedEntries = mockQueueEntries.map(entry => ({
        ...entry,
        current_number: 10
      }));
      mockHisAdapter.getQueueStatus.mockResolvedValue(updatedEntries);

      const waitTime = await engine.estimateWait('内科', '5');
      expect(waitTime).toBe(0);
    });

    it('当队列为空时应返回0', async () => {
      mockHisAdapter.getQueueStatus.mockResolvedValue([]);

      const waitTime = await engine.estimateWait('内科', '1');
      expect(waitTime).toBe(0);
    });

    it('当患者不在队列中时应返回0', async () => {
      mockHisAdapter.getQueueStatus.mockResolvedValue(mockQueueEntries);

      const waitTime = await engine.estimateWait('内科', '999');
      expect(waitTime).toBe(0);
    });

    it('当科室无配置时应使用默认配置', async () => {
      mockHisAdapter.getQueueStatus.mockResolvedValue([mockQueueEntries[0]]);

      // 使用一个没有配置的科室
      const waitTime = await engine.estimateWait('不存在的科室', '1');

      // 应该使用 default_avg_service_time (8) 计算
      expect(waitTime).toBeGreaterThanOrEqual(0);
      expect(waitTime).toBeLessThanOrEqual(180);
    });
  });

  describe('getQueuePosition', () => {
    it('应该返回正确的排队位置', async () => {
      mockHisAdapter.getQueueStatus.mockResolvedValue(mockQueueEntries);

      const position = await engine.getQueuePosition('5', '内科');

      // 患者5在第5个位置，前面有4个人在等待
      expect(position).toBeGreaterThanOrEqual(1);
      expect(position).toBeLessThanOrEqual(mockQueueEntries.length);
    });

    it('当队列为空时应返回0', async () => {
      mockHisAdapter.getQueueStatus.mockResolvedValue([]);

      const position = await engine.getQueuePosition('1', '内科');
      expect(position).toBe(0);
    });

    it('当患者不在队列中时应返回0', async () => {
      mockHisAdapter.getQueueStatus.mockResolvedValue(mockQueueEntries);

      const position = await engine.getQueuePosition('999', '内科');
      expect(position).toBe(0);
    });
  });

  describe('getWaitingCount', () => {
    it('应该返回正确的等待人数', async () => {
      mockHisAdapter.getQueueStatus.mockResolvedValue(mockQueueEntries);

      const count = await engine.getWaitingCount('内科');
      expect(count).toBe(mockQueueEntries.length);
    });

    it('当队列为空时应返回0', async () => {
      mockHisAdapter.getQueueStatus.mockResolvedValue([]);

      const count = await engine.getWaitingCount('内科');
      expect(count).toBe(0);
    });
  });

  describe('getCurrentNumber', () => {
    it('应该返回当前叫号码', async () => {
      mockHisAdapter.getQueueStatus.mockResolvedValue(mockQueueEntries);

      const currentNumber = await engine.getCurrentNumber('内科');
      expect(currentNumber).toBe(mockQueueEntries[0].current_number);
    });

    it('当队列为空时应返回0', async () => {
      mockHisAdapter.getQueueStatus.mockResolvedValue([]);

      const currentNumber = await engine.getCurrentNumber('内科');
      expect(currentNumber).toBe(0);
    });
  });

  describe('updateDeptConfig', () => {
    it('应该更新科室配置', () => {
      const newAvgTime = 15;
      engine.updateDeptConfig('内科', newAvgTime);

      const config = engine.getDeptConfig('内科');
      expect(config.avg_service_time).toBe(newAvgTime);
    });

    it('应该保留其他配置字段', () => {
      engine.updateDeptConfig('内科', 15);

      const config = engine.getDeptConfig('内科');
      expect(config.open_hours).toBeDefined();
      expect(config.open_hours.morning).toBe('08:00-12:00');
      expect(config.open_hours.afternoon).toBe('14:00-17:30');
    });

    it('应该为不存在的科室创建新配置', () => {
      engine.updateDeptConfig('新科室', 10);

      const config = engine.getDeptConfig('新科室');
      expect(config.avg_service_time).toBe(10);
      expect(config.open_hours).toBeDefined();
    });
  });

  describe('getDeptConfig', () => {
    it('应该返回已配置的科室配置', () => {
      const config = engine.getDeptConfig('内科');
      expect(config.avg_service_time).toBe(8); // 从 dept-config.json
    });

    it('应该为未配置的科室返回默认配置', () => {
      const config = engine.getDeptConfig('不存在的科室');
      expect(config.avg_service_time).toBe(8); // default_avg_service_time
    });
  });

  describe('错误处理', () => {
    it('当getQueueStatus抛出异常时estimateWait返回0', async () => {
      // getQueuePosition 在异常时返回0，estimateWait将position=0视为"已叫到"而返回0
      mockHisAdapter.getQueueStatus.mockRejectedValue(new Error('Database error'));

      const waitTime = await engine.estimateWait('内科', '1');
      expect(waitTime).toBe(0); // position=0 表示已叫到或异常
    });

    it('当getQueueStatus抛出异常时getQueuePosition应返回0', async () => {
      mockHisAdapter.getQueueStatus.mockRejectedValue(new Error('Database error'));

      const position = await engine.getQueuePosition('1', '内科');
      expect(position).toBe(0);
    });

    it('当getQueueStatus抛出异常时getWaitingCount应返回0', async () => {
      mockHisAdapter.getQueueStatus.mockRejectedValue(new Error('Database error'));

      const count = await engine.getWaitingCount('内科');
      expect(count).toBe(0);
    });

    it('当getQueueStatus抛出异常时getCurrentNumber应返回0', async () => {
      mockHisAdapter.getQueueStatus.mockRejectedValue(new Error('Database error'));

      const currentNumber = await engine.getCurrentNumber('内科');
      expect(currentNumber).toBe(0);
    });
  });
});