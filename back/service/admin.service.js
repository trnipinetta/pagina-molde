const { createHash, randomBytes, timingSafeEqual } = require('node:crypto');
const adminDao = require('../dao/admin.dao');
const appointmentService = require('./appointment.service');
const mailer = require('./mailer.service');
const {
  fromMysqlUtcDateTime,
  getBusinessDate,
  getBusinessDayUtcRange,
  getBusinessTime,
  getDateAfter,
  localDateTimeToUtc,
  moveWeekendToNextWeekday,
  toMysqlUtcDateTime
} = require('../utils/business-time');

const sessionLifetimeMs = 8 * 60 * 60 * 1000;

function createError(message, status) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function safeEqual(first, second) {
  const firstBuffer = Buffer.from(first);
  const secondBuffer = Buffer.from(second);

  return firstBuffer.length === secondBuffer.length
    && timingSafeEqual(firstBuffer, secondBuffer);
}

function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

function validateAppointmentId(id) {
  if (typeof id !== 'string' || !/^[1-9]\d*$/.test(id)) {
    throw createError('El número de turno no es válido.', 400);
  }
  return id;
}

function validateBusinessSchedule(input) {
  if (!Array.isArray(input) || input.length !== 7) {
    throw createError('La agenda debe incluir los siete días de la semana.', 400);
  }

  const seenWeekdays = new Set();
  const schedule = input.map((day) => {
    if (!day || !Number.isInteger(day.weekday) || day.weekday < 1 || day.weekday > 7) {
      throw createError('Hay un día de la semana no válido.', 400);
    }
    if (seenWeekdays.has(day.weekday)) {
      throw createError('No se puede repetir un día de la semana.', 400);
    }
    seenWeekdays.add(day.weekday);

    if (!Array.isArray(day.intervals) || day.intervals.length > 6) {
      throw createError('Cada día puede tener hasta seis franjas horarias.', 400);
    }

    const intervals = day.intervals.map((interval) => {
      if (
        !interval
        || typeof interval.opensAt !== 'string'
        || typeof interval.closesAt !== 'string'
        || !/^([01]\d|2[0-3]):[0-5]\d$/.test(interval.opensAt)
        || !/^([01]\d|2[0-3]):[0-5]\d$/.test(interval.closesAt)
        || interval.closesAt <= interval.opensAt
      ) {
        throw createError('Revisá que cada franja tenga una hora de cierre posterior a la de apertura.', 400);
      }
      return { opensAt: interval.opensAt, closesAt: interval.closesAt };
    }).sort((first, second) => first.opensAt.localeCompare(second.opensAt));

    for (let index = 1; index < intervals.length; index += 1) {
      if (intervals[index].opensAt < intervals[index - 1].closesAt) {
        throw createError('Las franjas del mismo día no pueden superponerse.', 400);
      }
    }

    return { weekday: day.weekday, intervals };
  });

  if (seenWeekdays.size !== 7) {
    throw createError('La agenda debe incluir los siete días de la semana.', 400);
  }

  return schedule.sort((first, second) => first.weekday - second.weekday);
}

function mapAgendaAppointment(appointment) {
  const startsAt = fromMysqlUtcDateTime(appointment.startsAt);
  const endsAt = fromMysqlUtcDateTime(appointment.endsAt);

  return {
    ...appointment,
    id: String(appointment.id),
    seriesId: appointment.seriesId ? String(appointment.seriesId) : null,
    repeatEveryDays: appointment.repeatEveryDays
      ? Number(appointment.repeatEveryDays)
      : null,
    date: getBusinessDate(startsAt),
    time: getBusinessTime(startsAt),
    startsAt: startsAt.toISOString(),
    endsAt: endsAt.toISOString()
  };
}

function mapVisibleAgendaAppointments(appointments) {
  return appointments
    .filter((appointment) => appointment.status !== 'cancelled')
    .map(mapAgendaAppointment);
}

function appointmentForEmail(appointment) {
  const startsAt = fromMysqlUtcDateTime(appointment.startsAt);
  return {
    ...appointment,
    date: getBusinessDate(startsAt),
    time: getBusinessTime(startsAt)
  };
}

