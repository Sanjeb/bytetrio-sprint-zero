const IORedis = require('ioredis');
const { Queue } = require('bullmq');
const { env } = require('./env');

const redisConnection = new IORedis(env.redisUrl, { maxRetriesPerRequest: null });

const queues = {
  notifications: new Queue('notifications', { connection: redisConnection }),
  maintenance: new Queue('maintenance', { connection: redisConnection })
};

module.exports = {
  redisConnection,
  queues
};
