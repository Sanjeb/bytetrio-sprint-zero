const { Worker } = require('bullmq');
const { redisConnection } = require('../config/queue');
const { env, assertRequired } = require('../config/env');
const { QueueJobs } = require('../config/constants');
const notificationService = require('../services/notificationService');
const { logger } = require('../utils/logger');

assertRequired();

const worker = new Worker(
  'notifications',
  async (job) => {
    if (job.name !== QueueJobs.SEND_NOTIFICATION) return null;
    return notificationService.processSendJob(job, logger);
  },
  {
    connection: redisConnection,
    concurrency: env.workerConcurrency
  }
);

worker.on('completed', (job) => {
  logger.info({ jobId: job.id, name: job.name }, 'notification job completed');
});

worker.on('failed', (job, err) => {
  logger.error({ jobId: job?.id, name: job?.name, err }, 'notification job failed');
});

logger.info({ concurrency: env.workerConcurrency }, 'notification worker started');
