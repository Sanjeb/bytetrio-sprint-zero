const { query } = require('../config/db');

async function ensureReminderRegistry(userId, payrollCycle) {
  const { rows } = await query(
    `
      INSERT INTO reminder_registry(user_id, payroll_cycle)
      VALUES ($1, $2)
      ON CONFLICT (user_id, payroll_cycle) DO UPDATE SET user_id = EXCLUDED.user_id
      RETURNING *
    `,
    [userId, payrollCycle]
  );
  return rows[0];
}

async function setReminderSent(userId, payrollCycle, reminderNotificationId) {
  const { rows } = await query(
    `
      UPDATE reminder_registry
      SET reminder_sent = TRUE, reminder_notification_id = $3
      WHERE user_id = $1 AND payroll_cycle = $2
      RETURNING *
    `,
    [userId, payrollCycle, reminderNotificationId]
  );
  return rows[0] || null;
}

async function hasReminderBeenSent(userId, payrollCycle) {
  const { rows } = await query(
    'SELECT reminder_sent FROM reminder_registry WHERE user_id = $1 AND payroll_cycle = $2',
    [userId, payrollCycle]
  );
  return rows[0] ? rows[0].reminder_sent : false;
}

module.exports = {
  ensureReminderRegistry,
  setReminderSent,
  hasReminderBeenSent
};
