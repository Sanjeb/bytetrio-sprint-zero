const { query } = require('../config/db');

async function getConfigValue(key) {
  const { rows } = await query('SELECT value FROM notification_config WHERE key = $1', [key]);
  return rows[0] ? rows[0].value : null;
}

module.exports = {
  getConfigValue
};
