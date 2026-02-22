const logsModel = require('../models/logsModel');

async function logAction(action, details = {}) {
  return logsModel.insertAuditLog({
    action,
    ...details
  });
}

module.exports = {
  logAction
};
