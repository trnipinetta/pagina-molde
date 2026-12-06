const { getPool } = require('../config/database');

async function findActiveService() {
  const [rows] = await getPool().query(
    `SELECT id, duration_minutes AS durationMinutes
     FROM services
     WHERE active = 1
     ORDER BY id
     LIMIT 1`
  );
  return rows[0] || null;
}

async function findBusinessHours(weekday) {
  const [rows] = await getPool().execute(
    `SELECT opens_at AS opensAt, closes_at AS closesAt
     FROM business_hours
     WHERE weekday = ?
     ORDER BY opens_at`,
    [weekday]
  );
  return rows;
}

async function findClosuresBetween(startsAt, endsAt) {
  const [rows] = await getPool().execute(
    `SELECT starts_at AS startsAt, ends_at AS endsAt
     FROM business_closures
     WHERE starts_at < ? AND ends_at > ?`,
    [endsAt, startsAt]
  );
  return rows;
}

async function findActiveAppointmentsBetween(startsAt, endsAt, excludeAppointmentId = null) {
  const excludeClause = excludeAppointmentId === null ? '' : 'AND id <> ?';
  const parameters = excludeAppointmentId === null
    ? [endsAt, startsAt]
    : [endsAt, startsAt, excludeAppointmentId];
  const [rows] = await getPool().execute(
    `SELECT starts_at AS startsAt, ends_at AS endsAt
     FROM appointments
     WHERE status IN ('pending', 'confirmed')
       AND starts_at < ? AND ends_at > ? ${excludeClause}`,
    parameters
  );
  return rows;
}

async function createMany(appointments, recurrenceIntervalDays = null) {
  if (!Array.isArray(appointments) || appointments.length === 0) {
    throw new Error('Se necesita al menos un turno para reservar.');
  }

  const connection = await getPool().getConnection();
  const lockNames = [...new Set(appointments.map(({ date }) => `appointment:${date}`))].sort();
  const acquiredLocks = [];
  let transactionStarted = false;

  try {
    for (const lockName of lockNames) {
      const [lockRows] = await connection.execute(
        'SELECT GET_LOCK(?, 10) AS acquired',
        [lockName]
      );

      if (lockRows[0].acquired !== 1) {
        const error = new Error('No pudimos asegurar esos horarios. Intentá nuevamente.');
        error.status = 503;
        throw error;
      }

      acquiredLocks.push(lockName);
    }

    await connection.beginTransaction();
    transactionStarted = true;

    const [services] = await connection.execute(
      'SELECT id FROM services WHERE id = ? AND active = 1 FOR UPDATE',
      [appointments[0].serviceId]
    );

    if (services.length === 0) {
      const error = new Error('El servicio seleccionado ya no está disponible.');
      error.status = 409;
      throw error;
    }

    for (const appointment of appointments) {
      const [conflicts] = await connection.execute(
        `SELECT id
         FROM appointments
         WHERE status IN ('pending', 'confirmed')
           AND starts_at < ? AND ends_at > ?
         LIMIT 1
         FOR UPDATE`,
        [appointment.endsAt, appointment.startsAt]
      );

      if (conflicts.length > 0) {
        const error = new Error(
          `El turno del ${appointment.date} a las ${appointment.time} ya no está disponible.`
        );
        error.status = 409;
        throw error;
      }
    }

    const [customerResult] = await connection.execute(
      'INSERT INTO customers (name, phone, email) VALUES (?, ?, ?)',
      [appointments[0].name, appointments[0].phone, appointments[0].email || null]
    );

    let seriesId = null;
    if (recurrenceIntervalDays !== null) {
      const [seriesResult] = await connection.execute(
        'INSERT INTO appointment_series (recurrence_interval_days) VALUES (?)',
        [recurrenceIntervalDays]
      );
      seriesId = seriesResult.insertId;
    }

    const createdAppointments = [];
    for (const appointment of appointments) {
      const [appointmentResult] = await connection.execute(
        `INSERT INTO appointments
          (customer_id, service_id, series_id, modality, starts_at, ends_at, status)
         VALUES (?, ?, ?, ?, ?, ?, 'confirmed')`,
        [
          customerResult.insertId,
          appointment.serviceId,
          seriesId,
          appointment.modality || 'in_person',
          appointment.startsAt,
          appointment.endsAt
        ]
      );
      createdAppointments.push({
        id: appointmentResult.insertId,
        name: appointment.name,
        email: appointment.email,
        date: appointment.date,
        time: appointment.time,
        modality: appointment.modality || 'in_person'
      });
    }

    await connection.commit();
    transactionStarted = false;

    return createdAppointments;
  } catch (error) {
    if (transactionStarted) {
      await connection.rollback();
    }

    if (error.code === 'ER_DUP_ENTRY') {
      const conflict = new Error('Uno de los horarios de la serie se acaba de reservar. Elegí otro horario.');
      conflict.status = 409;
      throw conflict;
    }

    throw error;
  } finally {
    try {
      for (const lockName of acquiredLocks.reverse()) {
        await connection.execute('SELECT RELEASE_LOCK(?)', [lockName]);
      }
    } finally {
      connection.release();
    }
  }
}

async function create(appointment) {
  return (await createMany([appointment]))[0];
}

module.exports = {
  create,
  createMany,
  findActiveAppointmentsBetween,
  findActiveService,
  findBusinessHours,
  findClosuresBetween
};
