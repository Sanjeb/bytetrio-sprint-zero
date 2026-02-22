const express = require('express');
const helmet = require('helmet');
const pinoHttp = require('pino-http');
const { router } = require('./api/routes');
const { errorHandler } = require('./api/middleware');
const { logger } = require('./utils/logger');

function createApp() {
  const app = express();
  app.use(helmet());
  app.use(express.json({ limit: '1mb' }));
  app.use(pinoHttp({ logger }));

  app.use('/api/v1', router);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
