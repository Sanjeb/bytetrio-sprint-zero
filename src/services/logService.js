const logsModel = require('../models/logsModel');
const usersModel = require('../models/usersModel');

async function searchLogs(query) {
  let userId = null;
  if (query.userExternalId) {
    const user = await usersModel.findByExternalId(query.userExternalId);
    if (!user) return [];
    userId = user.id;
  }

  return logsModel.searchLogs({
    userId,
    from: query.from || null,
    to: query.to || null,
    limit: query.limit ? Number(query.limit) : 200
  });
}

module.exports = {
  searchLogs
};
