const dotenv = require('dotenv');

dotenv.config();

function asNumber(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: asNumber(process.env.PORT, 3000),
  databaseUrl: process.env.DATABASE_URL,
  redisUrl: process.env.REDIS_URL,
  smtpHost: process.env.SMTP_HOST,
  smtpPort: asNumber(process.env.SMTP_PORT, 1025),
  smtpSecure: String(process.env.SMTP_SECURE || 'false') === 'true',
  smtpUser: process.env.SMTP_USER || '',
  smtpPass: process.env.SMTP_PASS || '',
  smtpFrom: process.env.SMTP_FROM || 'payroll-notify@university.local',
  eventHmacSecret: process.env.PAYROLL_EVENT_HMAC_SECRET || '',
  retryAttempts: asNumber(process.env.RETRY_ATTEMPTS, 3),
  retryIntervalMs: asNumber(process.env.RETRY_INTERVAL_MS, 20000),
  emailTimeoutMs: asNumber(process.env.EMAIL_TIMEOUT_MS, 5000),
  logRetentionDays: asNumber(process.env.LOG_RETENTION_DAYS, 365),
  workerConcurrency: asNumber(process.env.WORKER_CONCURRENCY, 20)
};

function assertRequired() {
  const missing = [];
  if (!env.databaseUrl) missing.push('DATABASE_URL');
  if (!env.redisUrl) missing.push('REDIS_URL');
  if (!env.smtpHost) missing.push('SMTP_HOST');
  if (!env.eventHmacSecret) missing.push('PAYROLL_EVENT_HMAC_SECRET');
  if (missing.length > 0) {
    throw new Error(`Missing required env vars: ${missing.join(', ')}`);
  }
}

module.exports = { env, assertRequired };
