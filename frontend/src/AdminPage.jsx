import { useEffect, useMemo, useState } from 'react';
import Brand from './Brand.jsx';
import { negocio, siteTheme } from './config/site.config.js';

const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';
const timeZone = import.meta.env.VITE_BUSINESS_TIME_ZONE || 'America/Argentina/Buenos_Aires';
const weekdayLabels = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'];
const businessDays = [
  { weekday: 1, label: 'Lunes' },
  { weekday: 2, label: 'Martes' },
  { weekday: 3, label: 'Miércoles' },
  { weekday: 4, label: 'Jueves' },
  { weekday: 5, label: 'Viernes' },
  { weekday: 6, label: 'Sábado' },
  { weekday: 7, label: 'Domingo' }
];

function getToday() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function getBusinessTimeNow() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.hour}:${values.minute}`;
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

function formatDay(date) {
  const [year, month, day] = date.split('-').map(Number);
  return new Intl.DateTimeFormat('es-AR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC'
  }).format(dateFromParts(year, month - 1, day));
}

function formatTime(date) {
  return new Intl.DateTimeFormat('es-AR', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone
  }).format(new Date(date));
}

const statusLabels = {
  pending: 'Pendiente',
  confirmed: 'Confirmado',
  cancelled: 'Cancelado',
  completed: 'Completado',
  no_show: 'No asistió'
};

function getMonthDays(calendarMonth) {
  const year = calendarMonth.getUTCFullYear();
  const month = calendarMonth.getUTCMonth();
  const firstDay = dateFromParts(year, month, 1);
  const daysInMonth = dateFromParts(year, month + 1, 0).getUTCDate();
  const mondayFirstOffset = (firstDay.getUTCDay() + 6) % 7;

  return [
    ...Array(mondayFirstOffset).fill(null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1)
  ];
}

function getWeekDates(date) {
  const [year, month, day] = date.split('-').map(Number);
  const monday = dateFromParts(year, month - 1, day);
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));

  return Array.from({ length: 7 }, (_, index) => (
    dateFromParts(
      monday.getUTCFullYear(),
      monday.getUTCMonth(),
      monday.getUTCDate() + index
    ).toISOString().slice(0, 10)
  ));
}

function formatWeekday(date) {
  const [year, month, day] = date.split('-').map(Number);
  return new Intl.DateTimeFormat('es-AR', {
    weekday: 'long',
    timeZone: 'UTC'
  }).format(dateFromParts(year, month - 1, day));
}

function formatShortDate(date) {
  const [year, month, day] = date.split('-').map(Number);
  return new Intl.DateTimeFormat('es-AR', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC'
  }).format(dateFromParts(year, month - 1, day));
}

function formatWeekRange(dates) {
  return `Del ${formatShortDate(dates[0])} al ${formatShortDate(dates[6])} ${dates[6].slice(0, 4)}`;
}

function findFreeInterval(intervals) {
  const candidates = [
    { opensAt: '09:00', closesAt: '12:00' },
    { opensAt: '14:00', closesAt: '17:00' },
    { opensAt: '17:00', closesAt: '18:00' },
    { opensAt: '12:00', closesAt: '13:00' },
    { opensAt: '08:00', closesAt: '09:00' }
  ];

  return candidates.find((candidate) => intervals.every(
    (interval) => candidate.opensAt >= interval.closesAt || candidate.closesAt <= interval.opensAt
  )) || null;
}

export default function AdminPage() {
  const [admin, setAdmin] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [selectedDate, setSelectedDate] = useState(getToday);
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const [year, month] = getToday().split('-').map(Number);
    return dateFromParts(year, month - 1, 1);
  });
  const [appointments, setAppointments] = useState([]);
  const [loadingAgenda, setLoadingAgenda] = useState(false);
  const [agendaError, setAgendaError] = useState('');
  const [showCreateAppointment, setShowCreateAppointment] = useState(false);
  const [creatingAppointment, setCreatingAppointment] = useState(false);
  const [manualAppointment, setManualAppointment] = useState(() => ({
    name: '',
    phone: '',
    email: '',
    date: getToday(),
    time: '',
    modality: 'in_person',
    repeatEveryDays: ''
  }));
  const [manualAppointmentTimes, setManualAppointmentTimes] = useState([]);
  const [loadingManualAppointmentTimes, setLoadingManualAppointmentTimes] = useState(false);
  const [manualAppointmentError, setManualAppointmentError] = useState('');
  const [manualAvailabilityError, setManualAvailabilityError] = useState('');
  const [weekAgendas, setWeekAgendas] = useState([]);
  const [loadingWeekAgenda, setLoadingWeekAgenda] = useState(false);
  const [weekAgendaError, setWeekAgendaError] = useState('');
  const [refreshAgenda, setRefreshAgenda] = useState(0);
  const [actionNotice, setActionNotice] = useState(null);
  const [expandedAppointmentId, setExpandedAppointmentId] = useState('');
  const [repeatIntervalDays, setRepeatIntervalDays] = useState('');
  const [repeatAppointmentError, setRepeatAppointmentError] = useState('');
  const [savingRepeat, setSavingRepeat] = useState(false);
  const [editingId, setEditingId] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editTime, setEditTime] = useState('');
  const [editAvailableTimes, setEditAvailableTimes] = useState([]);
  const [editAvailabilityError, setEditAvailabilityError] = useState('');
  const [rescheduleError, setRescheduleError] = useState('');
  const [loadingEditTimes, setLoadingEditTimes] = useState(false);
  const [savingAction, setSavingAction] = useState(false);
  const [businessSchedule, setBusinessSchedule] = useState([]);
  const [loadingBusinessSchedule, setLoadingBusinessSchedule] = useState(false);
  const [businessScheduleError, setBusinessScheduleError] = useState('');
  const [businessScheduleNotice, setBusinessScheduleNotice] = useState('');
  const [showScheduleEditor, setShowScheduleEditor] = useState(false);
  const [savingBusinessSchedule, setSavingBusinessSchedule] = useState(false);
  const [businessScheduleRequest, setBusinessScheduleRequest] = useState(0);

  const calendarDays = useMemo(() => getMonthDays(calendarMonth), [calendarMonth]);
  const weekDates = useMemo(() => getWeekDates(selectedDate), [selectedDate]);
  const weekStartDate = weekDates[0];
  const appointmentsByDate = useMemo(() => appointments.reduce((grouped, appointment) => {
    const dayAppointments = grouped.get(appointment.date) || [];
    dayAppointments.push(appointment);
    grouped.set(appointment.date, dayAppointments);
    return grouped;
  }, new Map()), [appointments]);
  const weekAgendasByDate = useMemo(
    () => new Map(weekAgendas.map((day) => [day.date, day])),
    [weekAgendas]
  );
  const editingAppointment = useMemo(
    () => weekAgendas
      .flatMap((day) => day.appointments)
      .find((appointment) => appointment.id === editingId),
    [weekAgendas, editingId]
  );
  const timelineTimes = useMemo(
    () => [...new Set(weekAgendas.flatMap((day) => [
      ...day.times,
      ...day.appointments.map((appointment) => appointment.time || formatTime(appointment.startsAt))
    ]))].sort(),
    [weekAgendas]
  );
  const today = getToday();
  const currentBusinessTime = getBusinessTimeNow();

  useEffect(() => {
    fetch(`${apiUrl}/admin/session`, { credentials: 'include' })
      .then(async (response) => {
        if (response.status === 401) {
          return;
        }

        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || 'No pudimos verificar la sesión.');
        }
        setAdmin(data);
      })
      .catch((error) => setLoginError(error.message || 'No pudimos conectar con el servidor.'))
      .finally(() => setCheckingSession(false));
  }, []);

  useEffect(() => {
    if (!admin) {
      return undefined;
    }

    const controller = new AbortController();
    setLoadingBusinessSchedule(true);
    setBusinessScheduleError('');

    fetch(`${apiUrl}/admin/hours`, {
      credentials: 'include',
      signal: controller.signal
    })
      .then(async (response) => {
        const data = await response.json();
        if (response.status === 401) {
          setAdmin(null);
          throw new Error(data.error || 'La sesión venció. Volvé a ingresar.');
        }
        if (!response.ok) {
          throw new Error(data.error || 'No pudimos cargar los días y horarios.');
        }
        setBusinessSchedule(data.schedule);
      })
      .catch((error) => {
        if (error.name !== 'AbortError') {
          setBusinessScheduleError(error.message || 'No pudimos conectar con el servidor.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingBusinessSchedule(false);
        }
      });

    return () => controller.abort();
  }, [admin, businessScheduleRequest]);

  useEffect(() => {
    if (!admin) {
      return undefined;
    }

    const controller = new AbortController();
    const month = `${calendarMonth.getUTCFullYear()}-${String(calendarMonth.getUTCMonth() + 1).padStart(2, '0')}`;
    setLoadingAgenda(true);
    setAgendaError('');

    fetch(`${apiUrl}/admin/appointments?month=${encodeURIComponent(month)}`, {
      credentials: 'include',
      signal: controller.signal
    })
      .then(async (response) => {
        const data = await response.json();
        if (response.status === 401) {
          setAdmin(null);
          throw new Error(data.error || 'La sesión venció. Volvé a ingresar.');
        }
        if (!response.ok) {
          throw new Error(data.error || 'No pudimos cargar la agenda.');
        }
        setAppointments(data.appointments);
      })
      .catch((error) => {
        if (error.name !== 'AbortError') {
          setAgendaError(error.message || 'No pudimos conectar con el servidor.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingAgenda(false);
        }
      });

    return () => controller.abort();
  }, [admin, calendarMonth, refreshAgenda]);

  useEffect(() => {
    if (!admin) {
      return undefined;
    }

    const controller = new AbortController();
    const agendaDates = getWeekDates(weekStartDate);
    setLoadingWeekAgenda(true);
    setWeekAgendaError('');

    Promise.all(agendaDates.map(async (date) => {
      const response = await fetch(
        `${apiUrl}/admin/appointments?date=${encodeURIComponent(date)}`,
        { credentials: 'include', signal: controller.signal }
      );
      const data = await response.json();
      if (response.status === 401) {
        setAdmin(null);
        throw new Error(data.error || 'La sesión venció. Volvé a ingresar.');
      }
      if (!response.ok) {
        throw new Error(data.error || 'No pudimos cargar la agenda semanal.');
      }
      return data;
    }))
      .then(setWeekAgendas)
      .catch((error) => {
        if (error.name !== 'AbortError') {
          setWeekAgendas([]);
          setWeekAgendaError(error.message || 'No pudimos conectar con el servidor.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingWeekAgenda(false);
        }
      });

    return () => controller.abort();
  }, [admin, weekStartDate, refreshAgenda]);

  useEffect(() => {
    if (!editingId || !editDate) {
      setEditAvailableTimes([]);
      setEditAvailabilityError('');
      return undefined;
    }

    const controller = new AbortController();
    setLoadingEditTimes(true);
    setEditAvailabilityError('');
    setEditTime('');

    fetch(`${apiUrl}/appointments/availability?date=${encodeURIComponent(editDate)}`, {
      signal: controller.signal
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || 'No pudimos consultar los horarios.');
        }
        setEditAvailableTimes(data.times);
      })
      .catch((error) => {
        if (error.name !== 'AbortError') {
          setEditAvailableTimes([]);
          setEditAvailabilityError(error.message || 'No pudimos consultar los horarios.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingEditTimes(false);
        }
      });

    return () => controller.abort();
  }, [editingId, editDate]);

  useEffect(() => {
    if (!showCreateAppointment || !manualAppointment.date) {
      setManualAppointmentTimes([]);
      return undefined;
    }

    const controller = new AbortController();
    setLoadingManualAppointmentTimes(true);
    setManualAvailabilityError('');

    fetch(`${apiUrl}/appointments/availability?date=${encodeURIComponent(manualAppointment.date)}`, {
      signal: controller.signal
    })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || 'No pudimos consultar los horarios.');
        }
        const today = getToday();
        const currentTime = getBusinessTimeNow();
        setManualAppointmentTimes(data.times.filter((time) => (
          manualAppointment.date > today
          || (manualAppointment.date === today && time > currentTime)
        )));
      })
      .catch((error) => {
        if (error.name !== 'AbortError') {
          setManualAppointmentTimes([]);
          setManualAvailabilityError(error.message || 'No pudimos conectar con el servidor.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingManualAppointmentTimes(false);
        }
      });

    return () => controller.abort();
  }, [showCreateAppointment, manualAppointment.date]);

  useEffect(() => {
    if (!editingId && !showCreateAppointment) {
      return undefined;
    }

    const closeOnEscape = (event) => {
      if (event.key === 'Escape' && !savingAction && !creatingAppointment) {
        setEditingId('');
        setShowCreateAppointment(false);
      }
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [editingId, showCreateAppointment, savingAction, creatingAppointment]);

  const changeMonth = (amount) => {
    const nextMonth = dateFromParts(
      calendarMonth.getUTCFullYear(),
      calendarMonth.getUTCMonth() + amount,
      1
    );
    const firstDay = nextMonth.toISOString().slice(0, 10);
    setCalendarMonth(nextMonth);
    setSelectedDate(firstDay);
    setEditingId('');
    setActionNotice(null);
  };

  const selectDay = (day) => {
    if (!day) {
      return;
    }

    const date = dateFromParts(
      calendarMonth.getUTCFullYear(),
      calendarMonth.getUTCMonth(),
      day
    ).toISOString().slice(0, 10);
    setSelectedDate(date);
    setEditingId('');
    setActionNotice(null);
  };

  const handleSelectedDateChange = (date) => {
    if (!date) {
      return;
    }
    const [year, month] = date.split('-').map(Number);
    setSelectedDate(date);
    setCalendarMonth(dateFromParts(year, month - 1, 1));
    setEditingId('');
    setActionNotice(null);
  };

  const openCreateAppointment = (date = selectedDate, time = '') => {
    const today = getToday();
    const appointmentDate = date < today ? today : date;
    if (appointmentDate !== selectedDate) {
      handleSelectedDateChange(appointmentDate);
    }
    setManualAppointment({
      name: '',
      phone: '',
      email: '',
      date: appointmentDate,
      time: appointmentDate === date ? time : '',
      modality: 'in_person',
      repeatEveryDays: ''
    });
    setManualAppointmentError('');
    setActionNotice(null);
    setShowCreateAppointment(true);
  };

  const createAdminAppointment = async (event) => {
    event.preventDefault();
    setCreatingAppointment(true);
    setManualAppointmentError('');

    try {
      const response = await fetch(`${apiUrl}/admin/appointments`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(manualAppointment)
      });
      const data = await response.json();
      if (response.status === 401) {
        setAdmin(null);
        throw new Error(data.error || 'La sesión venció. Volvé a ingresar.');
      }
      if (!response.ok) {
        throw new Error(data.error || 'No pudimos agregar el turno.');
      }

      handleSelectedDateChange(manualAppointment.date);
      setShowCreateAppointment(false);
      setActionNotice({
        type: data.emailSent || data.emailSkipped ? 'success' : 'error',
        text: data.message
      });
      setRefreshAgenda((current) => current + 1);
    } catch (error) {
      setManualAppointmentError(error.message || 'No pudimos agregar el turno.');
    } finally {
      setCreatingAppointment(false);
    }
  };

  const signIn = async (event) => {
    event.preventDefault();
    setLoginError('');

    try {
      const response = await fetch(`${apiUrl}/admin/login`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'No pudimos iniciar sesión.');
      }

      setAdmin(data);
      setPassword('');
    } catch (error) {
      setLoginError(error.message || 'No pudimos conectar con el servidor.');
    }
  };

  const signOut = async () => {
    try {
      const response = await fetch(`${apiUrl}/admin/logout`, {
        method: 'POST',
        credentials: 'include'
      });
      if (!response.ok) {
        throw new Error('No pudimos cerrar la sesión.');
      }
      setAdmin(null);
      setAppointments([]);
    } catch (error) {
      setLoginError(error.message);
    }
  };

  const cancelAppointment = async (appointment) => {
    if (!window.confirm(`¿Querés cancelar el turno de ${appointment.customerName}?`)) {
      return;
    }

    setSavingAction(true);
    setActionNotice(null);
    try {
      const response = await fetch(`${apiUrl}/admin/appointments/${appointment.id}/cancel`, {
        method: 'POST',
        credentials: 'include'
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'No pudimos cancelar el turno.');
      }
      setActionNotice({ type: data.emailSent ? 'success' : 'error', text: data.message });
      setEditingId('');
      setRefreshAgenda((current) => current + 1);
    } catch (error) {
      setActionNotice({ type: 'error', text: error.message || 'No pudimos cancelar el turno.' });
    } finally {
      setSavingAction(false);
    }
  };

  const startReschedule = (appointment) => {
    setEditingId(appointment.id);
    setEditDate(appointment.date);
    setEditTime('');
    setRescheduleError('');
    setActionNotice(null);
  };

  const rescheduleAppointment = async (event, appointment) => {
    event.preventDefault();
    setSavingAction(true);
    setRescheduleError('');

    try {
      const response = await fetch(`${apiUrl}/admin/appointments/${appointment.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: editDate, time: editTime })
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'No pudimos reprogramar el turno.');
      }
      setActionNotice({ type: data.emailSent ? 'success' : 'error', text: data.message });
      setEditingId('');
      setRefreshAgenda((current) => current + 1);
    } catch (error) {
      setRescheduleError(error.message || 'No pudimos reprogramar el turno.');
    } finally {
      setSavingAction(false);
    }
  };

  const repeatAppointment = async (appointment) => {
    if (!repeatIntervalDays) {
      return;
    }

    setSavingRepeat(true);
    setRepeatAppointmentError('');
    try {
      const response = await fetch(
        `${apiUrl}/admin/appointments/${appointment.id}/repeat`,
        {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ repeatEveryDays: repeatIntervalDays })
        }
      );
      const data = await response.json();
      if (response.status === 401) {
        setAdmin(null);
        throw new Error(data.error || 'La sesión venció. Volvé a ingresar.');
      }
      if (!response.ok) {
        throw new Error(data.error || 'No pudimos repetir el turno.');
      }

      setActionNotice({
        type: data.emailSent || data.emailSkipped ? 'success' : 'error',
        text: data.message
      });
      setRepeatIntervalDays('');
      setRefreshAgenda((current) => current + 1);
    } catch (error) {
      setRepeatAppointmentError(error.message || 'No pudimos repetir el turno.');
    } finally {
      setSavingRepeat(false);
    }
  };

  const toggleBusinessDay = (weekday, enabled) => {
    const template = businessSchedule.find(
      (day) => day.weekday !== weekday && day.intervals.length > 0
    );
    const intervals = enabled
      ? template
        ? template.intervals.map((interval) => ({ ...interval }))
        : [{ opensAt: '09:00', closesAt: '17:00' }]
      : [];

    setBusinessSchedule((current) => current.map((day) => (
      day.weekday === weekday ? { ...day, intervals } : day
    )));
    setBusinessScheduleError('');
    setBusinessScheduleNotice('');
  };

  const updateBusinessInterval = (weekday, intervalIndex, field, value) => {
    setBusinessSchedule((current) => current.map((day) => (
      day.weekday === weekday
        ? {
          ...day,
          intervals: day.intervals.map((interval, index) => (
            index === intervalIndex ? { ...interval, [field]: value } : interval
          ))
        }
        : day
    )));
    setBusinessScheduleError('');
    setBusinessScheduleNotice('');
  };

  const addBusinessInterval = (weekday) => {
    setBusinessSchedule((current) => current.map((day) => {
      if (day.weekday !== weekday || day.intervals.length >= 6) {
        return day;
      }

      const interval = findFreeInterval(day.intervals);
      return interval ? { ...day, intervals: [...day.intervals, interval] } : day;
    }));
    setBusinessScheduleError('');
    setBusinessScheduleNotice('');
  };

  const removeBusinessInterval = (weekday, intervalIndex) => {
    setBusinessSchedule((current) => current.map((day) => (
      day.weekday === weekday
        ? { ...day, intervals: day.intervals.filter((_, index) => index !== intervalIndex) }
        : day
    )));
    setBusinessScheduleError('');
    setBusinessScheduleNotice('');
  };

  const saveBusinessSchedule = async (event) => {
    event.preventDefault();
    setSavingBusinessSchedule(true);
    setBusinessScheduleError('');
    setBusinessScheduleNotice('');

    try {
      const response = await fetch(`${apiUrl}/admin/hours`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ schedule: businessSchedule })
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'No pudimos guardar el horario.');
      }
      setBusinessSchedule(data.schedule);
      setBusinessScheduleNotice(data.message);
      setShowScheduleEditor(false);
      setRefreshAgenda((current) => current + 1);
    } catch (error) {
      setBusinessScheduleError(error.message || 'No pudimos guardar el horario.');
    } finally {
      setSavingBusinessSchedule(false);
    }
  };

  return (
    <main className="admin-page" style={siteTheme}>
      <div className="admin-shell">
        <Brand
          href="/"
          className="admin-brand"
          ariaLabel={`${negocio.nombre}, volver al sitio`}
        />

        {checkingSession ? (
          <p className="admin-loading">Verificando acceso...</p>
        ) : !admin ? (
          <section className="admin-login">
            <p className="section-kicker">ACCESO PRIVADO</p>
            <h1>Agenda del dueño</h1>
            <p className="admin-description">Iniciá sesión para consultar y administrar los turnos.</p>
            <form onSubmit={signIn}>
              <label>
                Correo
                <input
                  autoComplete="username"
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  type="email"
                  value={email}
                />
              </label>
              <label>
                Contraseña
                <input
                  autoComplete="current-password"
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  type="password"
                  value={password}
                />
              </label>
              {loginError && <p className="admin-error" role="alert">{loginError}</p>}
              <button className="button button-dark" type="submit">Entrar a mi agenda</button>
            </form>
          </section>
        ) : (
          <section className="admin-agenda">
            <div className="admin-agenda-header">
              <div>
                <p className="section-kicker">PANEL DEL DUEÑO</p>
                <h1>Tu agenda</h1>
                <p className="admin-description">{admin.email}</p>
              </div>
              <button className="admin-logout" type="button" onClick={signOut}>Cerrar sesión</button>
            </div>

            <section className="admin-business-settings" aria-label="Configuración de días y horarios">
              <div className="admin-business-settings-header">
                <div>
                  <h2>Días y horarios de atención</h2>
                  <p>Elegí qué días trabajás y agregá una o varias franjas horarias.</p>
                </div>
                <button
                  className="admin-action-button"
                  type="button"
                  disabled={loadingBusinessSchedule}
                  aria-expanded={showScheduleEditor}
                  onClick={() => {
                    if (businessSchedule.length !== 7) {
                      setBusinessScheduleRequest((current) => current + 1);
                      return;
                    }
                    setShowScheduleEditor((visible) => !visible);
                  }}
                >
                  {loadingBusinessSchedule
                    ? 'Cargando horarios...'
                    : businessSchedule.length !== 7
                      ? 'Reintentar carga'
                      : showScheduleEditor
                      ? 'Cerrar configuración'
                      : 'Configurar horarios'}
                </button>
              </div>
              {businessScheduleNotice && (
                <p className="admin-schedule-notice success" role="status">{businessScheduleNotice}</p>
              )}
              {businessScheduleError && (
                <p className="admin-error" role="alert">{businessScheduleError}</p>
              )}
              {showScheduleEditor && businessSchedule.length === 7 && (
                <form className="admin-business-settings-form" onSubmit={saveBusinessSchedule}>
                  <p className="admin-schedule-caution">
                    Los cambios se aplican a las nuevas reservas. Los turnos ya confirmados no se cancelan.
                  </p>
                  <div className="admin-business-days">
                    {businessSchedule.map((day) => {
                      const dayName = businessDays.find((item) => item.weekday === day.weekday)?.label;
                      const isOpen = day.intervals.length > 0;

                      return (
                        <fieldset className="admin-business-day" key={day.weekday}>
                          <legend>
                            <label className="admin-business-day-toggle">
                              <input
                                checked={isOpen}
                                onChange={(event) => toggleBusinessDay(day.weekday, event.target.checked)}
                                type="checkbox"
                              />
                              <span>{dayName}</span>
                            </label>
                          </legend>
                          {isOpen ? (
                            <>
                              <div className="admin-business-intervals">
                                {day.intervals.map((interval, index) => (
                                  <div className="admin-business-interval" key={`${day.weekday}-${index}`}>
                                    <label>
                                      Desde
                                      <input
                                        onChange={(event) => updateBusinessInterval(
                                          day.weekday,
                                          index,
                                          'opensAt',
                                          event.target.value
                                        )}
                                        required
                                        step="900"
                                        type="time"
                                        value={interval.opensAt}
                                      />
                                    </label>
                                    <label>
                                      Hasta
                                      <input
                                        onChange={(event) => updateBusinessInterval(
                                          day.weekday,
                                          index,
                                          'closesAt',
                                          event.target.value
                                        )}
                                        required
                                        step="900"
                                        type="time"
                                        value={interval.closesAt}
                                      />
                                    </label>
                                    <button
                                      className="admin-action-button is-danger"
                                      type="button"
                                      aria-label={`Quitar franja de ${dayName}`}
                                      onClick={() => removeBusinessInterval(day.weekday, index)}
                                    >Quitar</button>
                                  </div>
                                ))}
                              </div>
                              <button
                                className="admin-action-button"
                                type="button"
                                disabled={day.intervals.length >= 6 || !findFreeInterval(day.intervals)}
                                onClick={() => addBusinessInterval(day.weekday)}
                              >+ Agregar franja</button>
                            </>
                          ) : (
                            <p className="admin-business-closed">Cerrado</p>
                          )}
                        </fieldset>
                      );
                    })}
                  </div>
                  <button
                    className="button button-dark"
                    type="submit"
                    disabled={savingBusinessSchedule || loadingBusinessSchedule}
                  >{savingBusinessSchedule ? 'Guardando...' : 'Guardar días y horarios'}</button>
                </form>
              )}
            </section>

            <div className="admin-calendar-layout">
              <aside className="admin-calendar-sidebar" aria-label="Calendario mensual">
                <div className="admin-calendar-toolbar">
                  <h2>{formatMonth(calendarMonth)}</h2>
                  <div className="calendar-controls">
                    <button
                      type="button"
                      aria-label="Mes anterior"
                      onClick={() => changeMonth(-1)}
                    >‹</button>
                    <button
                      type="button"
                      aria-label="Mes siguiente"
                      onClick={() => changeMonth(1)}
                    >›</button>
                  </div>
                </div>

                <div className="admin-calendar" aria-label="Calendario mensual de turnos">
                  {weekdayLabels.map((label) => (
                    <span className="admin-calendar-weekday" key={label}>{label}</span>
                  ))}
                  {calendarDays.map((day, index) => {
                    if (!day) {
                      return <span className="admin-calendar-empty" key={`empty-${index}`} />;
                    }

                    const date = dateFromParts(
                      calendarMonth.getUTCFullYear(),
                      calendarMonth.getUTCMonth(),
                      day
                    ).toISOString().slice(0, 10);
                    const dayAppointments = appointmentsByDate.get(date) || [];
                    const isInSelectedWeek = weekDates.includes(date);

                    return (
                      <button
                        className={`admin-calendar-day ${isInSelectedWeek ? 'is-week-selected' : ''} ${date === selectedDate ? 'is-selected' : ''} ${dayAppointments.length ? 'has-appointments' : ''}`}
                        type="button"
                        key={date}
                        aria-pressed={date === selectedDate}
                        aria-label={`${formatDay(date)}${dayAppointments.length ? ', con turnos' : ''}`}
                        onClick={() => selectDay(day)}
                      >
                        <span className="admin-calendar-day-number">{day}</span>
                      </button>
                    );
                  })}
                </div>
              </aside>

              <section className="admin-day-agenda" aria-label={`Agenda semanal ${formatWeekRange(weekDates)}`}>
                <div className="admin-date-picker">
                  <div className="admin-day-heading">
                    <p className="section-kicker">AGENDA SEMANAL</p>
                    <h2>{formatWeekRange(weekDates)}</h2>
                  </div>
                  <div className="admin-week-controls">
                    <label className="admin-date-input" htmlFor="agenda-week-date">
                      Elegir semana
                      <input
                        id="agenda-week-date"
                        onChange={(event) => handleSelectedDateChange(event.target.value)}
                        type="date"
                        value={selectedDate}
                      />
                    </label>
                    <button
                      className="button button-dark admin-add-appointment"
                      type="button"
                      onClick={() => openCreateAppointment()}
                    >+ Agregar turno</button>
                  </div>
                </div>

                {actionNotice && (
                  <p className={`admin-action-notice ${actionNotice.type}`} role="status">
                    {actionNotice.text}
                  </p>
                )}
                {(loadingWeekAgenda || loadingAgenda) && (
                  <p className="admin-loading">Cargando agenda semanal...</p>
                )}
                {agendaError && <p className="admin-error" role="alert">{agendaError}</p>}
                {weekAgendaError && <p className="admin-error" role="alert">{weekAgendaError}</p>}
                {!loadingWeekAgenda && !weekAgendaError && timelineTimes.length === 0 && (
                  <p className="admin-empty">No hay horarios de atención para esta semana.</p>
                )}
                {!loadingWeekAgenda && !weekAgendaError && timelineTimes.length > 0 && (
                  <div className="admin-week-scroll">
                    <div className="admin-week-grid" role="table" aria-label="Horarios de lunes a domingo">
                      <div className="admin-week-row is-header" role="row">
                        <div className="admin-week-time-heading" role="columnheader">Hora</div>
                        {weekDates.map((date) => (
                          <button
                            className={`admin-week-day-heading ${date === selectedDate ? 'is-selected' : ''}`}
                            type="button"
                            key={date}
                            role="columnheader"
                            aria-pressed={date === selectedDate}
                            onClick={() => handleSelectedDateChange(date)}
                          >
                            <span>{formatWeekday(date)}</span>
                            <strong>{formatShortDate(date)}</strong>
                          </button>
                        ))}
                      </div>
                      {timelineTimes.map((time) => (
                        <div className="admin-week-row" key={time} role="row">
                          <div className="admin-week-time-label" role="rowheader">{time}</div>
                          {weekDates.map((date) => {
                            const dayAgenda = weekAgendasByDate.get(date);
                            const dayAppointments = dayAgenda?.appointments || [];
                            const appointmentsAtTime = dayAppointments.filter(
                              (appointment) => (appointment.time || formatTime(appointment.startsAt)) === time
                            );
                            const isBusinessTime = dayAgenda?.times.includes(time) || false;
                            const isOccupied = dayAppointments.some((appointment) => {
                              if (!['pending', 'confirmed'].includes(appointment.status)) {
                                return false;
                              }
                              const startsAt = appointment.time || formatTime(appointment.startsAt);
                              const endsAt = formatTime(appointment.endsAt);
                              return time >= startsAt && time < endsAt;
                            });

                            return (
                              <div
                                className={`admin-week-slot ${isBusinessTime ? 'is-open' : 'is-closed'}`}
                                key={`${date}-${time}`}
                                role="cell"
                              >
                                {appointmentsAtTime.map((appointment) => {
                                  const canManage = ['pending', 'confirmed'].includes(appointment.status);
                                  const isVirtual = appointment.modality === 'virtual';
                                  const isExpanded = expandedAppointmentId === appointment.id;

                                  return (
                                    <article
                                      className={`admin-time-appointment admin-week-appointment ${isVirtual ? 'is-virtual' : 'is-in-person'}`}
                                      key={appointment.id}
                                    >
                                      <div className="admin-time-appointment-details">
                                        <h3>
                                          <button
                                            className="admin-week-appointment-name"
                                            type="button"
                                            aria-expanded={isExpanded}
                                            onClick={() => {
                                              setExpandedAppointmentId(
                                                isExpanded ? '' : appointment.id
                                              );
                                              setRepeatIntervalDays('');
                                              setRepeatAppointmentError('');
                                            }}
                                          >{appointment.customerName}</button>
                                        </h3>
                                        {isExpanded && (
                                          <>
                                            <span className={`appointment-modality-badge ${isVirtual ? 'is-virtual' : 'is-in-person'}`}>
                                              {isVirtual ? 'Virtual' : 'Presencial'}
                                            </span>
                                            <p>
                                              {formatTime(appointment.startsAt)}–{formatTime(appointment.endsAt)}
                                              {' · '}{appointment.serviceName}
                                              {' · '}{statusLabels[appointment.status] || appointment.status}
                                            </p>
                                            {appointment.repeatEveryDays && (
                                              <p>Serie: cada {appointment.repeatEveryDays === 7 ? 'semana' : '15 días'}.</p>
                                            )}
                                            {appointment.repeatEveryDays && (
                                              <p className="admin-series-scope">
                                                Cancelar o reprogramar afecta solo este turno de la serie.
                                              </p>
                                            )}
                                            <div className="admin-time-contact">
                                              <a href={`tel:${appointment.customerPhone}`}>{appointment.customerPhone}</a>
                                              {appointment.customerEmail && (
                                                <a href={`mailto:${appointment.customerEmail}`}>{appointment.customerEmail}</a>
                                              )}
                                            </div>
                                            {canManage && !appointment.repeatEveryDays && (
                                              <div className="admin-week-repeat-controls">
                                                <label>
                                                  Repetir turno
                                                  <select
                                                    disabled={savingRepeat}
                                                    onChange={(event) => {
                                                      setRepeatIntervalDays(event.target.value);
                                                      setRepeatAppointmentError('');
                                                    }}
                                                    value={repeatIntervalDays}
                                                  >
                                                    <option value="">No repetir</option>
                                                    <option value="7">Cada semana</option>
                                                    <option value="15">Cada 15 días</option>
                                                  </select>
                                                </label>
                                                <p>Este turno cuenta como el primero de 8.</p>
                                                {repeatAppointmentError && (
                                                  <p className="admin-error" role="alert">
                                                    {repeatAppointmentError}
                                                  </p>
                                                )}
                                                <button
                                                  className="admin-action-button"
                                                  type="button"
                                                  disabled={!repeatIntervalDays || savingRepeat}
                                                  onClick={() => repeatAppointment(appointment)}
                                                >
                                                  {savingRepeat ? 'Creando serie...' : 'Crear serie de 8'}
                                                </button>
                                              </div>
                                            )}
                                          </>
                                        )}
                                      </div>
                                      {canManage && isExpanded && (
                                        <div className="admin-appointment-actions">
                                          <button
                                            className="admin-action-button"
                                            type="button"
                                            disabled={savingAction || savingRepeat}
                                            onClick={() => startReschedule(appointment)}
                                          >Reprogramar</button>
                                          <button
                                            className="admin-action-button is-danger"
                                            type="button"
                                            disabled={savingAction || savingRepeat}
                                            onClick={() => cancelAppointment(appointment)}
                                          >Cancelar turno</button>
                                        </div>
                                      )}
                                    </article>
                                  );
                                })}
                                {appointmentsAtTime.length === 0 && (
                                  isBusinessTime
                                  && !isOccupied
                                  && (date > today || (date === today && time > currentBusinessTime)) ? (
                                    <div className="admin-week-free-slot">
                                      <span className="admin-slot-free">Libre</span>
                                      <button
                                        className="admin-week-add-slot"
                                        type="button"
                                        aria-label={`Agregar turno el ${formatDay(date)} a las ${time}`}
                                        disabled={creatingAppointment || savingAction}
                                        onClick={() => openCreateAppointment(date, time)}
                                      >+</button>
                                    </div>
                                  ) : (
                                    <span className={isOccupied ? 'admin-week-occupied' : 'admin-slot-free'}>
                                      {isOccupied ? 'Ocupado' : isBusinessTime ? 'Libre' : '—'}
                                    </span>
                                  )
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            </div>
            {editingAppointment && (
              <div className="admin-modal-backdrop" role="presentation">
                <section
                  className="admin-reschedule-dialog"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="admin-reschedule-title"
                >
                  <header className="admin-reschedule-dialog-header">
                    <div>
                      <p className="section-kicker">CAMBIO DE TURNO</p>
                      <h2 id="admin-reschedule-title">Reprogramar turno</h2>
                      <p className="admin-reschedule-customer">
                        {editingAppointment.customerName} · {editingAppointment.serviceName}
                      </p>
                    </div>
                    <button
                      className="admin-modal-close"
                      type="button"
                      aria-label="Cerrar"
                      disabled={savingAction}
                      onClick={() => setEditingId('')}
                    >×</button>
                  </header>

                  <div className="admin-reschedule-current">
                    <span>Horario actual</span>
                    <strong>{formatDay(editingAppointment.date)}</strong>
                    <span>
                      {formatTime(editingAppointment.startsAt)}–{formatTime(editingAppointment.endsAt)}
                    </span>
                  </div>

                  <form
                    className="admin-reschedule-form"
                    onSubmit={(event) => rescheduleAppointment(event, editingAppointment)}
                  >
                    <div className="admin-reschedule-fields">
                      <label>
                        Nueva fecha
                        <input
                          disabled={savingAction}
                          min={getToday()}
                          onChange={(event) => {
                            setEditDate(event.target.value);
                            setRescheduleError('');
                          }}
                          required
                          type="date"
                          value={editDate}
                        />
                      </label>
                      <label>
                        Nuevo horario
                        <select
                          disabled={savingAction || loadingEditTimes || editAvailableTimes.length === 0}
                          onChange={(event) => {
                            setEditTime(event.target.value);
                            setRescheduleError('');
                          }}
                          required
                          value={editTime}
                        >
                          <option value="">
                            {loadingEditTimes ? 'Buscando horarios...' : 'Elegí un horario'}
                          </option>
                          {editAvailableTimes.map((availableTime) => (
                            <option key={availableTime} value={availableTime}>{availableTime}</option>
                          ))}
                        </select>
                      </label>
                    </div>
                    {loadingEditTimes && (
                      <p className="admin-reschedule-status" role="status">
                        Buscando horarios disponibles...
                      </p>
                    )}
                    {editAvailabilityError && (
                      <p className="admin-error" role="alert">{editAvailabilityError}</p>
                    )}
                    {rescheduleError && (
                      <p className="admin-error" role="alert">{rescheduleError}</p>
                    )}
                    {!loadingEditTimes && !editAvailabilityError && editAvailableTimes.length === 0 && (
                      <p className="admin-reschedule-status">
                        No hay horarios disponibles para esa fecha. Probá con otro día.
                      </p>
                    )}
                    <p className="admin-reschedule-help">
                      Al confirmar, le enviaremos al cliente una notificación con el nuevo horario.
                    </p>
                    <div className="admin-reschedule-actions">
                      <button
                        className="button button-dark"
                        type="submit"
                        disabled={savingAction || loadingEditTimes || !editTime}
                      >{savingAction ? 'Guardando...' : 'Confirmar nuevo turno'}</button>
                      <button
                        className="admin-action-button"
                        type="button"
                        disabled={savingAction}
                        onClick={() => setEditingId('')}
                      >Volver a la agenda</button>
                    </div>
                  </form>
                </section>
              </div>
            )}
            {showCreateAppointment && (
              <div className="admin-modal-backdrop" role="presentation">
                <section
                  className="admin-reschedule-dialog admin-create-appointment-dialog"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="admin-create-appointment-title"
                >
                  <header className="admin-reschedule-dialog-header">
                    <div>
                      <p className="section-kicker">CARGA MANUAL</p>
                      <h2 id="admin-create-appointment-title">Agregar turno</h2>
                      <p className="admin-reschedule-customer">
                        Registrá una reserva que coordinaste por otro medio.
                      </p>
                    </div>
                    <button
                      className="admin-modal-close"
                      type="button"
                      aria-label="Cerrar"
                      disabled={creatingAppointment}
                      onClick={() => setShowCreateAppointment(false)}
                    >×</button>
                  </header>

                  <form className="admin-reschedule-form" onSubmit={createAdminAppointment}>
                    <div className="admin-create-appointment-fields">
                      <label>
                        Nombre
                        <input
                          autoComplete="name"
                          disabled={creatingAppointment}
                          maxLength="100"
                          onChange={(event) => {
                            setManualAppointment({ ...manualAppointment, name: event.target.value });
                            setManualAppointmentError('');
                          }}
                          required
                          value={manualAppointment.name}
                        />
                      </label>
                      <label>
                        Teléfono
                        <input
                          autoComplete="tel"
                          disabled={creatingAppointment}
                          maxLength="30"
                          onChange={(event) => {
                            setManualAppointment({ ...manualAppointment, phone: event.target.value });
                            setManualAppointmentError('');
                          }}
                          required
                          type="tel"
                          value={manualAppointment.phone}
                        />
                      </label>
                      <label>
                        Correo (opcional)
                        <input
                          autoComplete="email"
                          disabled={creatingAppointment}
                          maxLength="254"
                          onChange={(event) => {
                            setManualAppointment({ ...manualAppointment, email: event.target.value });
                            setManualAppointmentError('');
                          }}
                          type="email"
                          value={manualAppointment.email}
                        />
                      </label>
                      <label>
                        Fecha
                        <input
                          disabled={creatingAppointment}
                          min={getToday()}
                          onChange={(event) => {
                            setManualAppointment({
                              ...manualAppointment,
                              date: event.target.value,
                              time: ''
                            });
                            setManualAppointmentError('');
                          }}
                          required
                          type="date"
                          value={manualAppointment.date}
                        />
                      </label>
                      <label className="admin-create-appointment-time">
                        Horario
                        <select
                          disabled={creatingAppointment || loadingManualAppointmentTimes || manualAppointmentTimes.length === 0}
                          onChange={(event) => {
                            setManualAppointment({ ...manualAppointment, time: event.target.value });
                            setManualAppointmentError('');
                          }}
                          required
                          value={manualAppointment.time}
                        >
                          <option value="">
                            {loadingManualAppointmentTimes ? 'Buscando horarios...' : 'Elegí un horario'}
                          </option>
                          {manualAppointmentTimes.map((time) => (
                            <option key={time} value={time}>{time}</option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Repetir turno
                        <select
                          disabled={creatingAppointment}
                          onChange={(event) => {
                            setManualAppointment({
                              ...manualAppointment,
                              repeatEveryDays: event.target.value
                            });
                            setManualAppointmentError('');
                          }}
                          value={manualAppointment.repeatEveryDays}
                        >
                          <option value="">No repetir</option>
                          <option value="7">Cada semana (8 turnos)</option>
                          <option value="15">Cada 15 días (8 turnos)</option>
                        </select>
                      </label>
                    </div>

                    {manualAppointment.repeatEveryDays && (
                      <p className="booking-repeat-hint">
                        Se crearán 8 turnos. Si una fecha no tiene disponibilidad, no se guardará la serie.
                      </p>
                    )}

                    <fieldset className="modality-fieldset">
                      <legend>Modalidad</legend>
                      <div className="modality-options">
                        <label className={`modality-choice ${manualAppointment.modality === 'in_person' ? 'is-selected' : ''}`}>
                          <input
                            checked={manualAppointment.modality === 'in_person'}
                            disabled={creatingAppointment}
                            name="admin-modality"
                            onChange={() => setManualAppointment({ ...manualAppointment, modality: 'in_person' })}
                            type="radio"
                            value="in_person"
                          />
                          <span><strong>Presencial</strong><small>Atención en persona</small></span>
                        </label>
                        <label className={`modality-choice ${manualAppointment.modality === 'virtual' ? 'is-selected' : ''}`}>
                          <input
                            checked={manualAppointment.modality === 'virtual'}
                            disabled={creatingAppointment}
                            name="admin-modality"
                            onChange={() => setManualAppointment({ ...manualAppointment, modality: 'virtual' })}
                            type="radio"
                            value="virtual"
                          />
                          <span><strong>Virtual</strong><small>Atención a distancia</small></span>
                        </label>
                      </div>
                    </fieldset>

                    {manualAppointmentError && (
                      <p className="admin-error" role="alert">{manualAppointmentError}</p>
                    )}
                    {manualAvailabilityError && (
                      <p className="admin-error" role="alert">{manualAvailabilityError}</p>
                    )}
                    {!loadingManualAppointmentTimes
                      && !manualAppointmentError
                      && !manualAvailabilityError
                      && manualAppointmentTimes.length === 0 && (
                        <p className="admin-reschedule-status">
                          No hay horarios disponibles para esa fecha. Elegí otro día.
                        </p>
                      )}
                    <p className="admin-reschedule-help">
                      El turno quedará confirmado. Si agregás un correo, se enviará una confirmación.
                    </p>
                    <div className="admin-reschedule-actions">
                      <button
                        className="admin-action-button"
                        type="button"
                        disabled={creatingAppointment}
                        onClick={() => setShowCreateAppointment(false)}
                      >Cancelar</button>
                      <button
                        className="button button-dark"
                        type="submit"
                        disabled={
                          creatingAppointment
                          || loadingManualAppointmentTimes
                          || !manualAppointment.time
                        }
                      >{creatingAppointment ? 'Guardando...' : 'Agregar a la agenda'}</button>
                    </div>
                  </form>
                </section>
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  );
}
