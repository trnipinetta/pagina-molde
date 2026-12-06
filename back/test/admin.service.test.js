const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createAdminService, validateBusinessSchedule } = require('../service/admin.service');
const { localDateTimeToUtc, toMysqlUtcDateTime } = require('../utils/business-time');

function createAdminTestService(options = {}) {
  const appointment = {
    id: '42',
    seriesId: null,
    status: 'confirmed',
    modality: 'in_person',
    startsAt: toMysqlUtcDateTime(localDateTimeToUtc('2099-01-05', '09:00')),
    endsAt: toMysqlUtcDateTime(localDateTimeToUtc('2099-01-05', '10:00')),
    serviceId: '2',
    serviceName: 'Consulta',
    durationMinutes: 60,
    customerName: 'Cliente',
    customerPhone: '123456789',
    customerEmail: 'cliente@example.com'
  };
  const agendaAppointments = options.agendaAppointments === 'cancelled'
    ? [{ ...appointment, status: 'cancelled' }]
    : options.agendaAppointments || [];
  const notifications = [];
  const dao = {
    async findAppointmentById(id) {
      return id === appointment.id ? { ...appointment } : null;
    },
    async cancelAppointment(id, startsAt, date) {
      assert.equal(id, appointment.id);
      assert.equal(startsAt, appointment.startsAt);
      assert.equal(date, '2099-01-05');
      appointment.status = 'cancelled';
    },
    async rescheduleAppointment(id, currentStartsAt, currentDate, targetDate, startsAt, endsAt) {
      assert.equal(id, appointment.id);
      assert.equal(currentStartsAt, appointment.startsAt);
      assert.equal(currentDate, '2099-01-05');
      assert.equal(targetDate, '2099-01-06');
      appointment.startsAt = startsAt;
      appointment.endsAt = endsAt;
    },
    async createSeriesFromExistingAppointment(
      id,
      expectedStartsAt,
      currentDate,
      recurrenceIntervalDays,
      futureAppointments
    ) {
      assert.equal(id, appointment.id);
      assert.equal(expectedStartsAt, appointment.startsAt);
      assert.equal(currentDate, '2099-01-05');
      assert.ok([7, 15].includes(recurrenceIntervalDays));
      assert.equal(futureAppointments.length, 7);
      appointment.seriesId = '99';
      return futureAppointments.map((futureAppointment, index) => ({
        id: String(43 + index),
        name: appointment.customerName,
        email: appointment.customerEmail,
        date: futureAppointment.date,
        time: futureAppointment.time,
        modality: appointment.modality
      }));
    },
    async findAppointmentsBetween() {
      return agendaAppointments;
    }
  };
  const scheduler = {
    async getAvailableTimes(date) {
      return options.availableTimes
        ? options.availableTimes(date)
        : date === '2099-01-06' ? ['10:00'] : [];
    },
    async getScheduleTimes() {
      return ['09:00', '10:00'];
    }
  };
  const mailer = {
    async sendAppointmentCancelled(payload) {
      notifications.push({ type: 'cancelled', payload });
      if (options.mailError) {
        throw new Error('SMTP unavailable');
      }
    },
    async sendAppointmentRescheduled(payload) {
      notifications.push({ type: 'rescheduled', payload });
      if (options.mailError) {
        throw new Error('SMTP unavailable');
      }
    },
    async sendBookingConfirmation(payload) {
      notifications.push({ type: 'booking', payload });
      if (options.mailError) {
        throw new Error('SMTP unavailable');
      }
    }
  };

  return {
    appointment,
    notifications,
    service: createAdminService(dao, scheduler, mailer)
  };
}

function makeBusinessSchedule() {
  return Array.from({ length: 7 }, (_, index) => ({
    weekday: index + 1,
    intervals: index === 5
      ? [
        { opensAt: '10:00', closesAt: '13:00' },
        { opensAt: '14:00', closesAt: '17:00' }
      ]
      : []
  }));
}

test('cancelling an appointment keeps the cancellation and reports the email result', async () => {
  const { appointment, notifications, service } = createAdminTestService();
  const result = await service.cancelAppointment('42');

  assert.equal(appointment.status, 'cancelled');
  assert.equal(result.appointment.status, 'cancelled');
  assert.equal(result.emailSent, true);
  assert.equal(notifications[0].type, 'cancelled');
  assert.equal(notifications[0].payload.date, '2099-01-05');
});

