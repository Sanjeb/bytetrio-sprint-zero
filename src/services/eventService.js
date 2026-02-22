const usersModel = require('../models/usersModel');
const eventsModel = require('../models/eventsModel');
const { payloadHash } = require('../utils/hash');
const { isValidSignature } = require('../utils/security');
const notificationService = require('./notificationService');
const auditService = require('./auditService');
const { NotificationTypes } = require('../config/constants');

async function handlePayrollEvent(payload) {
  const { signature, ...signedBody } = payload;

  if (!isValidSignature(signedBody, signature)) {
    throw new Error('Invalid signature');
  }

  const occurredAt = payload.timestamp ? new Date(payload.timestamp) : new Date();
  const eventId = payload.eventId || `${payload.type}:${payload.userId || 'none'}:${payload.timestamp || occurredAt.toISOString()}`;
  const pHash = payloadHash(signedBody);

  try {
    await eventsModel.createInboundEvent({
      event_id: eventId,
      event_type: payload.type,
      user_external_id: payload.userId || null,
      payload_hash: pHash,
      occurred_at: occurredAt,
      raw_payload: signedBody,
      signature_valid: true
    });
  } catch (error) {
    if (error.code === '23505') {
      await auditService.logAction('EVENT_DUPLICATE_IGNORED', {
        notification_type: payload.type,
        details: { eventId, hash: pHash }
      });
      return { duplicate: true, eventId };
    }
    throw error;
  }

  if (payload.type === NotificationTypes.PAYROLL_FAILED) {
    const admins = await usersModel.listByFilter({ role: 'PAYROLL_ADMIN' });
    await Promise.all(
      admins.map((admin) =>
        notificationService.enqueueSendJob(
          {
            eventId,
            notificationType: NotificationTypes.PAYROLL_FAILED,
            userId: admin.id,
            userExternalId: admin.external_id,
            recipientEmail: admin.email,
            context: {
              month: payload.data?.month,
              errorSummary: payload.data?.errorSummary || 'Payroll processing failed',
              triggeredAt: payload.timestamp
            },
            payrollCycle: payload.data?.month || null
          },
          { jobId: `${eventId}:${admin.id}` }
        )
      )
    );
    return { accepted: true, eventId, recipients: admins.length };
  }

  const user = await usersModel.findByExternalId(payload.userId);
  if (!user) {
    throw new Error(`User not found for external id ${payload.userId}`);
  }

  await notificationService.enqueueSendJob(
    {
      eventId,
      notificationType: payload.type,
      userId: user.id,
      userExternalId: user.external_id,
      recipientEmail: user.email,
      context: {
        month: payload.data?.month,
        payslipUrl: payload.data?.url,
        errorSummary: payload.data?.errorSummary,
        timestamp: payload.timestamp
      },
      payrollCycle: payload.data?.month || null
    },
    { jobId: `${eventId}:${user.id}` }
  );

  await auditService.logAction('EVENT_ACCEPTED', {
    user_id: user.id,
    recipient_email: user.email,
    notification_type: payload.type,
    details: { eventId }
  });

  return { accepted: true, eventId, recipients: 1 };
}

module.exports = {
  handlePayrollEvent
};
