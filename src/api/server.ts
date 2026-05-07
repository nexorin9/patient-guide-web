/**
 * API 服务器入口
 */

import express from 'express';
import * as path from 'path';
import guideRouter from './guide.api';
import { createRateLimitMiddleware } from '../middleware/rate-limit';

// 创建 Express 应用
const app = express();
const PORT = process.env.API_PORT || 3000;

// 中间件
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// API 限流中间件
app.use('/api', createRateLimitMiddleware());

// 静态文件服务 - Web 前端页面
app.use(express.static(path.join(__dirname, '../web')));

// API 路由
app.use('/api', guideRouter);

// 主页 - 重定向到 Web 入口页面
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../web/index.html'));
});

// 健康检查接口
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

// 叫号模拟器状态
let queueSimulatorInterval: NodeJS.Timeout | null = null;
let isQueueSimulatorRunning = false;
let simulatorAdapter: any = null;

// 叫号数据实时推送模拟
async function startQueueSimulator() {
  if (queueSimulatorInterval) {
    return;
  }

  if (!simulatorAdapter) {
    const { HisAdapter } = await import('../adapters/his.adapter');
    simulatorAdapter = new HisAdapter();
    await simulatorAdapter.connect();
  }

  const INTERVAL_MS = 10000; // 每10秒更新一次

  queueSimulatorInterval = setInterval(async () => {
    try {
      const depts = await simulatorAdapter.getAllDepts();

      for (const dept of depts) {
        const queueEntries = await simulatorAdapter.getQueueStatus(dept);
        if (queueEntries && queueEntries.length > 0) {
          const currentNum = queueEntries[0].current_number || 0;
          // 模拟叫号推进（每次+1）
          await simulatorAdapter.updateQueueCurrentNumber(dept, currentNum + 1);
        }
      }
    } catch (error) {
      console.error('[QueueSimulator] Error:', error);
    }
  }, INTERVAL_MS);

  isQueueSimulatorRunning = true;
  console.log('[QueueSimulator] Started - updating every 10s');
}

function stopQueueSimulator() {
  if (queueSimulatorInterval) {
    clearInterval(queueSimulatorInterval);
    queueSimulatorInterval = null;
    isQueueSimulatorRunning = false;
    console.log('[QueueSimulator] Stopped');
  }
}

// 可通过环境变量控制模拟器开关
if (process.env.ENABLE_QUEUE_SIMULATOR === 'true') {
  startQueueSimulator().catch(console.error);
}

// 启动服务器
function startServer() {
  const server = app.listen(PORT, () => {
    console.log(`[Server] Patient Guide API running on http://localhost:${PORT}`);
    console.log(`[Server] Health check: http://localhost:${PORT}/api/health`);

    // 如果启用了环境变量，启动叫号模拟器
    if (process.env.ENABLE_QUEUE_SIMULATOR === 'true') {
      startQueueSimulator().catch(console.error);
    }
  });

  // 优雅关闭
  process.on('SIGTERM', () => {
    console.log('[Server] SIGTERM received, shutting down...');
    stopQueueSimulator();
    server.close(() => {
      console.log('[Server] Server closed');
      process.exit(0);
    });
  });

  process.on('SIGINT', () => {
    console.log('[Server] SIGINT received, shutting down...');
    stopQueueSimulator();
    server.close(() => {
      console.log('[Server] Server closed');
      process.exit(0);
    });
  });
}

// 仅在直接运行时启动
if (require.main === module) {
  startServer();
}

export { app, startServer };