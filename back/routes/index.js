const express = require('express');
const appointmentRoutes = require('./appointment.routes');
const healthRoutes = require('./health.routes');
const router = express.Router();

router.use('/health', healthRoutes);
router.use('/appointments', appointmentRoutes);

module.exports = router;
