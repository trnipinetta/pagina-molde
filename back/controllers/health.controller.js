const healthService = require('../service/health.service');

function getHealth(_req, res) {
  res.json(healthService.getStatus());
}

module.exports = { getHealth };