function createAdminService(
  dao = adminDao,
  scheduler = appointmentService,
  adminMailer = mailer
) {
  async function login(email, password) {
    const adminEmail = process.env.ADMIN_EMAIL;
    const adminPassword = process.env.ADMIN_PASSWORD;

    if (!adminEmail || !adminPassword || adminPassword.length < 16) {
      throw createError('Configurá ADMIN_EMAIL y una ADMIN_PASSWORD de al menos 16 caracteres en .env.', 503);
    }

    const emailMatches = typeof email === 'string'
      && safeEqual(email.trim().toLowerCase(), adminEmail.trim().toLowerCase());
    const passwordMatches = typeof password === 'string'
      && safeEqual(password, adminPassword);

    if (!emailMatches || !passwordMatches) {
      throw createError('Correo o contraseña incorrectos.', 401);
    }

    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + sessionLifetimeMs);
    const tokenHash = hashToken(token);

    await dao.deleteExpiredSessions();
    await dao.createSession(tokenHash, toMysqlUtcDateTime(expiresAt));

    return {
      token,
      email: adminEmail,
      expiresAt
    };
  }

  async function getSession(token) {
    if (!token) {
      return null;
    }

    const session = await dao.findValidSession(hashToken(token));
    return session ? { email: process.env.ADMIN_EMAIL } : null;
  }

  async function logout(token) {
    if (token) {
      await dao.deleteSession(hashToken(token));
    }
  }

  async function getAgenda(date) {
    const range = getBusinessDayUtcRange(date);
    const [appointments, times] = await Promise.all([
      dao.findAppointmentsBetween(range.startsAt, range.endsAt),
      scheduler.getScheduleTimes(date)
    ]);
    return {
      date,
      times,
      appointments: mapVisibleAgendaAppointments(appointments)
    };
  }

  async function getAgendaMonth(month) {
    if (typeof month !== 'string' || !/^\d{4}-\d{2}$/.test(month)) {
      throw createError('Elegí un mes válido.', 400);
    }

    const [year, monthNumber] = month.split('-').map(Number);
    if (monthNumber < 1 || monthNumber > 12) {
      throw createError('Elegí un mes válido.', 400);
    }

    const monthStartDate = `${month}-01`;
    const nextMonthDate = new Date(Date.UTC(year, monthNumber, 1))
      .toISOString()
      .slice(0, 10);
    const startsAt = toMysqlUtcDateTime(localDateTimeToUtc(monthStartDate, '00:00'));
    const endsAt = toMysqlUtcDateTime(localDateTimeToUtc(nextMonthDate, '00:00'));
    const appointments = await dao.findAppointmentsBetween(startsAt, endsAt);

    return mapVisibleAgendaAppointments(appointments);
  }

  async function createAppointment(input) {
    return scheduler.createAdminAppointment(input);
  }

  async function repeatAppointment(id, recurrenceIntervalDays, now = new Date()) {
    const appointmentId = validateAppointmentId(id);
    const intervalDays = Number(recurrenceIntervalDays);
    if (intervalDays !== 7 && intervalDays !== 15) {
      throw createError('Elegí una repetición semanal o cada 15 días.', 400);
    }

    const appointment = await dao.findAppointmentById(appointmentId);
    if (!appointment) {
      throw createError('No encontramos ese turno.', 404);
    }
    if (!['pending', 'confirmed'].includes(appointment.status)) {
      throw createError('Ese turno ya no se puede repetir.', 409);
    }
    if (appointment.seriesId) {
      throw createError('Ese turno ya pertenece a una serie.', 409);
    }

    const currentStartsAt = fromMysqlUtcDateTime(appointment.startsAt);
    if (currentStartsAt.getTime() <= now.getTime()) {
      throw createError('No se puede repetir un turno que ya pasó.', 400);
    }

    const currentDate = getBusinessDate(currentStartsAt);
    const currentTime = getBusinessTime(currentStartsAt);
    const futureAppointments = [];

    for (let index = 1; index < 8; index += 1) {
      const scheduledDate = getDateAfter(currentDate, intervalDays * index);
      const date = intervalDays === 15
        ? moveWeekendToNextWeekday(scheduledDate)
        : scheduledDate;
      const availableTimes = await scheduler.getAvailableTimes(date, now);
      if (!availableTimes.includes(currentTime)) {
        throw createError(
          `El horario ${currentTime} del ${date} no está disponible. No se creó la serie.`,
          409
        );
      }

      const startsAt = localDateTimeToUtc(date, currentTime);
      const endsAt = new Date(startsAt.getTime() + Number(appointment.durationMinutes) * 60_000);
      futureAppointments.push({
        date,
        time: currentTime,
        startsAt: toMysqlUtcDateTime(startsAt),
        endsAt: toMysqlUtcDateTime(endsAt)
      });
    }

    const createdAppointments = await dao.createSeriesFromExistingAppointment(
      appointmentId,
      appointment.startsAt,
      currentDate,
      intervalDays,
      futureAppointments
    );
    const seriesAppointments = [
      {
        id: appointment.id,
        name: appointment.customerName,
        email: appointment.customerEmail,
        date: currentDate,
        time: currentTime,
        modality: appointment.modality
      },
      ...createdAppointments
    ];

    let emailSent = false;
    if (appointment.customerEmail) {
      try {
        await adminMailer.sendBookingConfirmation(seriesAppointments);
        emailSent = true;
      } catch (error) {
        console.error('La serie se creó, pero falló el correo de confirmación:', error.message);
      }
    }

    return {
      appointments: seriesAppointments,
      repeatEveryDays: intervalDays,
      emailSent,
      emailSkipped: !appointment.customerEmail
    };
  }

  async function getBusinessSchedule() {
    const rows = await dao.findWeeklyBusinessHours();
    const schedule = Array.from({ length: 7 }, (_, index) => ({
      weekday: index + 1,
      intervals: []
    }));

    for (const row of rows) {
      schedule[row.weekday - 1].intervals.push({
        opensAt: String(row.opensAt).slice(0, 5),
        closesAt: String(row.closesAt).slice(0, 5)
      });
    }

    return schedule;
  }

  async function updateBusinessSchedule(input) {
    const schedule = validateBusinessSchedule(input);
    await dao.replaceWeeklyBusinessHours(schedule);
    return schedule;
  }

  async function sendChangeNotification(sendMail, appointment, message) {
    try {
      await sendMail(appointment);
      return true;
    } catch (error) {
      console.error(`${message}:`, error.message);
      return false;
    }
  }

  async function cancelAppointment(id) {
    const appointmentId = validateAppointmentId(id);
    const appointment = await dao.findAppointmentById(appointmentId);
    if (!appointment) {
      throw createError('No encontramos ese turno.', 404);
    }
    if (!['pending', 'confirmed'].includes(appointment.status)) {
      throw createError('Ese turno ya no se puede cancelar.', 409);
    }

    const oldAppointment = appointmentForEmail(appointment);
    await dao.cancelAppointment(
      appointmentId,
      appointment.startsAt,
      oldAppointment.date
    );
    const emailSent = await sendChangeNotification(
      adminMailer.sendAppointmentCancelled,
      oldAppointment,
      'El turno se canceló, pero falló el correo al cliente'
    );

    return {
      appointment: { ...mapAgendaAppointment(appointment), status: 'cancelled' },
      emailSent
    };
  }

  async function rescheduleAppointment(id, date, time) {
    const appointmentId = validateAppointmentId(id);
    const appointment = await dao.findAppointmentById(appointmentId);
    if (!appointment) {
      throw createError('No encontramos ese turno.', 404);
    }
    if (!['pending', 'confirmed'].includes(appointment.status)) {
      throw createError('Ese turno ya no se puede reprogramar.', 409);
    }

    const availableTimes = await scheduler.getAvailableTimes(date);
    if (!availableTimes.includes(time)) {
      throw createError('Ese horario no está disponible. Elegí otro.', 409);
    }

    const startsAt = localDateTimeToUtc(date, time);
    const endsAt = new Date(startsAt.getTime() + Number(appointment.durationMinutes) * 60_000);
    const previousAppointment = appointmentForEmail(appointment);

    await dao.rescheduleAppointment(
      appointmentId,
      appointment.startsAt,
      previousAppointment.date,
      date,
      toMysqlUtcDateTime(startsAt),
      toMysqlUtcDateTime(endsAt)
    );

    const updatedAppointment = {
      ...appointment,
      startsAt: toMysqlUtcDateTime(startsAt),
      endsAt: toMysqlUtcDateTime(endsAt)
    };
    const emailSent = await sendChangeNotification(
      adminMailer.sendAppointmentRescheduled,
      {
        ...appointmentForEmail(updatedAppointment),
        previousDate: previousAppointment.date,
        previousTime: previousAppointment.time
      },
      'El turno se reprogramó, pero falló el correo al cliente'
    );

    return {
      appointment: mapAgendaAppointment(updatedAppointment),
      emailSent
    };
  }

  return {
    cancelAppointment,
    createAppointment,
    getAgenda,
    getAgendaMonth,
    getBusinessSchedule,
    getSession,
    login,
    logout,
    rescheduleAppointment,
    repeatAppointment,
    updateBusinessSchedule
  };
}

module.exports = {
  ...createAdminService(),
  createAdminService,
  validateBusinessSchedule
};
