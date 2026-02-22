const nodemailer = require('nodemailer');
const { env } = require('../config/env');

const transport = nodemailer.createTransport({
  host: env.smtpHost,
  port: env.smtpPort,
  secure: env.smtpSecure,
  auth: env.smtpUser ? { user: env.smtpUser, pass: env.smtpPass } : undefined,
  connectionTimeout: env.emailTimeoutMs
});

async function sendEmail({ to, subject, html, metadata }) {
  const info = await transport.sendMail({
    from: env.smtpFrom,
    to,
    subject,
    html,
    headers: {
      'x-payroll-notify-meta': JSON.stringify(metadata || {})
    }
  });

  return info;
}

module.exports = {
  sendEmail
};
