const { query } = require('../config/db');

async function createNotification(input) {
  const sql = `
    INSERT INTO notifications (
      event_id,
      notification_type,
      user_id,
      recipient_email,
      channel,
      template_id,
      status,
      subject,
      rendered_body,
      context,
      payroll_cycle
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
    ON CONFLICT (event_id, user_id, notification_type, channel)
    DO UPDATE SET
      template_id = EXCLUDED.template_id,
      subject = EXCLUDED.subject,
      rendered_body = EXCLUDED.rendered_body,
      context = EXCLUDED.context,
      payroll_cycle = EXCLUDED.payroll_cycle,
      updated_at = NOW()
    RETURNING *
  `;

  const params = [
    input.event_id || null,
    input.notification_type,
    input.user_id || null,
    input.recipient_email,
    input.channel,
    input.template_id || null,
    input.status || 'QUEUED',
    input.subject || null,
    input.rendered_body || null,
    input.context,
    input.payroll_cycle || null
  ];

  const { rows } = await query(sql, params);
  return rows[0];
}

async function updateStatus(id, status, sentAt) {
  const { rows } = await query(
    'UPDATE notifications SET status = $2, sent_at = $3, updated_at = NOW() WHERE id = $1 RETURNING *',
    [id, status, sentAt || null]
  );
  return rows[0] || null;
}

async function addAttempt(input) {
  const { rows } = await query(
    `
      INSERT INTO notification_attempts (
        notification_id,
        attempt_no,
        succeeded,
        error_summary,
        metadata
      ) VALUES ($1,$2,$3,$4,$5)
      RETURNING *
    `,
    [input.notification_id, input.attempt_no, input.succeeded, input.error_summary || null, input.metadata || {}]
  );
  return rows[0];
}

module.exports = {
  createNotification,
  updateStatus,
  addAttempt
};
