const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createAppointmentService } = require('../service/appointment.service');
const { localDateTimeToUtc } = require('../utils/business-time');

const businessHours = [
  { opensAt: '09:00:00', closesAt: '12:00:00' },
  { opensAt: '14:00:00', closesAt: '17:00:00' }
];

function createTestService(options = {}) {
  const appointments = options.bookedAppointments || [];
  const createdAppointments = [];
  const closures = options.closures || [];
  let createdCount = appointments.length;
  let confirmationCount = 0;
  const dao = {
    async findActiveService() {
      return options.service === undefined
        ? { id: '1', durationMinutes: 60 }
        : options.service;
    },
    async findBusinessHours(weekday) {
      return weekday > 5 ? [] : businessHours;
    },
    async findClosuresBetween() {
      return closures;
    },
    async findActiveAppointmentsBetween() {
      return appointments.filter((appointment) => (
        !appointment.status || ['pending', 'confirmed'].includes(appointment.status)
      ));
    },
    async createMany(newAppointments) {
      createdAppointments.push(...newAppointments);
      return newAppointments.map((appointment) => {
        createdCount += 1;
        appointments.push({
          startsAt: appointment.startsAt,
          endsAt: appointment.endsAt
        });
        return {
          id: String(createdCount),
          name: appointment.name,
          email: appointment.email,
          date: appointment.date,
          time: appointment.time,
          modality: appointment.modality
        };
      });
    }
  };

  return {
    appointments,
    createdAppointments,
    get confirmationCount() {
      return confirmationCount;
    },
    service: createAppointmentService(dao, {
      async sendBookingConfirmation() {
        confirmationCount += 1;
        if (options.mailError) {
          throw new Error('SMTP unavailable');
        }
      }
    })
  };
}

function getNextWeekday(startDate = '2099-01-01') {
  const date = new Date(`${startDate}T00:00:00.000Z`);
  while (date.getUTCDay() === 0 || date.getUTCDay() === 6) {
    date.setUTCDate(date.getUTCDate() + 1);
  }
  return date.toISOString().slice(0, 10);
}

test('availability follows business hours and removes booked times', async () => {
  const { appointments, service } = createTestService();
  const date = getNextWeekday();
  const firstSlot = (await service.getAvailableTimes(date))[0];

  assert.equal(firstSlot, '09:00');
  const appointment = await service.createAppointment({
    name: '  Ana Pérez  ',
    phone: '+54 11 1234 5678',
    email: 'ana@example.com',
    date,
    time: firstSlot
  });

  assert.equal(appointment.time, firstSlot);
  assert.equal(appointment.modality, 'in_person');
  const startsAt = Date.parse(`${appointments[0].startsAt.replace(' ', 'T')}Z`);
  const endsAt = Date.parse(`${appointments[0].endsAt.replace(' ', 'T')}Z`);
  assert.equal(endsAt - startsAt, 60 * 60 * 1000);
  assert.deepEqual(await service.getAvailableTimes(date), [
    '10:00', '11:00', '14:00', '15:00', '16:00'
  ]);
});

test('a cancelled appointment releases its time slot', async () => {
  const { service } = createTestService({
    bookedAppointments: [{
      startsAt: '2099-01-05 09:00:00.000',
      endsAt: '2099-01-05 10:00:00.000',
      status: 'cancelled'
    }]
  });

  assert.equal((await service.getAvailableTimes('2099-01-05')).includes('09:00'), true);
});

test('a customer can choose a virtual appointment', async () => {
  const { createdAppointments, service } = createTestService();
  const result = await service.createAppointment({
    name: 'Cliente',
    phone: '123456789',
    email: 'cliente@example.com',
    date: '2099-01-05',
    time: '09:00',
    modality: 'virtual'
  });

  assert.equal(result.modality, 'virtual');
  assert.equal(createdAppointments[0].modality, 'virtual');
});

test('an admin can add an appointment without email and records its modality', async () => {
  const context = createTestService();
  const result = await context.service.createAdminAppointment({
    name: 'Cliente de WhatsApp',
    phone: '123456789',
    date: '2099-01-05',
    time: '09:00',
    modality: 'virtual'
  });

  assert.equal(result.appointment.modality, 'virtual');
  assert.equal(result.emailSkipped, true);
  assert.equal(result.emailSent, false);
  assert.equal(context.createdAppointments[0].email, '');
  assert.equal(context.confirmationCount, 0);
});

test('an admin booking sends confirmation when an email is provided', async () => {
  const context = createTestService();
  const result = await context.service.createAdminAppointment({
    name: 'Cliente',
    phone: '123456789',
    email: 'cliente@example.com',
    date: '2099-01-05',
    time: '09:00',
    modality: 'in_person'
  });

  assert.equal(result.emailSent, true);
  assert.equal(result.emailSkipped, false);
  assert.equal(context.confirmationCount, 1);
});

test('past same-day slots are hidden and rejected for customer and admin bookings', async () => {
  const { service, createdAppointments } = createTestService();
  const date = '2099-01-05';
  const now = localDateTimeToUtc(date, '10:00');

  assert.equal((await service.getAvailableTimes(date, now)).includes('09:00'), false);
  await assert.rejects(
    service.createAppointment({
      name: 'Cliente',
      phone: '123456789',
      email: 'cliente@example.com',
      date,
      time: '09:00'
    }, now),
    (error) => error.status === 400
  );
  await assert.rejects(
    service.createAdminAppointment({
      name: 'Cliente',
      phone: '123456789',
      date,
      time: '09:00'
    }, now),
    (error) => error.status === 400
  );
  assert.equal(createdAppointments.length, 0);
});

