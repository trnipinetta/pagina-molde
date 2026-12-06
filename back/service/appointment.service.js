const appointmentDao = require('../dao/appointment.dao');
const mailer = require('./mailer.service');
const {
  fromMysqlUtcDateTime,
  getBusinessDayUtcRange,
  getDateAfter,
  getBusinessToday,
  localDateTimeToUtc,
  moveWeekendToNextWeekday,
  toMysqlUtcDateTime
} = require('../utils/business-time');

function createError(message, status) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function validateDate(date, now) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw createError('Elegí una fecha válida.', 400);
  }

  const parsedDate = new Date(`${date}T00:00:00.000Z`);
  if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) {
    throw createError('Elegí una fecha válida.', 400);
  }

  if (date < getBusinessToday(now)) {
    throw createError('No se pueden reservar fechas pasadas.', 400);
  }

  return parsedDate;
}

function getWeekday(date) {
  return ((date.getUTCDay() + 6) % 7) + 1;
}

function minutesFromTime(time) {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

function formatTime(minutes) {
  const hours = Math.floor(minutes / 60).toString().padStart(2, '0');
  const remainder = (minutes % 60).toString().padStart(2, '0');
  return `${hours}:${remainder}`;
}

function getCandidateTimes(hours, durationMinutes) {
  return hours.flatMap(({ opensAt, closesAt }) => {
    const opening = minutesFromTime(opensAt);
    const closing = minutesFromTime(closesAt);
    const times = [];

    for (let start = opening; start + durationMinutes <= closing; start += durationMinutes) {
      times.push(formatTime(start));
    }

    return times;
  });
}

function overlaps(firstStart, firstEnd, secondStart, secondEnd) {
  return firstStart < secondEnd && firstEnd > secondStart;
}

function validateInput(input, { requireEmail = true } = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw createError('Completá los datos de la reserva.', 400);
  }

  const name = typeof input.name === 'string' ? input.name.trim() : '';
  const phone = typeof input.phone === 'string' ? input.phone.trim() : '';
  const email = typeof input.email === 'string' ? input.email.trim() : '';

  if (name.length < 2 || name.length > 100) {
    throw createError('El nombre debe tener entre 2 y 100 caracteres.', 400);
  }

  if (phone.length < 6 || phone.length > 30) {
    throw createError('Ingresá un teléfono válido para confirmar el turno.', 400);
  }

  if ((requireEmail && !email) || email.length > 254 || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    throw createError('Ingresá un correo electrónico válido.', 400);
  }

  return { name, phone, email };
}

function validateModality(value) {
  const modality = value === undefined || value === null ? 'in_person' : value;
  if (!['in_person', 'virtual'].includes(modality)) {
    throw createError('Elegí una modalidad presencial o virtual.', 400);
  }
  return modality;
}