test('the daily agenda includes available business-hour slots', async () => {
  const { service } = createAdminTestService();
  const agenda = await service.getAgenda('2099-01-05');

  assert.equal(agenda.date, '2099-01-05');
  assert.deepEqual(agenda.times, ['09:00', '10:00']);
  assert.deepEqual(agenda.appointments, []);
});

test('cancelled appointments are hidden from the admin calendar', async () => {
  const { service } = createAdminTestService({ agendaAppointments: 'cancelled' });
  const agenda = await service.getAgenda('2099-01-05');

  assert.deepEqual(agenda.appointments, []);
});

test('rescheduling updates one appointment and sends its previous and new times', async () => {
  const { appointment, notifications, service } = createAdminTestService();
  const result = await service.rescheduleAppointment('42', '2099-01-06', '10:00');

  assert.equal(result.emailSent, true);
  assert.equal(result.appointment.date, '2099-01-06');
  assert.equal(result.appointment.time, '10:00');
  assert.equal(notifications[0].payload.previousDate, '2099-01-05');
  assert.equal(notifications[0].payload.previousTime, '09:00');
  assert.equal(appointment.startsAt, toMysqlUtcDateTime(localDateTimeToUtc('2099-01-06', '10:00')));
});

test('repeating an appointment keeps it first and creates seven more dates', async () => {
  const { appointment, notifications, service } = createAdminTestService({
    availableTimes: () => ['09:00']
  });
  const result = await service.repeatAppointment('42', '7');

  assert.equal(appointment.seriesId, '99');
  assert.equal(result.repeatEveryDays, 7);
  assert.equal(result.appointments.length, 8);
  assert.deepEqual(
    result.appointments.map((item) => item.date),
    Array.from({ length: 8 }, (_, index) => {
      const date = new Date('2099-01-05T00:00:00.000Z');
      date.setUTCDate(date.getUTCDate() + index * 7);
      return date.toISOString().slice(0, 10);
    })
  );
  assert.equal(notifications[0].type, 'booking');
  assert.equal(notifications[0].payload.length, 8);
});

test('repeating an appointment is rejected if any future slot is unavailable', async () => {
  const { appointment, notifications, service } = createAdminTestService({
    availableTimes: () => []
  });

  await assert.rejects(
    service.repeatAppointment('42', 15),
    (error) => error.status === 409 && error.message.includes('No se creó la serie')
  );
  assert.equal(appointment.seriesId, null);
  assert.equal(notifications.length, 0);
});

test('a failed customer notification does not undo an appointment change', async () => {
  const { appointment, service } = createAdminTestService({ mailError: true });
  const originalConsoleError = console.error;
  console.error = () => {};

  try {
    const result = await service.rescheduleAppointment('42', '2099-01-06', '10:00');
    assert.equal(result.emailSent, false);
    assert.equal(result.appointment.date, '2099-01-06');
    assert.equal(appointment.startsAt, toMysqlUtcDateTime(localDateTimeToUtc('2099-01-06', '10:00')));
  } finally {
    console.error = originalConsoleError;
  }
});

test('updating the business schedule persists open intervals and closed days', async () => {
  const schedule = makeBusinessSchedule();
  let persistedSchedule;
  const service = createAdminService({
    async replaceWeeklyBusinessHours(value) {
      persistedSchedule = value;
    }
  }, {}, {});

  const result = await service.updateBusinessSchedule(schedule);

  assert.deepEqual(result, schedule);
  assert.deepEqual(persistedSchedule, schedule);
});

test('the business schedule rejects overlapping intervals', () => {
  const schedule = makeBusinessSchedule();
  schedule[0].intervals = [
    { opensAt: '09:00', closesAt: '12:00' },
    { opensAt: '11:00', closesAt: '13:00' }
  ];

  assert.throws(() => validateBusinessSchedule(schedule), { status: 400 });
});

test('the business schedule rejects a closing time before opening', () => {
  const schedule = makeBusinessSchedule();
  schedule[0].intervals = [{ opensAt: '15:00', closesAt: '14:00' }];

  assert.throws(() => validateBusinessSchedule(schedule), { status: 400 });
});
