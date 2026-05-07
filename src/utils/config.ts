import * as fs from 'fs';
import * as path from 'path';
import * as yaml from 'js-yaml';
import * as dotenv from 'dotenv';

// Load environment variables from .env file
dotenv.config();

interface DatabaseConfig {
  path: string;
  history_path: string;
}

interface ApiConfig {
  port: number;
  prefix: string;
  cors_origin: string;
}

interface DepartmentConfig {
  config_path: string;
  layout_path: string;
}

interface LoggingConfig {
  level: 'debug' | 'info' | 'warn' | 'error';
  path: string;
  max_size: number;
}

interface QueueWaitConfig {
  calibration_days: number;
  default_wait: number;
}

interface MockConfig {
  enabled: boolean;
}

export interface AppConfig {
  database: DatabaseConfig;
  api: ApiConfig;
  department: DepartmentConfig;
  logging: LoggingConfig;
  queue_wait: QueueWaitConfig;
  mock: MockConfig;
}

let cachedConfig: AppConfig | null = null;

/**
 * Load configuration from config.yaml with environment variable overrides
 */
export function loadConfig(): AppConfig {
  if (cachedConfig) {
    return cachedConfig;
  }

  // Determine config file path (from project root)
  const configPath = path.resolve(process.cwd(), 'config.yaml');

  if (!fs.existsSync(configPath)) {
    throw new Error(`Configuration file not found: ${configPath}`);
  }

  const fileContents = fs.readFileSync(configPath, 'utf8');
  const config = yaml.load(fileContents) as AppConfig;

  // Apply environment variable overrides
  // DATABASE_PATH
  if (process.env.DATABASE_PATH) {
    config.database.path = process.env.DATABASE_PATH;
  }
  // HISTORY_DB_PATH
  if (process.env.HISTORY_DB_PATH) {
    config.database.history_path = process.env.HISTORY_DB_PATH;
  }
  // API_PORT
  if (process.env.API_PORT) {
    const port = parseInt(process.env.API_PORT, 10);
    if (!isNaN(port) && port > 0 && port <= 65535) {
      config.api.port = port;
    }
  }
  // LOG_LEVEL
  if (process.env.LOG_LEVEL) {
    const level = process.env.LOG_LEVEL.toLowerCase();
    if (['debug', 'info', 'warn', 'error'].includes(level)) {
      config.logging.level = level as 'debug' | 'info' | 'warn' | 'error';
    }
  }
  // MOCK_MODE
  if (process.env.MOCK_MODE !== undefined) {
    config.mock.enabled = process.env.MOCK_MODE === 'true';
  }

  cachedConfig = config;
  return config;
}

/**
 * Get configuration (cached)
 */
export function getConfig(): AppConfig {
  return loadConfig();
}

/**
 * Get database path with environment variable override
 */
export function getDatabasePath(): string {
  return process.env.DATABASE_PATH || loadConfig().database.path;
}

/**
 * Get API port with environment variable override
 */
export function getApiPort(): number {
  if (process.env.API_PORT) {
    const port = parseInt(process.env.API_PORT, 10);
    if (!isNaN(port) && port > 0 && port <= 65535) {
      return port;
    }
  }
  return loadConfig().api.port;
}

/**
 * Get log level with environment variable override
 */
export function getLogLevel(): 'debug' | 'info' | 'warn' | 'error' {
  if (process.env.LOG_LEVEL) {
    const level = process.env.LOG_LEVEL.toLowerCase();
    if (['debug', 'info', 'warn', 'error'].includes(level)) {
      return level as 'debug' | 'info' | 'warn' | 'error';
    }
  }
  return loadConfig().logging.level;
}

/**
 * Clear cached config (useful for testing)
 */
export function clearConfigCache(): void {
  cachedConfig = null;
}