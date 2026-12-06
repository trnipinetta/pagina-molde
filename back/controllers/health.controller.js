const healthService = require('../service/health.service');
const database = require('../config/database');

async function getHealth(_req, res, next) {
  try {
    await database.checkConnection();
    res.json(healthService.getStatus());
  } catch (error) {
    next(error);
  }
}

module.exports = { getHealth };
