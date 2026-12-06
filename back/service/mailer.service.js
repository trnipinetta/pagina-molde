const nodemailer = require('nodemailer');

let transporter;
const timeZone = process.env.BUSINESS_TIME_ZONE || 'America/Argentina/Buenos_Aires';

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

function getModalityLabel(modality) {
  return modality === 'virtual' ? 'Virtual' : 'Presencial';
}

function getTransporter() {
  if (transporter) {
    return transporter;
  }

  const requiredValues = ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASSWORD'];
  const missingValues = requiredValues.filter((key) => !process.env[key]);

  if (missingValues.length > 0) {
    throw new Error(`Falta configurar el correo SMTP: ${missingValues.join(', ')}`);
  }

  const port = Number(process.env.SMTP_PORT) || 465;
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: process.env.SMTP_SECURE === 'true' || port === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASSWORD
    }
  });

  return transporter;
}

async function sendBookingConfirmation(appointment) {
  const appointments = Array.isArray(appointment) ? appointment : [appointment];
  const firstAppointment = appointments[0];

  if (!firstAppointment?.email) {
    throw new Error('La reserva no tiene una dirección de correo.');
  }

  const formatDate = (dateValue) => new Intl.DateTimeFormat('es-AR', {
    dateStyle: 'long',
    timeZone: 'UTC'
  }).format(new Date(`${dateValue}T12:00:00.000Z`));
  const safeName = escapeHtml(firstAppointment.name);
  const businessName = process.env.BUSINESS_NAME || 'Norte Estudio';
  const modality = getModalityLabel(firstAppointment.modality);
  const appointmentLines = appointments.map(
    (item) => `${formatDate(item.date)} a las ${item.time}`
  );
  const message = appointments.length === 1
    ? `Hola, ${firstAppointment.name}. Tu turno quedó confirmado para el ${appointmentLines[0]} (${timeZone}). Modalidad: ${modality}.`
    : `Hola, ${firstAppointment.name}. Quedaron confirmados estos turnos (${timeZone}): ${appointmentLines.join('; ')}. Modalidad: ${modality}.`;
  const htmlAppointments = appointmentLines.map((line) => `<li>${escapeHtml(line)}</li>`).join('');
  const subject = appointments.length === 1
    ? `${businessName}: tu turno está confirmado`
    : `${businessName}: tus turnos están confirmados`;

  await getTransporter().sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to: firstAppointment.email,
    subject,
    text: message,
    html: `<p>Hola, ${safeName}.</p><p>${appointments.length === 1 ? 'Tu turno quedó confirmado:' : 'Quedaron confirmados estos turnos:'}</p><ul>${htmlAppointments}</ul><p>Modalidad: <strong>${modality}</strong>.</p><p>Todos los horarios corresponden a ${escapeHtml(timeZone)}.</p><p>¡Te esperamos!</p>`
  });
}

async function sendAppointmentCancelled(appointment) {
  if (!appointment.customerEmail) {
    throw new Error('La reserva no tiene una dirección de correo.');
  }

  const businessName = process.env.BUSINESS_NAME || 'Norte Estudio';
  const safeName = escapeHtml(appointment.customerName);
  const modality = getModalityLabel(appointment.modality);
  const formattedDate = new Intl.DateTimeFormat('es-AR', {
    dateStyle: 'long',
    timeZone: 'UTC'
  }).format(new Date(`${appointment.date}T12:00:00.000Z`));
  const message = `Hola, ${appointment.customerName}. El turno del ${formattedDate} a las ${appointment.time} (${timeZone}) fue cancelado por el negocio. Modalidad: ${modality}.`;

  await getTransporter().sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to: appointment.customerEmail,
    subject: `${businessName}: tu turno fue cancelado`,
    text: message,
    html: `<p>Hola, ${safeName}.</p><p>Te avisamos que el turno del <strong>${formattedDate}</strong> a las <strong>${appointment.time}</strong> (${escapeHtml(timeZone)}) fue cancelado por el negocio.</p><p>Modalidad: <strong>${modality}</strong>.</p>`
  });
}

async function sendAppointmentRescheduled(appointment) {
  if (!appointment.customerEmail) {
    throw new Error('La reserva no tiene una dirección de correo.');
  }

  const businessName = process.env.BUSINESS_NAME || 'Norte Estudio';
  const safeName = escapeHtml(appointment.customerName);
  const modality = getModalityLabel(appointment.modality);
  const formatDate = (dateValue) => new Intl.DateTimeFormat('es-AR', {
    dateStyle: 'long',
    timeZone: 'UTC'
  }).format(new Date(`${dateValue}T12:00:00.000Z`));
  const message = `Hola, ${appointment.customerName}. El negocio modificó tu turno: antes era el ${formatDate(appointment.previousDate)} a las ${appointment.previousTime} y ahora es el ${formatDate(appointment.date)} a las ${appointment.time} (${timeZone}). Modalidad: ${modality}.`;

  await getTransporter().sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to: appointment.customerEmail,
    subject: `${businessName}: tu turno fue reprogramado`,
    text: message,
    html: `<p>Hola, ${safeName}.</p><p>El negocio modificó tu turno:</p><p>Antes: <strong>${formatDate(appointment.previousDate)}</strong> a las <strong>${appointment.previousTime}</strong>.</p><p>Ahora: <strong>${formatDate(appointment.date)}</strong> a las <strong>${appointment.time}</strong> (${escapeHtml(timeZone)}).</p><p>Modalidad: <strong>${modality}</strong>.</p>`
  });
}

module.exports = {
  sendAppointmentCancelled,
  sendAppointmentRescheduled,
  sendBookingConfirmation
};
