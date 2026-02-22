const { queues } = require('../config/queue');
const { env } = require('../config/env');
const { QueueJobs, NotificationTypes } = require('../config/constants');
const notificationsModel = require('../models/notificationsModel');
const remindersModel = require('../models/remindersModel');
const templateService = require('./templateService');
const preferenceService = require('./preferenceService');
const emailService = require('./emailService');
const auditService = require('./auditService');
const { plusHours } = require('../utils/time');

async function enqueueSendJob(payload, opts = {}) {
  const priority = payload.notificationType === NotificationTypes.PAYROLL_FAILED ? 1 : 5;
  const jobId = opts.jobId || `${payload.eventId || 'manual'}:${payload.notificationType}:${payload.userId || payload.recipientEmail}`;

  await queues.notifications.add(QueueJobs.SEND_NOTIFICATION, payload, {
    jobId,
    attempts: env.retryAttempts,
    backoff: {
      type: 'fixed',
      delay: env.retryIntervalMs
    },
    priority,
    removeOnComplete: 1000,
    removeOnFail: false,
    delay: opts.delayMs || 0
  });
}

async function enqueueReminderJob({ userId, userExternalId, recipientEmail, payrollCycle, sourceNotificationId }) {
  const reminderJobId = `reminder:${userId}:${payrollCycle}`;

  await remindersModel.ensureReminderRegistry(userId, payrollCycle);

  await queues.notifications.add(
    QueueJobs.SEND_NOTIFICATION,
    {
      notificationType: NotificationTypes.PAYSLIP_REMINDER,
      eventId: `reminder-${payrollCycle}-${userId}`,
      userId,
      userExternalId,
      recipientEmail,
      context: {
        payrollCycle,
        sourceNotificationId,
        reminder: true
      },
      payrollCycle
    },
    {
      jobId: reminderJobId,
      attempts: 1,
      delay: plusHours(new Date(), 48).getTime() - Date.now(),
      removeOnComplete: 1000,
      removeOnFail: false
    }
  );
}

async function processSendJob(job, logger) {
  const payload = job.data;
  const result = {
    skipped: false,
    sent: false,
    reason: null
  };

  if (payload.notificationType === NotificationTypes.PAYSLIP_REMINDER && payload.payrollCycle) {
    const alreadySent = await remindersModel.hasReminderBeenSent(payload.userId, payload.payrollCycle);
    if (alreadySent) {
      result.skipped = true;
      result.reason = 'REMINDER_ALREADY_RESOLVED';
      return result;
    }
  }

  const template = await templateService.getActiveTemplateOrThrow(payload.notificationType);

  const permission = await preferenceService.isEmailAllowed(payload.userId, payload.notificationType);
  if (!permission.allowed) {
    const skippedRecord = await notificationsModel.createNotification({
      event_id: payload.eventId,
      notification_type: payload.notificationType,
      user_id: payload.userId,
      recipient_email: payload.recipientEmail,
      channel: 'EMAIL',
      template_id: template.id,
      status: 'SKIPPED',
      context: {
        ...payload.context,
        skippedReason: permission.reason
      },
      payroll_cycle: payload.payrollCycle || null
    });

    await auditService.logAction('NOTIFICATION_SKIPPED', {
      notification_id: skippedRecord.id,
      user_id: payload.userId,
      recipient_email: payload.recipientEmail,
      notification_type: payload.notificationType,
      details: { reason: permission.reason }
    });

    result.skipped = true;
    result.reason = permission.reason;
    return result;
  }

  const rendered = templateService.render(template, payload.context || {});
  const notification = await notificationsModel.createNotification({
    event_id: payload.eventId,
    notification_type: payload.notificationType,
    user_id: payload.userId,
    recipient_email: payload.recipientEmail,
    channel: 'EMAIL',
    template_id: template.id,
    status: 'QUEUED',
    subject: rendered.subject,
    rendered_body: rendered.body,
    context: payload.context || {},
    payroll_cycle: payload.payrollCycle || null
  });

  if (notification.status === 'SENT') {
    result.skipped = true;
    result.reason = 'ALREADY_SENT';
    return result;
  }

  try {
    const sendInfo = await emailService.sendEmail({
      to: payload.recipientEmail,
      subject: rendered.subject,
      html: rendered.body,
      metadata: {
        notificationId: notification.id,
        eventId: payload.eventId,
        type: payload.notificationType
      }
    });

    await notificationsModel.addAttempt({
      notification_id: notification.id,
      attempt_no: job.attemptsMade + 1,
      succeeded: true,
      metadata: { messageId: sendInfo.messageId }
    });

    await notificationsModel.updateStatus(notification.id, 'SENT', new Date());

    await auditService.logAction('NOTIFICATION_SENT', {
      notification_id: notification.id,
      user_id: payload.userId,
      recipient_email: payload.recipientEmail,
      notification_type: payload.notificationType,
      details: { messageId: sendInfo.messageId }
    });

    if (payload.notificationType === NotificationTypes.PAYSLIP_GENERATED && payload.payrollCycle) {
      await enqueueReminderJob({
        userId: payload.userId,
        userExternalId: payload.userExternalId,
        recipientEmail: payload.recipientEmail,
        payrollCycle: payload.payrollCycle,
        sourceNotificationId: notification.id
      });
    }

    if (payload.notificationType === NotificationTypes.PAYSLIP_REMINDER && payload.payrollCycle) {
      await remindersModel.setReminderSent(payload.userId, payload.payrollCycle, notification.id);
    }

    result.sent = true;
    return result;
  } catch (error) {
    await notificationsModel.addAttempt({
      notification_id: notification.id,
      attempt_no: job.attemptsMade + 1,
      succeeded: false,
      error_summary: error.message,
      metadata: { stack: error.stack }
    });

    if (job.attemptsMade + 1 >= (job.opts.attempts || env.retryAttempts)) {
      await notificationsModel.updateStatus(notification.id, 'FAILED');
      await auditService.logAction('NOTIFICATION_FAILED_FINAL', {
        notification_id: notification.id,
        user_id: payload.userId,
        recipient_email: payload.recipientEmail,
        notification_type: payload.notificationType,
        details: { error: error.message }
      });
    }

    logger.error({ err: error, notificationId: notification.id }, 'notification send failed');
    throw error;
  }
}

module.exports = {
  enqueueSendJob,
  processSendJob
};
