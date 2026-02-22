const { query } = require('../config/db');

async function listTemplates(eventType) {
  if (eventType) {
    const { rows } = await query(
      'SELECT * FROM templates WHERE event_type = $1 ORDER BY template_key ASC, version DESC',
      [eventType]
    );
    return rows;
  }

  const { rows } = await query('SELECT * FROM templates ORDER BY event_type ASC, version DESC', []);
  return rows;
}

async function getById(id) {
  const { rows } = await query('SELECT * FROM templates WHERE id = $1', [id]);
  return rows[0] || null;
}

async function createTemplateVersion(input) {
  const { rows } = await query(
    `
      WITH next_version AS (
        SELECT COALESCE(MAX(version), 0) + 1 AS version
        FROM templates
        WHERE template_key = $1
      )
      INSERT INTO templates (
        template_key,
        event_type,
        version,
        subject_template,
        body_template,
        is_active,
        created_by
      )
      SELECT $1, $2, version, $3, $4, FALSE, $5
      FROM next_version
      RETURNING *
    `,
    [input.template_key, input.event_type, input.subject_template, input.body_template, input.created_by]
  );
  return rows[0];
}

async function publishTemplate(id) {
  const template = await getById(id);
  if (!template) return null;

  await query('UPDATE templates SET is_active = FALSE WHERE event_type = $1', [template.event_type]);
  const { rows } = await query('UPDATE templates SET is_active = TRUE WHERE id = $1 RETURNING *', [id]);
  return rows[0] || null;
}

async function getActiveByEventType(eventType) {
  const { rows } = await query('SELECT * FROM templates WHERE event_type = $1 AND is_active = TRUE LIMIT 1', [eventType]);
  return rows[0] || null;
}

module.exports = {
  listTemplates,
  getById,
  createTemplateVersion,
  publishTemplate,
  getActiveByEventType
};
