const timeZone = process.env.BUSINESS_TIME_ZONE || 'America/Argentina/Buenos_Aires';
const businessDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit'
});
const businessDateTimeFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23'
});

function getBusinessToday(now = new Date()) {
  return getBusinessDate(now);
}

function getBusinessDate(instant) {
  const parts = Object.fromEntries(
    businessDateFormatter.formatToParts(instant).map(({ type, value }) => [type, value])
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function getBusinessTime(instant) {
  const parts = Object.fromEntries(
    businessDateTimeFormatter.formatToParts(instant).map(({ type, value }) => [type, value])
  );
  return `${parts.hour}:${parts.minute}`;
}

function getDateAfter(date, days) {
  const nextDate = new Date(`${date}T00:00:00.000Z`);
  nextDate.setUTCDate(nextDate.getUTCDate() + days);
  return nextDate.toISOString().slice(0, 10);
}

function moveWeekendToNextWeekday(date) {
  const weekdayDate = new Date(`${date}T00:00:00.000Z`);
  while (weekdayDate.getUTCDay() === 0 || weekdayDate.getUTCDay() === 6) {
    weekdayDate.setUTCDate(weekdayDate.getUTCDate() + 1);
  }
  return weekdayDate.toISOString().slice(0, 10);
}

function getZonedParts(instant) {
  const parts = businessDateTimeFormatter.formatToParts(instant);
  return Object.fromEntries(parts.map(({ type, value }) => [type, Number(value)]));
}

function localDateTimeToUtc(date, time) {
  const [year, month, day] = date.split('-').map(Number);
  const [hour, minute] = time.split(':').map(Number);
  const targetWallClock = Date.UTC(year, month - 1, day, hour, minute);
  let timestamp = targetWallClock;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const zonedParts = getZonedParts(new Date(timestamp));
    const displayedWallClock = Date.UTC(
      zonedParts.year,
      zonedParts.month - 1,
      zonedParts.day,
      zonedParts.hour,
      zonedParts.minute,
      zonedParts.second
    );
    const difference = targetWallClock - displayedWallClock;

    timestamp += difference;
    if (difference === 0) {
      break;
    }
  }

  return new Date(timestamp);
}

function toMysqlUtcDateTime(instant) {
  return instant.toISOString().slice(0, 23).replace('T', ' ');
}

function fromMysqlUtcDateTime(value) {
  if (value instanceof Date) {
    return value;
  }
  return new Date(`${value.replace(' ', 'T')}Z`);
}

function getBusinessDayUtcRange(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    const error = new Error('Elegí una fecha válida.');
    error.status = 400;
    throw error;
  }

  const parsedDate = new Date(`${date}T00:00:00.000Z`);
  if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) {
    const error = new Error('Elegí una fecha válida.');
    error.status = 400;
    throw error;
  }

  const nextDate = getDateAfter(date, 1);
  return {
    startsAt: toMysqlUtcDateTime(localDateTimeToUtc(date, '00:00')),
    endsAt: toMysqlUtcDateTime(localDateTimeToUtc(nextDate, '00:00'))
  };
}

module.exports = {
  fromMysqlUtcDateTime,
  getBusinessDayUtcRange,
  getBusinessDate,
  getBusinessToday,
  getBusinessTime,
  getDateAfter,
  localDateTimeToUtc,
  moveWeekendToNextWeekday,
  toMysqlUtcDateTime
};
