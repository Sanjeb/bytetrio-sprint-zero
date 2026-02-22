const { queues } = require('../config/queue');
const { QueueJobs } = require('../config/constants');
const usersModel = require('../models/usersModel');
const schedulesModel = require('../models/schedulesModel');
const templateModel = require('../models/templatesModel');
const notificationService = require('./notificationService');

async function sendBroadcast(input, actorId) {
  const users = await usersModel.listAllActive();
  const batchId = `broadcast:${Date.now()}`;
  await Promise.all(
    users.map((user) =>
      notificationService.enqueueSendJob(
        {
          eventId: batchId,
          notificationType: 'ADMIN_BROADCAST',
          userId: user.id,
          userExternalId: user.external_id,
          recipientEmail: user.email,
          context: {
            title: input.title,
            message: input.message,
            payrollCycle: input.payrollCycle || null
          },
          payrollCycle: input.payrollCycle || null
        },
        { jobId: `${batchId}:${user.id}` }
      )
    )
  );

  return { queued: users.length, requestedBy: actorId };
}

async function sendTargeted(input) {
  const users = await usersModel.listByFilter({
    department: input.department,
    role: input.role
  });
  const batchId = `targeted:${Date.now()}`;

  await Promise.all(
    users.map((user) =>
      notificationService.enqueueSendJob(
        {
          eventId: batchId,
          notificationType: 'TARGETED_ANNOUNCEMENT',
          userId: user.id,
          userExternalId: user.external_id,
          recipientEmail: user.email,
          context: {
            title: input.title,
            message: input.message,
            department: input.department,
            role: input.role,
            payrollCycle: input.payrollCycle || null
          },
          payrollCycle: input.payrollCycle || null
        },
        { jobId: `${batchId}:${user.id}` }
      )
    )
  );

  return { queued: users.length };
}

async function createSchedule(input, actorId) {
  let template = null;
  if (input.templateId) {
    template = await templateModel.getById(input.templateId);
    if (!template) throw new Error('Template not found');
  }

  const schedule = await schedulesModel.createSchedule({
    title: input.title,
    created_by: actorId,
    notification_type: input.notificationType,
    target_filter: input.targetFilter || {},
    template_id: input.templateId || null,
    payload: input.payload,
    run_at: input.runAt
  });

  const delay = Math.max(0, new Date(input.runAt).getTime() - Date.now());
  const queueJob = await queues.maintenance.add(
    QueueJobs.SCHEDULE_DISPATCH,
    { scheduleId: schedule.id },
    {
      delay,
      removeOnComplete: 1000,
      removeOnFail: false,
      jobId: `schedule:${schedule.id}`
    }
  );

  await schedulesModel.attachQueueJobId(schedule.id, String(queueJob.id));
  return schedule;
}

async function updateSchedule(id, input) {
  const existingSchedule = await schedulesModel.getById(id);
  if (!existingSchedule || existingSchedule.status !== 'PENDING') return null;

  const merged = {
    title: input.title || existingSchedule.title,
    notificationType: input.notificationType || existingSchedule.notification_type,
    targetFilter: input.targetFilter || existingSchedule.target_filter,
    payload: input.payload || existingSchedule.payload,
    runAt: input.runAt || existingSchedule.run_at
  };

  const updated = await schedulesModel.updateSchedule(id, {
    title: merged.title,
    notification_type: merged.notificationType,
    target_filter: merged.targetFilter,
    payload: merged.payload,
    run_at: merged.runAt
  });

  if (!updated) return null;

  const existing = await queues.maintenance.getJob(`schedule:${id}`);
  if (existing) await existing.remove();

  const delay = Math.max(0, new Date(updated.run_at).getTime() - Date.now());
  const queueJob = await queues.maintenance.add(
    QueueJobs.SCHEDULE_DISPATCH,
    { scheduleId: updated.id },
    { delay, jobId: `schedule:${updated.id}`, removeOnComplete: 1000, removeOnFail: false }
  );

  await schedulesModel.attachQueueJobId(updated.id, String(queueJob.id));
  return updated;
}

async function cancelSchedule(id) {
  const cancelled = await schedulesModel.cancelSchedule(id);
  if (!cancelled) return null;

  const existing = await queues.maintenance.getJob(`schedule:${id}`);
  if (existing) {
    await existing.remove();
  }

  return cancelled;
}

module.exports = {
  sendBroadcast,
  sendTargeted,
  createSchedule,
  updateSchedule,
  cancelSchedule
};