test('appointment modality rejects unsupported values', async () => {
  const { service } = createTestService();

  await assert.rejects(
    service.createAppointment({
      name: 'Cliente',
      phone: '123456789',
      email: 'cliente@example.com',
      date: '2099-01-05',
      time: '09:00',
      modality: 'hibrida'
    }),
    (error) => error.status === 400
  );
});

test('an admin can create a weekly series with eight appointments', async () => {
  const { appointments, service } = createTestService();
  const date = getNextWeekday('2099-01-05');
  const result = await service.createAdminAppointment({
    name: 'Cliente',
    phone: '123456789',
    date,
    time: '09:00',
    repeatEveryDays: 7
  });

  assert.equal(result.appointments.length, 8);
  assert.deepEqual(
    result.appointments.map((appointment) => appointment.date),
    Array.from({ length: 8 }, (_, index) => {
      const occurrence = new Date(`${date}T00:00:00.000Z`);
      occurrence.setUTCDate(occurrence.getUTCDate() + index * 7);
      return occurrence.toISOString().slice(0, 10);
    })
  );
  assert.equal(appointments.length, 8);
});

test('an admin 15-day series moves weekend dates to the next business day', async () => {
  const { appointments, service } = createTestService();
  const result = await service.createAdminAppointment({
    name: 'Cliente',
    phone: '123456789',
    date: '2099-01-05',
    time: '09:00',
    repeatEveryDays: 15
  });

  assert.deepEqual(
    result.appointments.map((appointment) => appointment.date),
    [
      '2099-01-05',
      '2099-01-20',
      '2099-02-04',
      '2099-02-19',
      '2099-03-06',
      '2099-03-23',
      '2099-04-06',
      '2099-04-20'
    ]
  );
  assert.equal(appointments.length, 8);
});

test('an admin series is rejected completely if one of its dates is unavailable', async () => {
  const conflictingDate = '2099-02-04';
  const { appointments, service } = createTestService({
    bookedAppointments: [{
      startsAt: `${conflictingDate} 12:00:00.000`,
      endsAt: `${conflictingDate} 13:00:00.000`
    }]
  });

  await assert.rejects(
    service.createAdminAppointment({
      name: 'Cliente',
      phone: '123456789',
      date: '2099-01-05',
      time: '09:00',
      repeatEveryDays: 15
    }),
    (error) => error.status === 409 && error.message.includes(conflictingDate)
  );
  assert.equal(appointments.length, 1);
});

test('public bookings cannot request a recurring series', async () => {
  const { service, createdAppointments } = createTestService();

  await assert.rejects(
    service.createAppointment({
      name: 'Cliente',
      phone: '123456789',
      email: 'cliente@example.com',
      date: '2099-01-05',
      time: '09:00',
      repeatEveryDays: 7
    }),
    (error) => error.status === 400 && error.message.includes('solo puede configurarla el administrador')
  );
  assert.equal(createdAppointments.length, 0);
});

test('a closure removes overlapping appointment times', async () => {
  const { service } = createTestService({
    closures: [{
      startsAt: '2099-01-05 12:00:00.000',
      endsAt: '2099-01-05 13:00:00.000'
    }]
  });

  assert.equal((await service.getAvailableTimes('2099-01-05')).includes('09:00'), false);
});

test('a mail delivery failure is reported without losing the confirmed booking', async () => {
  const { appointments, service } = createTestService({ mailError: true });
  const originalConsoleError = console.error;
  console.error = () => {};

  try {
    const result = await service.createAppointment({
      name: 'Cliente',
      phone: '123456789',
      email: 'cliente@example.com',
      date: '2099-01-05',
      time: '09:00'
    });

    assert.equal(result.emailSent, false);
    assert.equal(appointments.length, 1);
  } finally {
    console.error = originalConsoleError;
  }
});

test('invalid, past, weekend, and outside-hours bookings are rejected', async () => {
  const { service } = createTestService();
  await assert.rejects(
    service.getAvailableTimes('2099-02-30'),
    (error) => error.status === 400
  );
  await assert.rejects(
    service.getAvailableTimes('2000-01-03'),
    (error) => error.status === 400
  );

  const weekday = getNextWeekday('2099-03-01');
  const weekend = new Date(`${weekday}T00:00:00.000Z`);
  weekend.setUTCDate(weekend.getUTCDate() + 6 - weekend.getUTCDay());
  const weekendDate = weekend.toISOString().slice(0, 10);

  assert.deepEqual(await service.getAvailableTimes(weekendDate), []);
  await assert.rejects(
    service.createAppointment({
      name: 'Cliente',
      phone: '123456789',
      email: 'cliente@example.com',
      date: weekendDate,
      time: '09:00'
    }),
    (error) => error.status === 400
  );
  await assert.rejects(
    service.createAppointment({
      name: 'Cliente',
      phone: '123456789',
      email: 'cliente@example.com',
      date: weekday,
      time: '18:00'
    }),
    (error) => error.status === 400
  );
  await assert.rejects(
    service.createAppointment({
      name: 'Cliente',
      phone: '123456789',
      date: weekday,
      time: '09:00'
    }),
    (error) => error.status === 400
  );
});
