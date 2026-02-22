const crypto = require('crypto');
const { env } = require('../config/env');

function signPayload(payload) {
  return crypto
    .createHmac('sha256', env.eventHmacSecret)
    .update(JSON.stringify(payload))
    .digest('hex');
}

function isValidSignature(payload, signature) {
  const expected = signPayload(payload);
  const left = Buffer.from(signature || '', 'utf8');
  const right = Buffer.from(expected, 'utf8');
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

module.exports = {
  signPayload,
  isValidSignature
};
