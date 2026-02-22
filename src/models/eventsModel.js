const { query } = require('../config/db');

async function createInboundEvent(input) {
  const sql = `
    INSERT INTO inbound_events (
      event_id,
      event_type,
      user_external_id,
      payload_hash,
      occurred_at,
      raw_payload,
      signature_valid
    ) VALUES ($1,$2,$3,$4,$5,$6,$7)
    RETURNING *
  `;
  const params = [
    input.event_id,
    input.event_type,
    input.user_external_id,
    input.payload_hash,
    input.occurred_at,
    input.raw_payload,
    input.signature_valid
  ];
  const { rows } = await query(sql, params);
  return rows[0];
}

module.exports = {
  createInboundEvent
};
