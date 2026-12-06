const appointmentService = require('../service/appointment.service');

async function getAvailability(req, res, next) {
  try {
    const times = await appointmentService.getAvailableTimes(req.query.date);
    res.json({ date: req.query.date, times });
  } catch (error) {
    next(error);
  }
}

async function createAppointment(req, res, next) {
  try {
    const appointment = await appointmentService.createAppointment(req.body);
    const appointmentCount = appointment.appointments.length;
    const appointmentSummary = appointmentCount > 1
      ? `Confirmamos ${appointmentCount} turnos de la serie.`
      : 'Tu turno está confirmado.';
    res.status(201).json({
      message: appointment.emailSent
        ? `${appointmentSummary} Te enviamos un correo.`
        : `${appointmentSummary} No pudimos enviar el correo.`,
      emailSent: appointment.emailSent,
      appointments: appointment.appointments,
      appointment: {
        id: appointment.id,
        name: appointment.name,
        date: appointment.date,
        time: appointment.time,
        modality: appointment.modality
      }
    });
  } catch (error) {
    next(error);
  }
}

module.exports = { createAppointment, getAvailability };
