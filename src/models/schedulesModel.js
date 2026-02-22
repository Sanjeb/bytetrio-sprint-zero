const { query } = require('../config/db');

async function createSchedule(input) {
  const { rows } = await query(
    `
      INSERT INTO scheduled_jobs (
        title,
        created_by,
        notification_type,
        target_filter,
        template_id,
        payload,
        run_at,
        status,
        queue_job_id
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,'PENDING',$8)
      RETURNING *
    `,
    [
      input.title,
      input.created_by,
      input.notification_type,
      input.target_filter || {},
      input.template_id || null,
      input.payload,
      input.run_at,
      input.queue_job_id || null
    ]
  );
  return rows[0];
}

async function updateSchedule(id, input) {
  const { rows } = await query(
    `
      UPDATE scheduled_jobs
      SET
        title = $2,
        notification_type = $3,
        target_filter = $4,
        payload = $5,
        run_at = $6,
        updated_at = NOW()
      WHERE id = $1 AND status = 'PENDING'
      RETURNING *
    `,
    [id, input.title, input.notification_type, input.target_filter, input.payload, input.run_at]
  );
  return rows[0] || null;
}

async function cancelSchedule(id) {
  const { rows } = await query(
    `
      UPDATE scheduled_jobs
      SET status = 'CANCELLED', updated_at = NOW()
      WHERE id = $1 AND status = 'PENDING'
      RETURNING *
    `,
    [id]
  );
  return rows[0] || null;
}

async function listSchedules() {
  const { rows } = await query('SELECT * FROM scheduled_jobs ORDER BY run_at ASC', []);
  return rows;
}

async function getById(id) {
  const { rows } = await query('SELECT * FROM scheduled_jobs WHERE id = $1', [id]);
  return rows[0] || null;
}

async function markRunning(id) {
  await query("UPDATE scheduled_jobs SET status = 'RUNNING', updated_at = NOW() WHERE id = $1", [id]);
}

async function markCompleted(id) {
  await query("UPDATE scheduled_jobs SET status = 'COMPLETED', updated_at = NOW() WHERE id = $1", [id]);
}

async function attachQueueJobId(id, queueJobId) {
  await query('UPDATE scheduled_jobs SET queue_job_id = $2, updated_at = NOW() WHERE id = $1', [id, queueJobId]);
}

module.exports = {
  createSchedule,
  updateSchedule,
  cancelSchedule,
  listSchedules,
  getById,
  markRunning,
  markCompleted,
  attachQueueJobId
};
