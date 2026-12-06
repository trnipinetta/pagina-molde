const { getPool } = require('../config/database');

async function deleteExpiredSessions() {
  await getPool().execute('DELETE FROM admin_sessions WHERE expires_at <= UTC_TIMESTAMP(3)');
}

async function createSession(tokenHash, expiresAt) {
  await getPool().execute(
    'INSERT INTO admin_sessions (token_hash, expires_at) VALUES (?, ?)',
    [tokenHash, expiresAt]
  );
}

async function findValidSession(tokenHash) {
  const [rows] = await getPool().execute(
    `SELECT token_hash AS tokenHash
     FROM admin_sessions
     WHERE token_hash = ? AND expires_at > UTC_TIMESTAMP(3)
     LIMIT 1`,
    [tokenHash]
  );
  return rows[0] || null;
}

async function deleteSession(tokenHash) {
  await getPool().execute('DELETE FROM admin_sessions WHERE token_hash = ?', [tokenHash]);
}

async function findAppointmentsBetween(startsAt, endsAt) {
  const [rows] = await getPool().execute(
    `SELECT
       a.id,
       a.series_id AS seriesId,
       a.modality,
       srs.recurrence_interval_days AS repeatEveryDays,
       a.status,
       a.starts_at AS startsAt,
       a.ends_at AS endsAt,
       c.name AS customerName,
       c.phone AS customerPhone,
       c.email AS customerEmail,
       s.name AS serviceName
     FROM appointments a
     INNER JOIN customers c ON c.id = a.customer_id
     INNER JOIN services s ON s.id = a.service_id
     LEFT JOIN appointment_series srs ON srs.id = a.series_id
     WHERE a.status <> 'cancelled'
       AND a.starts_at < ? AND a.ends_at > ?
     ORDER BY a.starts_at`,
    [endsAt, startsAt]
  );
  return rows;
}

