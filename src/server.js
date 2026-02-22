const { createApp } = require('./app');
const { assertRequired, env } = require('./config/env');
const { query } = require('./config/db');
const { logger } = require('./utils/logger');

async function start() {
  assertRequired();
  await query('SELECT 1');

  const app = createApp();
  app.listen(env.port, () => {
    logger.info({ port: env.port }, 'notification api started');
  });
}

start().catch((error) => {
  logger.error({ err: error }, 'failed to start api');
  process.exit(1);
});