function createAppointmentService(appointmentDao, appointmentMailer = mailer) {
  async function loadAvailability(date, excludeAppointmentId = null) {
    const parsedDate = new Date(`${date}T00:00:00.000Z`);
    const weekday = getWeekday(parsedDate);
    const [service, hours] = await Promise.all([
      appointmentDao.findActiveService(),
      appointmentDao.findBusinessHours(weekday)
    ]);

    if (!service) {
      throw createError('No hay servicios activos configurados en la base de datos.', 503);
    }

    if (hours.length === 0) {
      return { candidateTimes: [], availableTimes: [], service };
    }

    const { startsAt: dayStart, endsAt: dayEnd } = getBusinessDayUtcRange(date);
    const [closures, appointments] = await Promise.all([
      appointmentDao.findClosuresBetween(dayStart, dayEnd),
      appointmentDao.findActiveAppointmentsBetween(dayStart, dayEnd, excludeAppointmentId)
    ]);
    const candidateTimes = getCandidateTimes(hours, service.durationMinutes);
    const availableTimes = candidateTimes.filter((time) => {
      const start = localDateTimeToUtc(date, time);
      const end = new Date(start.getTime() + service.durationMinutes * 60_000);
      const hasAppointment = appointments.some((appointment) => overlaps(
        start,
        end,
        fromMysqlUtcDateTime(appointment.startsAt),
        fromMysqlUtcDateTime(appointment.endsAt)
      ));
      const isClosed = closures.some((closure) => overlaps(
        start,
        end,
        fromMysqlUtcDateTime(closure.startsAt),
        fromMysqlUtcDateTime(closure.endsAt)
      ));

      return !hasAppointment && !isClosed;
    });

    return { candidateTimes, availableTimes, service };
  }

  async function getAvailableTimes(date, now = new Date()) {
    validateDate(date, now);
    return (await loadAvailability(date)).availableTimes.filter(
      (time) => localDateTimeToUtc(date, time).getTime() > now.getTime()
    );
  }

  async function getScheduleTimes(date) {
    getBusinessDayUtcRange(date);
    return (await loadAvailability(date)).candidateTimes;
  }

  async function createAppointmentRecords(input, now, { requireEmail, allowRecurrence }) {
    const { name, phone, email } = validateInput(input, { requireEmail });
    const { date, time } = input;
    const modality = validateModality(input.modality);
    validateDate(date, now);

    if (typeof time !== 'string' || !/^\d{2}:\d{2}$/.test(time)) {
      throw createError('Elegí un horario válido.', 400);
    }

    const rawInterval = input.repeatEveryDays;
    if (
      !allowRecurrence
      && rawInterval !== undefined
      && rawInterval !== null
      && rawInterval !== ''
    ) {
      throw createError('La repetición de turnos solo puede configurarla el administrador.', 400);
    }

    const repeatEveryDays = rawInterval === undefined || rawInterval === null || rawInterval === ''
      ? null
      : Number(rawInterval);

    if (repeatEveryDays !== null && repeatEveryDays !== 7 && repeatEveryDays !== 15) {
      throw createError('Elegí una repetición semanal o cada 15 días.', 400);
    }

    const occurrenceCount = repeatEveryDays === null ? 1 : 8;
    const occurrences = [];
    let service;

    for (let index = 0; index < occurrenceCount; index += 1) {
      const scheduledDate = index === 0
        ? date
        : getDateAfter(date, repeatEveryDays * index);
      const occurrenceDate = repeatEveryDays === 15
        ? moveWeekendToNextWeekday(scheduledDate)
        : scheduledDate;
      if (index > 0) {
        validateDate(occurrenceDate, now);
      }
      const startsAt = localDateTimeToUtc(occurrenceDate, time);
      if (startsAt.getTime() <= now.getTime()) {
        throw createError('No se puede reservar una fecha u hora pasada.', 400);
      }

      const availability = await loadAvailability(occurrenceDate);
      service = availability.service;

      if (!availability.candidateTimes.includes(time)) {
        throw createError(
          repeatEveryDays === null
            ? 'Ese horario no está dentro del horario de atención.'
            : `El horario ${time} no está disponible el ${occurrenceDate}.`,
          repeatEveryDays === null ? 400 : 409
        );
      }

      if (!availability.availableTimes.includes(time)) {
        throw createError(
          `El turno del ${occurrenceDate} a las ${time} no está disponible. No se reservó la serie.`,
          409
        );
      }

      const endsAt = new Date(startsAt.getTime() + service.durationMinutes * 60_000);
      occurrences.push({
        name,
        phone,
        email,
        modality,
        date: occurrenceDate,
        time,
        serviceId: service.id,
        startsAt: toMysqlUtcDateTime(startsAt),
        endsAt: toMysqlUtcDateTime(endsAt)
      });
    }

    const appointments = await appointmentDao.createMany(occurrences, repeatEveryDays);
    return { appointments, repeatEveryDays };
  }

  async function createAppointment(input, now = new Date()) {
    const { appointments } = await createAppointmentRecords(input, now, {
      requireEmail: true,
      allowRecurrence: false
    });
    try {
      await appointmentMailer.sendBookingConfirmation(appointments);
      return { ...appointments[0], appointments, emailSent: true };
    } catch (error) {
      console.error('Los turnos se guardaron, pero falló el correo de confirmación:', error.message);
      return { ...appointments[0], appointments, emailSent: false };
    }
  }

  async function createAdminAppointment(input, now = new Date()) {
    const { appointments, repeatEveryDays } = await createAppointmentRecords(input, now, {
      requireEmail: false,
      allowRecurrence: true
    });
    const appointment = appointments[0];

    let emailSent = false;
    if (appointment.email) {
      try {
        await appointmentMailer.sendBookingConfirmation(appointments);
        emailSent = true;
      } catch (error) {
        console.error('El turno se guardó, pero falló el correo de confirmación:', error.message);
      }
    }

    return {
      appointment,
      appointments,
      repeatEveryDays,
      emailSent,
      emailSkipped: !appointment.email
    };
  }

  return {
    createAdminAppointment,
    createAppointment,
    getAvailableTimes,
    getScheduleTimes
  };
}

module.exports = createAppointmentService(appointmentDao);
module.exports.createAppointmentService = createAppointmentService;
