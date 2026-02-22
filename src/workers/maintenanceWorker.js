const { Worker } = require('bullmq');
const { redisConnection, queues } = require('../config/queue');
const { assertRequired, env } = require('../config/env');
const { QueueJobs } = require('../config/constants');
const { logger } = require('../utils/logger');
const schedulesModel = require('../models/schedulesModel');
const usersModel = require('../models/usersModel');
const logsModel = require('../models/logsModel');
const notificationService = require('../services/notificationService');

assertRequired();

async function dispatchScheduledNotification(scheduleId) {
  const schedule = await schedulesModel.getById(scheduleId);
  if (!schedule || schedule.status !== 'PENDING') return;

  await schedulesModel.markRunning(schedule.id);

  const filter = schedule.target_filter || {};
  const recipients = Object.keys(filter).length ? await usersModel.listByFilter(filter) : await usersModel.listAllActive();

  await Promise.all(
    recipients.map((user) =>
      notificationService.enqueueSendJob(
        {
          eventId: `scheduled:${schedule.id}`,
          notificationType: schedule.notification_type,
          userId: user.id,
          userExternalId: user.external_id,
          recipientEmail: user.email,
          context: schedule.payload,
          payrollCycle: schedule.payload?.payrollCycle || null
        },
        { jobId: `scheduled:${schedule.id}:${user.id}` }
      )
    )
  );

  await schedulesModel.markCompleted(schedule.id);
}

const maintenanceWorker = new Worker(
  'maintenance',
  async (job) => {
    if (job.name === QueueJobs.SCHEDULE_DISPATCH) {
      await dispatchScheduledNotification(job.data.scheduleId);
      return { ok: true };
    }

    if (job.name === QueueJobs.RETENTION_CLEANUP) {
      const deleted = await logsModel.cleanupOldLogs(env.logRetentionDays);
      return { deleted };
    }

    return null;
  },
  { connection: redisConnection, concurrency: 5 }
);

maintenanceWorker.on('completed', (job, result) => {
  logger.info({ jobId: job.id, name: job.name, result }, 'maintenance job completed');
});

maintenanceWorker.on('failed', (job, err) => {
  logger.error({ jobId: job?.id, name: job?.name, err }, 'maintenance job failed');
});

async function bootstrapRecurringJobs() {
  await queues.maintenance.add(
    QueueJobs.RETENTION_CLEANUP,
    {},
    {
      repeat: { pattern: '0 2 * * *' },
      jobId: 'retention-cleanup-daily',
      removeOnComplete: 100,
      removeOnFail: false
    }
  );
}

bootstrapRecurringJobs()
  .then(() => logger.info('maintenance worker started'))
  .catch((error) => {
    logger.error({ err: error }, 'maintenance worker bootstrap failed');
    process.exit(1);
  });
