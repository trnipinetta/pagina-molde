import { useEffect, useMemo, useState } from 'react';

const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';
const timeZone = import.meta.env.VITE_BUSINESS_TIME_ZONE || 'America/Argentina/Buenos_Aires';
const weekdayLabels = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'];

function getToday() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date());
  const dateParts = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${dateParts.year}-${dateParts.month}-${dateParts.day}`;
}

function getNextBusinessDay(dateValue) {
  const [year, month, day] = dateValue.split('-').map(Number);
  const date = dateFromParts(year, month - 1, day);

  while (date.getUTCDay() === 0 || date.getUTCDay() === 6) {
    date.setUTCDate(date.getUTCDate() + 1);
  }

  return date.toISOString().slice(0, 10);
}

function dateFromParts(year, month, day) {
  return new Date(Date.UTC(year, month, day, 12));
}

function formatMonth(date) {
  return new Intl.DateTimeFormat('es-AR', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC'
  }).format(date);
}

function formatSelectedDate(date) {
  const [year, month, day] = date.split('-').map(Number);
  return new Intl.DateTimeFormat('es-AR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC'
  }).format(dateFromParts(year, month - 1, day));
}

export default function BookingCalendar({ copy }) {
  const today = useMemo(getToday, []);
  const initialDate = useMemo(() => getNextBusinessDay(today), [today]);
  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const [year, month] = initialDate.split('-').map(Number);
    return dateFromParts(year, month - 1, 1);
  });
  const [availableTimes, setAvailableTimes] = useState([]);
  const [loadingTimes, setLoadingTimes] = useState(false);
  const [availabilityError, setAvailabilityError] = useState('');
  const [selectedTime, setSelectedTime] = useState('');
  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    modality: 'in_person'
  });
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState(null);

  const calendarDays = useMemo(() => {
    const firstDay = dateFromParts(calendarMonth.getUTCFullYear(), calendarMonth.getUTCMonth(), 1);
    const daysInMonth = dateFromParts(
      calendarMonth.getUTCFullYear(),
      calendarMonth.getUTCMonth() + 1,
      0
    ).getUTCDate();
    const mondayFirstOffset = (firstDay.getUTCDay() + 6) % 7;

    return [
      ...Array(mondayFirstOffset).fill(null),
      ...Array.from({ length: daysInMonth }, (_, index) => index + 1)
    ];
  }, [calendarMonth]);

  useEffect(() => {
    const controller = new AbortController();
    setLoadingTimes(true);
    setAvailabilityError('');
    setSelectedTime('');
    setNotice(null);

    fetch(`${apiUrl}/appointments/availability?date=${encodeURIComponent(selectedDate)}`, {
      signal: controller.signal
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || 'No pudimos consultar los horarios.');
        }
        setAvailableTimes(data.times);
      })
      .catch((error) => {
        if (error.name !== 'AbortError') {
          setAvailableTimes([]);
          setAvailabilityError(error.message || 'No pudimos conectar con el servidor.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingTimes(false);
        }
      });

    return () => controller.abort();
  }, [selectedDate]);

  const changeMonth = (amount) => {
    setCalendarMonth((current) => dateFromParts(
      current.getUTCFullYear(),
      current.getUTCMonth() + amount,
      1
    ));
  };

  const selectDay = (day) => {
    if (!day) {
      return;
    }

    const date = dateFromParts(calendarMonth.getUTCFullYear(), calendarMonth.getUTCMonth(), day);
    const dateValue = date.toISOString().slice(0, 10);

    if (dateValue < today) {
      return;
    }

    setSelectedDate(dateValue);
  };

  const submitBooking = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setNotice(null);

    try {
      const response = await fetch(`${apiUrl}/appointments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          date: selectedDate,
          time: selectedTime
        })
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'No pudimos reservar el turno.');
      }

      setNotice({
        type: 'success',
        text: data.emailSent
          ? `¡Listo, ${data.appointment.name}! ${data.message} Modalidad: ${form.modality === 'virtual' ? 'virtual' : 'presencial'}. Revisá ${form.email}.`
          : `${data.message} Modalidad: ${form.modality === 'virtual' ? 'virtual' : 'presencial'}. Contactanos para verificar la reserva.`
      });
      setForm({ name: '', phone: '', email: '', modality: 'in_person' });
      setSelectedTime('');
      setAvailableTimes((times) => times.filter((time) => time !== data.appointment.time));
    } catch (error) {
      setNotice({
        type: 'error',
        text: error.message || 'No pudimos conectar con el servidor. Intentá nuevamente.'
      });
      if (error.message.includes('se acaba de reservar')) {
        setAvailableTimes((times) => times.filter((time) => time !== selectedTime));
        setSelectedTime('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="booking-section" id="turnos">
      <div className="section-wrap">
        <div className="section-heading booking-heading">
          <div>
            <p className="section-kicker">{copy.etiqueta}</p>
            <h2>{copy.titulo}<br /><span>{copy.destacado}</span></h2>
          </div>
          <p className="heading-note">{copy.nota}</p>
        </div>

        <div className="booking-card">
          <div className="calendar-panel">
            <div className="calendar-month">
              <h3>{formatMonth(calendarMonth)}</h3>
              <div className="calendar-controls">
                <button
                  type="button"
                  aria-label="Mes anterior"
                  disabled={
                    calendarMonth.getUTCFullYear() === Number(today.slice(0, 4))
                    && calendarMonth.getUTCMonth() === Number(today.slice(5, 7)) - 1
                  }
                  onClick={() => changeMonth(-1)}
                >‹</button>
                <button type="button" aria-label="Mes siguiente" onClick={() => changeMonth(1)}>›</button>
              </div>
            </div>

            <div className="calendar-grid" role="group" aria-label="Elegí un día">
              {weekdayLabels.map((label) => (
                <span className="calendar-weekday" key={label}>{label}</span>
              ))}
              {calendarDays.map((day, index) => {
                if (!day) {
                  return <span className="calendar-empty" key={`empty-${index}`} />;
                }

                const date = dateFromParts(calendarMonth.getUTCFullYear(), calendarMonth.getUTCMonth(), day);
                const dateValue = date.toISOString().slice(0, 10);
                const disabled = dateValue < today;

                return (
                  <button
                    className={`calendar-day ${dateValue === selectedDate ? 'is-selected' : ''}`}
                    type="button"
                    key={dateValue}
                    disabled={disabled}
                    aria-pressed={dateValue === selectedDate}
                    aria-label={formatSelectedDate(dateValue)}
                    onClick={() => selectDay(day)}
                  >{day}</button>
                );
              })}
            </div>
            <p className="calendar-hint">{copy.pistaCalendario}</p>
          </div>

          <div className="slots-panel">
            <div className="slots-heading">
              <span>{copy.horariosDisponibles}</span>
              <strong>{formatSelectedDate(selectedDate)}</strong>
            </div>

            {loadingTimes && <p className="booking-feedback">Buscando horarios...</p>}
            {availabilityError && <p className="booking-feedback is-error" role="alert">{availabilityError}</p>}
            {!loadingTimes && !availabilityError && availableTimes.length === 0 && (
              <p className="booking-feedback">No quedan horarios para este día. Probá con otra fecha.</p>
            )}
            {!loadingTimes && !availabilityError && availableTimes.length > 0 && (
              <div className="time-slots" aria-label="Horarios disponibles">
                {availableTimes.map((time) => (
                  <button
                    className={`time-slot ${selectedTime === time ? 'is-selected' : ''}`}
                    type="button"
                    key={time}
                    aria-pressed={selectedTime === time}
                    onClick={() => {
                      setSelectedTime(time);
                      setNotice(null);
                    }}
                  >{time}</button>
                ))}
              </div>
            )}

            {selectedTime && (
              <form className="booking-form" onSubmit={submitBooking}>
                <h3>{copy.formularioTitulo}</h3>
                <label>
                  Nombre
                  <input
                    autoComplete="name"
                    maxLength="100"
                    name="name"
                    onChange={(event) => setForm({ ...form, name: event.target.value })}
                    required
                    value={form.name}
                  />
                </label>
                <label>
                  Teléfono
                  <input
                    autoComplete="tel"
                    maxLength="30"
                    name="phone"
                    onChange={(event) => setForm({ ...form, phone: event.target.value })}
                    required
                    type="tel"
                    value={form.phone}
                  />
                </label>
                <label>
                  Correo
                  <input
                    autoComplete="email"
                    maxLength="254"
                    name="email"
                    onChange={(event) => setForm({ ...form, email: event.target.value })}
                    type="email"
                    required
                    value={form.email}
                  />
                </label>
                <fieldset className="modality-fieldset">
                  <legend>Modalidad del turno</legend>
                  <div className="modality-options">
                    <label className={`modality-choice ${form.modality === 'in_person' ? 'is-selected' : ''}`}>
                      <input
                        checked={form.modality === 'in_person'}
                        name="modality"
                        onChange={() => setForm({ ...form, modality: 'in_person' })}
                        type="radio"
                        value="in_person"
                      />
                      <span>
                        <strong>Presencial</strong>
                        <small>Atención en persona</small>
                      </span>
                    </label>
                    <label className={`modality-choice ${form.modality === 'virtual' ? 'is-selected' : ''}`}>
                      <input
                        checked={form.modality === 'virtual'}
                        name="modality"
                        onChange={() => setForm({ ...form, modality: 'virtual' })}
                        type="radio"
                        value="virtual"
                      />
                      <span>
                        <strong>Virtual</strong>
                        <small>Atención a distancia</small>
                      </span>
                    </label>
                  </div>
                </fieldset>
                <button className="button button-dark booking-submit" disabled={submitting} type="submit">
                  {submitting ? 'Reservando...' : `Confirmar ${selectedTime}`}
                </button>
              </form>
            )}

            {notice && (
              <p className={`booking-notice ${notice.type}`} role={notice.type === 'error' ? 'alert' : 'status'}>
                {notice.text}
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
