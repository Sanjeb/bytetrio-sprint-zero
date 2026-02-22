const { query } = require('../config/db');

async function insertAuditLog(entry) {
  const { rows } = await query(
    `
      INSERT INTO audit_logs (
        notification_id,
        user_id,
        recipient_email,
        notification_type,
        action,
        details
      ) VALUES ($1,$2,$3,$4,$5,$6)
      RETURNING *
    `,
    [
      entry.notification_id || null,
      entry.user_id || null,
      entry.recipient_email || null,
      entry.notification_type || null,
      entry.action,
      entry.details || {}
    ]
  );
  return rows[0];
}

async function searchLogs(filters) {
  const conditions = ['1=1'];
  const params = [];

  if (filters.userId) {
    params.push(filters.userId);
    conditions.push(`user_id = $${params.length}`);
  }
  if (filters.from) {
    params.push(filters.from);
    conditions.push(`logged_at >= $${params.length}`);
  }
  if (filters.to) {
    params.push(filters.to);
    conditions.push(`logged_at <= $${params.length}`);
  }

  params.push(filters.limit || 200);

  const sql = `
    SELECT * FROM audit_logs
    WHERE ${conditions.join(' AND ')}
    ORDER BY logged_at DESC
    LIMIT $${params.length}
  `;

  const { rows } = await query(sql, params);
  return rows;
}

async function cleanupOldLogs(retentionDays) {
  const { rowCount } = await query("DELETE FROM audit_logs WHERE logged_at < NOW() - ($1::text || ' days')::interval", [
    String(retentionDays)
  ]);
  return rowCount;
}

module.exports = {
  insertAuditLog,
  searchLogs,
  cleanupOldLogs
};
