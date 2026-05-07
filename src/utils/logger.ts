/**
 * 统一日志模块
 * 支持 info/warn/error 三个级别
 * 日志输出到 logs/app.log，自动创建 logs/ 目录
 * 包含时间戳和调用位置
 * 日志轮转：单文件最大 5MB，超出创建新文件（logs/app.log.1, .2）
 */

import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

const LOG_DIR = path.join(__dirname, '..', '..', 'logs');
const LOG_FILE = path.join(LOG_DIR, 'app.log');
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const MAX_ROTATED_FILES = 2;

enum LogLevel {
  INFO = 'INFO',
  WARN = 'WARN',
  ERROR = 'ERROR',
}

interface LogEntry {
  timestamp: string;
  level: LogLevel;
  message: string;
  caller: string;
}

/**
 * 获取调用位置信息
 */
function getCallerLocation(): string {
  const stack = new Error().stack;
  if (!stack) return 'unknown';
  const lines = stack.split('\n');
  // Skip first 3 lines: Error, getCallerLocation, log
  for (let i = 3; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line && !line.startsWith('at ')) continue;
    const match = line.match(/at\s+(.+):(\d+):\d+/);
    if (match) {
      const filePath = match[1];
      const lineNum = match[2];
      const fileName = path.basename(filePath);
      return `${fileName}:${lineNum}`;
    }
  }
  return 'unknown';
}

/**
 * 确保日志目录存在
 */
function ensureLogDir(): void {
  if (!fs.existsSync(LOG_DIR)) {
    fs.mkdirSync(LOG_DIR, { recursive: true });
  }
}

/**
 * 检查并执行日志轮转
 */
function rotateLogIfNeeded(): void {
  ensureLogDir();
  if (!fs.existsSync(LOG_FILE)) return;

  const stats = fs.statSync(LOG_FILE);
  if (stats.size >= MAX_FILE_SIZE) {
    rotateLogs();
  }
}

/**
 * 执行日志文件轮转
 */
function rotateLogs(): void {
  // 删除最旧的日志 app.log.2
  const oldest = path.join(LOG_DIR, 'app.log.2');
  if (fs.existsSync(oldest)) {
    fs.unlinkSync(oldest);
  }

  // app.log.1 -> app.log.2
  const middle = path.join(LOG_DIR, 'app.log.1');
  if (fs.existsSync(middle)) {
    fs.renameSync(middle, oldest);
  }

  // app.log -> app.log.1
  fs.renameSync(LOG_FILE, middle);
}

/**
 * 写入日志条目
 */
function writeLog(level: LogLevel, message: string): void {
  rotateLogIfNeeded();
  ensureLogDir();

  const entry: LogEntry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    caller: getCallerLocation(),
  };

  const logLine = `[${entry.timestamp}] [${entry.level}] [${entry.caller}] ${message}${os.EOL}`;

  fs.appendFileSync(LOG_FILE, logLine, 'utf8');
}

/**
 * Info 级别日志
 */
export function info(message: string): void {
  writeLog(LogLevel.INFO, message);
}

/**
 * Warn 级别日志
 */
export function warn(message: string): void {
  writeLog(LogLevel.WARN, message);
}

/**
 * Error 级别日志
 */
export function error(message: string): void {
  writeLog(LogLevel.ERROR, message);
}

const logger = {
  info,
  warn,
  error,
};

export default logger;
