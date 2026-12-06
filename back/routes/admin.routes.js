const express = require('express');
const { rateLimit } = require('express-rate-limit');
const {
  getAgenda,
  getBusinessSchedule,
  createAppointment,
  getSession,
  login,
  logout,
  cancelAppointment,
  repeatAppointment,
  rescheduleAppointment,
  updateBusinessSchedule
} = require('../controllers/admin.controller');
const { requireAdmin } = require('../middlewares/require-admin.middleware');

const router = express.Router();
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiados intentos. Esperá 15 minutos y volvé a probar.' }
});

router.post('/login', loginLimiter, login);
router.get('/session', getSession);
router.post('/logout', logout);
router.get('/appointments', requireAdmin, getAgenda);
router.post('/appointments', requireAdmin, createAppointment);
router.post('/appointments/:id/repeat', requireAdmin, repeatAppointment);
router.post('/appointments/:id/cancel', requireAdmin, cancelAppointment);
router.patch('/appointments/:id', requireAdmin, rescheduleAppointment);
router.get('/hours', requireAdmin, getBusinessSchedule);
router.put('/hours', requireAdmin, updateBusinessSchedule);

module.exports = router;
