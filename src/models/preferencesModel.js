const { query } = require('../config/db');

async function getByUserId(userId) {
  const { rows } = await query('SELECT * FROM preferences WHERE user_id = $1', [userId]);
  return rows[0] || null;
}

async function upsertByUserId(userId, payload) {
  const sql = `
    INSERT INTO preferences (
      user_id,
      email_enabled,
      in_app_enabled,
      payslip_generated_enabled,
      payroll_delayed_enabled,
      payroll_failed_enabled,
      admin_broadcast_enabled,
      targeted_announcement_enabled,
      payslip_reminder_enabled,
      dnd_start,
      dnd_end,
      updated_at
    ) VALUES (
      $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,NOW()
    )
    ON CONFLICT (user_id) DO UPDATE SET
      email_enabled = EXCLUDED.email_enabled,
      in_app_enabled = EXCLUDED.in_app_enabled,
      payslip_generated_enabled = EXCLUDED.payslip_generated_enabled,
      payroll_delayed_enabled = EXCLUDED.payroll_delayed_enabled,
      payroll_failed_enabled = EXCLUDED.payroll_failed_enabled,
      admin_broadcast_enabled = EXCLUDED.admin_broadcast_enabled,
      targeted_announcement_enabled = EXCLUDED.targeted_announcement_enabled,
      payslip_reminder_enabled = EXCLUDED.payslip_reminder_enabled,
      dnd_start = EXCLUDED.dnd_start,
      dnd_end = EXCLUDED.dnd_end,
      updated_at = NOW()
    RETURNING *
  `;

  const params = [
    userId,
    payload.email_enabled,
    payload.in_app_enabled,
    payload.payslip_generated_enabled,
    payload.payroll_delayed_enabled,
    payload.payroll_failed_enabled,
    payload.admin_broadcast_enabled,
    payload.targeted_announcement_enabled,
    payload.payslip_reminder_enabled,
    payload.dnd_start,
    payload.dnd_end
  ];

  const { rows } = await query(sql, params);
  return rows[0];
}

module.exports = {
  getByUserId,
  upsertByUserId
};
