const adminService = require('../service/admin.service');
const { getSessionToken } = require('../middlewares/require-admin.middleware');

const sessionCookiePath = '/api/admin';
const sessionMaxAgeSeconds = 8 * 60 * 60;

function setSessionCookie(res, token) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `owner_session=${token}; HttpOnly; SameSite=Strict; Path=${sessionCookiePath}; Max-Age=${sessionMaxAgeSeconds}${secure}`
  );
}

function clearSessionCookie(res) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `owner_session=; HttpOnly; SameSite=Strict; Path=${sessionCookiePath}; Max-Age=0${secure}`
  );
}

async function login(req, res, next) {
  try {
    const body = req.body || {};
    const session = await adminService.login(body.email, body.password);
    setSessionCookie(res, session.token);
    res.json({ authenticated: true, email: session.email });
  } catch (error) {
    next(error);
  }
}

async function getSession(req, res, next) {
  try {
    const token = getSessionToken(req);
    const session = await adminService.getSession(token);
    if (!session) {
      res.status(401).json({ error: 'Iniciá sesión para ver la agenda.' });
      return;
    }

    res.json({ authenticated: true, email: session.email });
  } catch (error) {
    next(error);
  }
}

async function logout(req, res, next) {
  try {
    await adminService.logout(getSessionToken(req));
    clearSessionCookie(res);
    res.status(204).end();
  } catch (error) {
    next(error);
  }
}

async function getAgenda(req, res, next) {
  try {
    if (req.query.month) {
      const appointments = await adminService.getAgendaMonth(req.query.month);
      res.json({ month: req.query.month, appointments });
      return;
    }

    const agenda = await adminService.getAgenda(req.query.date);
    res.json(agenda);
  } catch (error) {
    next(error);
  }
}

async function createAppointment(req, res, next) {
  try {
    const result = await adminService.createAppointment(req.body || {});
    const appointmentSummary = result.appointments.length > 1
      ? `Se agregaron ${result.appointments.length} turnos de la serie.`
      : 'El turno se agregó.';
    res.status(201).json({
      message: result.emailSkipped
        ? `${appointmentSummary} No se envió un correo porque no se ingresó una dirección.`
        : result.emailSent
          ? `${appointmentSummary} Se envió la confirmación al cliente.`
          : `${appointmentSummary} No se pudo enviar el correo de confirmación.`,
      emailSent: result.emailSent,
      emailSkipped: result.emailSkipped,
      appointment: result.appointment,
      appointments: result.appointments
    });
  } catch (error) {
    next(error);
  }
}

async function getBusinessSchedule(req, res, next) {
  try {
    const schedule = await adminService.getBusinessSchedule();
    res.json({ schedule });
  } catch (error) {
    next(error);
  }
}

async function updateBusinessSchedule(req, res, next) {
  try {
    const schedule = await adminService.updateBusinessSchedule(req.body?.schedule);
    res.json({ message: 'El horario de atención se actualizó.', schedule });
  } catch (error) {
    next(error);
  }
}

async function repeatAppointment(req, res, next) {
  try {
    const result = await adminService.repeatAppointment(
      req.params.id,
      req.body?.repeatEveryDays
    );
    const seriesSummary = `Se creó una serie de ${result.appointments.length} turnos.`;
    res.json({
      message: result.emailSkipped
        ? `${seriesSummary} No se envió un correo porque el cliente no tiene una dirección.`
        : result.emailSent
          ? `${seriesSummary} Se envió la confirmación al cliente.`
          : `${seriesSummary} No se pudo enviar el correo de confirmación.`,
      emailSent: result.emailSent,
      emailSkipped: result.emailSkipped,
      repeatEveryDays: result.repeatEveryDays,
      appointments: result.appointments
    });
  } catch (error) {
    next(error);
  }
}

async function cancelAppointment(req, res, next) {
  try {
    const result = await adminService.cancelAppointment(req.params.id);
    res.json({
      message: result.emailSent
        ? 'El turno se canceló y se notificó al cliente.'
        : 'El turno se canceló, pero no se pudo enviar el correo al cliente.',
      emailSent: result.emailSent,
      appointment: result.appointment
    });
  } catch (error) {
    next(error);
  }
}

async function rescheduleAppointment(req, res, next) {
  try {
    const result = await adminService.rescheduleAppointment(
      req.params.id,
      req.body?.date,
      req.body?.time
    );
    res.json({
      message: result.emailSent
        ? 'El turno se reprogramó y se notificó al cliente.'
        : 'El turno se reprogramó, pero no se pudo enviar el correo al cliente.',
      emailSent: result.emailSent,
      appointment: result.appointment
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  cancelAppointment,
  createAppointment,
  getAgenda,
  getBusinessSchedule,
  getSession,
  login,
  logout,
  repeatAppointment,
  rescheduleAppointment,
  updateBusinessSchedule
};