async function findAppointmentById(id) {
  const [rows] = await getPool().execute(
    `SELECT
       a.id,
       a.series_id AS seriesId,
       a.modality,
       a.status,
       a.starts_at AS startsAt,
       a.ends_at AS endsAt,
       a.service_id AS serviceId,
       c.name AS customerName,
       c.phone AS customerPhone,
       c.email AS customerEmail,
       s.name AS serviceName,
       s.duration_minutes AS durationMinutes
     FROM appointments a
     INNER JOIN customers c ON c.id = a.customer_id
     INNER JOIN services s ON s.id = a.service_id
     WHERE a.id = ?
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

async function findWeeklyBusinessHours() {
  const [rows] = await getPool().query(
    `SELECT weekday, opens_at AS opensAt, closes_at AS closesAt
     FROM business_hours
     ORDER BY weekday, opens_at`
  );
  return rows;
}

async function replaceWeeklyBusinessHours(schedule) {
  const connection = await getPool().getConnection();
  let transactionStarted = false;

  try {
    await connection.beginTransaction();
    transactionStarted = true;
    await connection.query('DELETE FROM business_hours');

    for (const day of schedule) {
      for (const interval of day.intervals) {
        await connection.execute(
          'INSERT INTO business_hours (weekday, opens_at, closes_at) VALUES (?, ?, ?)',
          [day.weekday, interval.opensAt, interval.closesAt]
        );
      }
    }

    await connection.commit();
    transactionStarted = false;
  } catch (error) {
    if (transactionStarted) {
      await connection.rollback();
    }
    throw error;
  } finally {
    connection.release();
  }
}

function createAppointmentError(message, status) {
  const error = new Error(message);
  error.status = status;
  return error;
}

async function acquireLocks(connection, dates) {
  const lockNames = [...new Set(dates.map((date) => `appointment:${date}`))].sort();
  const acquiredLocks = [];

  for (const lockName of lockNames) {
    const [lockRows] = await connection.execute('SELECT GET_LOCK(?, 10) AS acquired', [lockName]);
    if (lockRows[0].acquired !== 1) {
      const error = createAppointmentError('No pudimos asegurar ese horario. Intentá nuevamente.', 503);
      error.acquiredLocks = acquiredLocks;
      throw error;
    }
    acquiredLocks.push(lockName);
  }

  return acquiredLocks;
}

async function releaseLocks(connection, lockNames) {
  for (const lockName of lockNames.reverse()) {
    await connection.execute('SELECT RELEASE_LOCK(?)', [lockName]);
  }
}

async function cancelAppointment(id, expectedStartsAt, businessDate) {
  const connection = await getPool().getConnection();
  let acquiredLocks = [];
  let transactionStarted = false;

  try {
    acquiredLocks = await acquireLocks(connection, [businessDate]);
    await connection.beginTransaction();
    transactionStarted = true;

    const [rows] = await connection.execute(
      'SELECT starts_at AS startsAt, status FROM appointments WHERE id = ? FOR UPDATE',
      [id]
    );
    const current = rows[0];

    if (!current) {
      throw createAppointmentError('No encontramos ese turno.', 404);
    }
    if (current.startsAt !== expectedStartsAt) {
      throw createAppointmentError('El turno cambió mientras lo editabas. Actualizá la agenda e intentá otra vez.', 409);
    }
    if (!['pending', 'confirmed'].includes(current.status)) {
      throw createAppointmentError('Ese turno ya no se puede cancelar.', 409);
    }

    await connection.execute(
      "UPDATE appointments SET status = 'cancelled' WHERE id = ?",
      [id]
    );
    await connection.commit();
    transactionStarted = false;
  } catch (error) {
    if (transactionStarted) {
      await connection.rollback();
    }
    if (error.acquiredLocks) {
      acquiredLocks = error.acquiredLocks;
    }
    throw error;
  } finally {
    try {
      await releaseLocks(connection, acquiredLocks);
    } finally {
      connection.release();
    }
  }
}

async function rescheduleAppointment(
  id,
  expectedStartsAt,
  currentBusinessDate,
  targetBusinessDate,
  startsAt,
  endsAt
) {
  const connection = await getPool().getConnection();
  let acquiredLocks = [];
  let transactionStarted = false;

  try {
    acquiredLocks = await acquireLocks(connection, [currentBusinessDate, targetBusinessDate]);
    await connection.beginTransaction();
    transactionStarted = true;

    const [rows] = await connection.execute(
      'SELECT starts_at AS startsAt, status FROM appointments WHERE id = ? FOR UPDATE',
      [id]
    );
    const current = rows[0];

    if (!current) {
      throw createAppointmentError('No encontramos ese turno.', 404);
    }
    if (current.startsAt !== expectedStartsAt) {
      throw createAppointmentError('El turno cambió mientras lo editabas. Actualizá la agenda e intentá otra vez.', 409);
    }
    if (!['pending', 'confirmed'].includes(current.status)) {
      throw createAppointmentError('Ese turno ya no se puede reprogramar.', 409);
    }

    const [conflicts] = await connection.execute(
      `SELECT id
       FROM appointments
       WHERE id <> ?
         AND status IN ('pending', 'confirmed')
         AND starts_at < ? AND ends_at > ?
       LIMIT 1
       FOR UPDATE`,
      [id, endsAt, startsAt]
    );
    if (conflicts.length > 0) {
      throw createAppointmentError('Ese horario se acaba de ocupar. Elegí otro.', 409);
    }

    await connection.execute(
      'UPDATE appointments SET starts_at = ?, ends_at = ? WHERE id = ?',
      [startsAt, endsAt, id]
    );
    await connection.commit();
    transactionStarted = false;
  } catch (error) {
    if (transactionStarted) {
      await connection.rollback();
    }
    if (error.acquiredLocks) {
      acquiredLocks = error.acquiredLocks;
    }
    throw error;
  } finally {
    try {
      await releaseLocks(connection, acquiredLocks);
    } finally {
      connection.release();
    }
  }
}

async function createSeriesFromExistingAppointment(
  id,
  expectedStartsAt,
  currentBusinessDate,
  recurrenceIntervalDays,
  futureAppointments
) {
  const connection = await getPool().getConnection();
  let acquiredLocks = [];
  let transactionStarted = false;

  try {
    acquiredLocks = await acquireLocks(connection, [
      currentBusinessDate,
      ...futureAppointments.map(({ date }) => date)
    ]);
    await connection.beginTransaction();
    transactionStarted = true;

    const [rows] = await connection.execute(
      `SELECT
         a.starts_at AS startsAt,
         a.series_id AS seriesId,
         a.service_id AS serviceId,
         a.modality,
         a.status,
         c.id AS customerId,
         c.name AS customerName,
         c.phone AS customerPhone,
         c.email AS customerEmail
       FROM appointments a
       INNER JOIN customers c ON c.id = a.customer_id
       WHERE a.id = ?
       FOR UPDATE`,
      [id]
    );
    const current = rows[0];

    if (!current) {
      throw createAppointmentError('No encontramos ese turno.', 404);
    }
    if (current.startsAt !== expectedStartsAt) {
      throw createAppointmentError('El turno cambió mientras lo editabas. Actualizá la agenda e intentá otra vez.', 409);
    }
    if (!['pending', 'confirmed'].includes(current.status)) {
      throw createAppointmentError('Ese turno ya no se puede repetir.', 409);
    }
    if (current.seriesId !== null) {
      throw createAppointmentError('Ese turno ya pertenece a una serie.', 409);
    }

    const [services] = await connection.execute(
      'SELECT id FROM services WHERE id = ? AND active = 1 FOR UPDATE',
      [current.serviceId]
    );
    if (services.length === 0) {
      throw createAppointmentError('El servicio del turno ya no está disponible.', 409);
    }

    for (const appointment of futureAppointments) {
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
        throw createAppointmentError(
          `El turno del ${appointment.date} a las ${appointment.time} ya no está disponible. No se creó la serie.`,
          409
        );
      }
    }

    const [seriesResult] = await connection.execute(
      'INSERT INTO appointment_series (recurrence_interval_days) VALUES (?)',
      [recurrenceIntervalDays]
    );
    await connection.execute(
      'UPDATE appointments SET series_id = ? WHERE id = ? AND series_id IS NULL',
      [seriesResult.insertId, id]
    );

    const createdAppointments = [];
    for (const appointment of futureAppointments) {
      const [appointmentResult] = await connection.execute(
        `INSERT INTO appointments
          (customer_id, service_id, series_id, modality, starts_at, ends_at, status)
         VALUES (?, ?, ?, ?, ?, ?, 'confirmed')`,
        [
          current.customerId,
          current.serviceId,
          seriesResult.insertId,
          current.modality,
          appointment.startsAt,
          appointment.endsAt
        ]
      );
      createdAppointments.push({
        id: appointmentResult.insertId,
        name: current.customerName,
        email: current.customerEmail,
        date: appointment.date,
        time: appointment.time,
        modality: current.modality
      });
    }

    await connection.commit();
    transactionStarted = false;
    return createdAppointments;
  } catch (error) {
    if (transactionStarted) {
      await connection.rollback();
    }
    if (error.acquiredLocks) {
      acquiredLocks = error.acquiredLocks;
    }
    if (error.code === 'ER_DUP_ENTRY') {
      throw createAppointmentError('Uno de los horarios de la serie ya no está disponible.', 409);
    }
    throw error;
  } finally {
    try {
      await releaseLocks(connection, acquiredLocks);
    } finally {
      connection.release();
    }
  }
}

module.exports = {
  cancelAppointment,
  createSeriesFromExistingAppointment,
  createSession,
  deleteExpiredSessions,
  deleteSession,
  findAppointmentById,
  findAppointmentsBetween,
  findWeeklyBusinessHours,
  findValidSession,
  replaceWeeklyBusinessHours,
  rescheduleAppointment
};
