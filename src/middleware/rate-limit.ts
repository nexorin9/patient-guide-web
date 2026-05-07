/**
 * API 限流中间件
 * 同一 IP 每分钟最多 60 请求
 */

interface RateLimitEntry {
  count: number;
  resetTime: number;
}

// 存储 IP 请求记录
const rateLimitMap = new Map<string, RateLimitEntry>();

// 配置
const WINDOW_MS = 60 * 1000; // 1分钟窗口
const MAX_REQUESTS = 60; // 最大请求数

/**
 * 清理过期的记录
 */
function cleanExpiredEntries(): void {
  const now = Date.now();
  const entries = Array.from(rateLimitMap.entries());
  for (const [ip, entry] of entries) {
    if (now > entry.resetTime) {
      rateLimitMap.delete(ip);
    }
  }
}

// 每分钟清理一次
setInterval(cleanExpiredEntries, WINDOW_MS);

/**
 * 创建限流中间件
 */
export function createRateLimitMiddleware() {
  return (req: any, res: any, next: any): void => {
    // 获取客户端 IP
    const ip = req.ip || req.connection.remoteAddress || 'unknown';

    const now = Date.now();
    let entry = rateLimitMap.get(ip);

    // 如果没有记录或已过期，创建新记录
    if (!entry || now > entry.resetTime) {
      entry = {
        count: 1,
        resetTime: now + WINDOW_MS
      };
      rateLimitMap.set(ip, entry);
      next();
      return;
    }

    // 增加计数
    entry.count++;

    // 如果超过限制，返回 429
    if (entry.count > MAX_REQUESTS) {
      const remainingMs = entry.resetTime - now;
      const remainingSeconds = Math.ceil(remainingMs / 1000);

      res.status(429).json({
        success: false,
        error: '请求过于频繁',
        message: `请 ${remainingSeconds} 秒后重试`,
        retryAfter: remainingSeconds
      });
      return;
    }

    // 添加限流信息头
    res.setHeader('X-RateLimit-Limit', MAX_REQUESTS.toString());
    res.setHeader('X-RateLimit-Remaining', (MAX_REQUESTS - entry.count).toString());
    res.setHeader('X-RateLimit-Reset', entry.resetTime.toString());

    next();
  };
}

/**
 * 获取当前限流状态（用于调试）
 */
export function getRateLimitStatus(ip: string): RateLimitEntry | null {
  return rateLimitMap.get(ip) || null;
}

/**
 * 重置限流记录（用于测试）
 */
export function resetRateLimit(): void {
  rateLimitMap.clear();
}