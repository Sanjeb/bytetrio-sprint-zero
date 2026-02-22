const { query } = require('../config/db');

async function findByExternalId(externalId) {
  const { rows } = await query('SELECT * FROM users WHERE external_id = $1 AND is_active = TRUE', [externalId]);
  return rows[0] || null;
}

async function listByFilter({ department, role }) {
  const conditions = ['is_active = TRUE'];
  const params = [];

  if (department) {
    params.push(department);
    conditions.push(`department = $${params.length}`);
  }
  if (role) {
    params.push(role);
    conditions.push(`role = $${params.length}`);
  }

  const sql = `SELECT * FROM users WHERE ${conditions.join(' AND ')}`;
  const { rows } = await query(sql, params);
  return rows;
}

async function listAllActive() {
  const { rows } = await query('SELECT * FROM users WHERE is_active = TRUE', []);
  return rows;
}

module.exports = {
  findByExternalId,
  listByFilter,
  listAllActive
};
