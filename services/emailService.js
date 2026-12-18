const nodemailer = require('nodemailer');
const cabin = require('../config/cabin');
const { formatCLDate, formatCLP } = require('./dateUtils');

let cachedTransporter = null;
let customTransporterOverride = null;

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getSmtpUser() {
  return (process.env.SMTP_USER || process.env.EMAIL_USER || '').trim();
}

function getSmtpPass() {
  return process.env.SMTP_PASS || process.env.EMAIL_PASS || '';
}

function getAdminNotifyEmail() {
  const candidates = [
    process.env.ADMIN_NOTIFY_EMAIL,
    process.env.ADMIN_EMAIL,
    process.env.SMTP_USER,
    process.env.EMAIL_USER,
    cabin.contact.notifyEmail
  ];

  for (const candidate of candidates) {
    const clean = String(candidate || '').trim();
    if (clean && !clean.includes('your-email') && !clean.includes('tu-email')) {
      return clean;
    }
  }
  return '';
}

function getFromAddress() {
  const fromEmail = (process.env.EMAIL_FROM || getSmtpUser() || cabin.contact.email).trim();
  return fromEmail.includes('<') ? fromEmail : `"${cabin.name}" <${fromEmail}>`;
}

function getReplyToAddress() {
  return (process.env.CABIN_EMAIL || cabin.contact.email || getAdminNotifyEmail() || '').trim();
}

function isEmailConfigured() {
  if (customTransporterOverride) return true;
  const user = getSmtpUser();
  const pass = getSmtpPass();
  return Boolean(
    process.env.NODE_ENV !== 'test' &&
    user &&
    pass &&
    !user.includes('your-email') &&
    !user.includes('tu-email')
  );
}

function getSmtpSummary() {
  const host = (process.env.SMTP_HOST || '').trim();
  const port = parseInt(process.env.SMTP_PORT, 10) || (host ? 587 : 465);
  const secure =
    process.env.SMTP_SECURE !== undefined
      ? process.env.SMTP_SECURE === 'true'
      : port === 465;

  return {
    mode: host ? 'custom-smtp' : 'gmail-service',
    host: host || 'smtp.gmail.com',
    port,
    secure,
    user: getSmtpUser() || '(no configurado)',
    from: getFromAddress(),
    adminNotifyEmail: getAdminNotifyEmail() || '(no configurado)',
    configured: isEmailConfigured()
  };
}

function getTransporter() {
  if (customTransporterOverride) {
    return customTransporterOverride;
  }

  if (!cachedTransporter) {
    const user = getSmtpUser();
    const pass = getSmtpPass();
    const host = (process.env.SMTP_HOST || '').trim();

    if (host) {
      const port = parseInt(process.env.SMTP_PORT, 10) || 587;
      const secure =
        process.env.SMTP_SECURE !== undefined
          ? process.env.SMTP_SECURE === 'true'
          : port === 465;

      cachedTransporter = nodemailer.createTransport({
        host,
        port,
        secure,
        auth: { user, pass },
        ...(process.env.SMTP_REJECT_UNAUTHORIZED === 'false'
          ? { tls: { rejectUnauthorized: false } }
          : {})
      });
    } else {
      cachedTransporter = nodemailer.createTransport({
        service: 'gmail',
        auth: { user, pass }
      });
    }
  }
  return cachedTransporter;
}

function setCustomTransporter(transporter) {
  customTransporterOverride = transporter;
}

function resetTransporter() {
  cachedTransporter = null;
  customTransporterOverride = null;
}

async function verifySmtpConnection() {
  if (!isEmailConfigured()) {
    return { ok: false, reason: 'SMTP/Email no configurado en .env' };
  }
  try {
    await getTransporter().verify();
    return { ok: true };
  } catch (error) {
    return { ok: false, reason: error.message };
  }
}

async function sendMailSafe(mailOptions) {
  if (!isEmailConfigured()) {
    if (process.env.NODE_ENV !== 'test') {
      console.warn(
        `[Email] Envío omitido hacia "${mailOptions.to}": SMTP no configurado (revisa SMTP_HOST, SMTP_USER y SMTP_PASS en .env).`
      );
    }
    return { sent: false, reason: 'email_not_configured' };
  }

  try {
    const info = await getTransporter().sendMail({
      from: getFromAddress(),
      ...mailOptions
    });
    return { sent: true, messageId: info?.messageId || null };
  } catch (error) {
    console.error(`[Email] Error enviando correo a "${mailOptions.to}":`, error.message);
    return { sent: false, reason: error.message };
  }
}

async function sendReservationReceivedEmail(reservation) {
  const code = reservation.bookingCode || `#${reservation.id}`;
  const safeName = escapeHtml(reservation.guestName);
  const safeCode = escapeHtml(code);
  const checkInStr = formatCLDate(reservation.checkIn);
  const checkOutStr = formatCLDate(reservation.checkOut);
  const totalStr = formatCLP(reservation.totalPrice);
  const lookupUrl = `${cabin.siteUrl}/consultar-reserva?code=${encodeURIComponent(code)}`;
  const safeNotes = reservation.notes
    ? `<p><strong>Notas:</strong> ${escapeHtml(reservation.notes)}</p>`
    : '';

  const text = [
    `¡Recibimos tu solicitud de reserva en ${cabin.name}!`,
    '',
    `Estimado/a ${reservation.guestName},`,
    'Tu solicitud quedó registrada en estado: Pendiente de Confirmación.',
    '',
    `Código de reserva: ${code}`,
    `Entrada: ${checkInStr} (${cabin.checkInTime})`,
    `Salida: ${checkOutStr} (${cabin.checkOutTime})`,
    `Huéspedes: ${reservation.guests}`,
    `Total estimado: ${totalStr} CLP`,
    reservation.notes ? `Notas: ${reservation.notes}` : '',
    '',
    `Consulta el estado de tu reserva aquí: ${lookupUrl}`,
    `Contacto: ${cabin.contact.phone} | ${cabin.contact.email}`,
    '',
    `Equipo ${cabin.name}`
  ]
    .filter(Boolean)
    .join('\n');

  return sendMailSafe({
    to: reservation.guestEmail,
    replyTo: getReplyToAddress() || undefined,
    subject: `Solicitud de Reserva Recibida (${code}) - ${cabin.name}`,
    text,
    html: `
      <h2>¡Recibimos tu solicitud de reserva!</h2>
      <p>Estimado/a ${safeName},</p>
      <p>Hemos registrado tu solicitud de reserva en <strong>${escapeHtml(cabin.name)}</strong> con estado <strong>Pendiente de Confirmación</strong>.</p>
      <h3>Detalles de la Solicitud:</h3>
      <ul>
        <li><strong>Código de reserva:</strong> ${safeCode}</li>
        <li><strong>Fecha de entrada:</strong> ${checkInStr} (${cabin.checkInTime})</li>
        <li><strong>Fecha de salida:</strong> ${checkOutStr} (${cabin.checkOutTime})</li>
        <li><strong>Huéspedes:</strong> ${reservation.guests}</li>
        <li><strong>Total estimado:</strong> ${totalStr} CLP</li>
      </ul>
      ${safeNotes}
      <p>Nos pondremos en contacto contigo para coordinar el abono y confirmar definitivamente tu estadía.</p>
      <p>Puedes consultar el estado de tu reserva en: <a href="${escapeHtml(lookupUrl)}">${escapeHtml(lookupUrl)}</a></p>
      <p>Saludos cordiales,<br>Equipo ${escapeHtml(cabin.name)}<br>${escapeHtml(cabin.contact.phone)}</p>
    `
  });
}

async function sendAdminNewReservationEmail(reservation) {
  const adminTo = getAdminNotifyEmail();
  if (!adminTo) {
    if (process.env.NODE_ENV !== 'test') {
      console.warn('[Email] No hay correo administrador configurado (define ADMIN_NOTIFY_EMAIL o ADMIN_EMAIL en .env).');
    }
    return { sent: false, reason: 'no_admin_email' };
  }

  const code = reservation.bookingCode || `#${reservation.id}`;
  const safeName = escapeHtml(reservation.guestName);
  const safeEmail = escapeHtml(reservation.guestEmail);
  const safePhone = escapeHtml(reservation.guestPhone);
  const safeCode = escapeHtml(code);
  const safeNotes = escapeHtml(reservation.notes || 'Sin notas');
  const checkInStr = formatCLDate(reservation.checkIn);
  const checkOutStr = formatCLDate(reservation.checkOut);
  const totalStr = formatCLP(reservation.totalPrice);
  const adminPanelUrl = `${cabin.siteUrl}/admin/reservas`;

  const text = [
    `Nueva solicitud de reserva pendiente en ${cabin.name}`,
    '',
    `Código: ${code}`,
    `Huésped: ${reservation.guestName}`,
    `Email: ${reservation.guestEmail}`,
    `Teléfono: ${reservation.guestPhone}`,
    `Fechas: ${checkInStr} al ${checkOutStr}`,
    `Huéspedes: ${reservation.guests}`,
    `Total estimado: ${totalStr} CLP`,
    `Notas: ${reservation.notes || 'Sin notas'}`,
    '',
    `Gestionar reserva: ${adminPanelUrl}`
  ].join('\n');

  return sendMailSafe({
    to: adminTo,
    replyTo: reservation.guestEmail,
    subject: `[Nueva Solicitud ${code}] ${reservation.guestName} (${checkInStr} - ${checkOutStr})`,
    text,
    html: `
      <h2>Nueva solicitud de reserva pendiente</h2>
      <ul>
        <li><strong>Código:</strong> ${safeCode}</li>
        <li><strong>Huésped:</strong> ${safeName}</li>
        <li><strong>Email:</strong> ${safeEmail}</li>
        <li><strong>Teléfono:</strong> ${safePhone}</li>
        <li><strong>Fechas:</strong> ${checkInStr} al ${checkOutStr}</li>
        <li><strong>Huéspedes:</strong> ${reservation.guests}</li>
        <li><strong>Total estimado:</strong> ${totalStr} CLP</li>
        <li><strong>Notas:</strong> ${safeNotes}</li>
      </ul>
      <p>Ingresa al panel para confirmar o gestionar esta reserva: <a href="${escapeHtml(adminPanelUrl)}">${escapeHtml(adminPanelUrl)}</a></p>
      <p><small>Tip: Puedes responder directamente a este correo para escribirle al huésped.</small></p>
    `
  });
}

async function sendNewReservationNotifications(reservation) {
  const [guest, admin] = await Promise.all([
    sendReservationReceivedEmail(reservation),
    sendAdminNewReservationEmail(reservation)
  ]);

  if (process.env.NODE_ENV !== 'test') {
    const code = reservation.bookingCode || `#${reservation.id}`;
    if (!guest.sent) {
      console.warn(`[Email] Falló respaldo al huésped (${reservation.guestEmail}) para ${code}: ${guest.reason}`);
    }
    if (!admin.sent) {
      console.warn(`[Email] Falló aviso al admin para ${code}: ${admin.reason}`);
    }
  }

  return { guest, admin };
}

async function sendReservationConfirmedEmail(reservation) {
  const code = reservation.bookingCode || `#${reservation.id}`;
  const safeName = escapeHtml(reservation.guestName);
  const safeCode = escapeHtml(code);
  const checkInStr = formatCLDate(reservation.checkIn);
  const checkOutStr = formatCLDate(reservation.checkOut);
  const totalStr = formatCLP(reservation.totalPrice);

  const text = [
    `¡Tu reserva ${code} en ${cabin.name} está CONFIRMADA!`,
    '',
    `Estimado/a ${reservation.guestName},`,
    `Entrada: ${checkInStr} desde las ${cabin.checkInTime}`,
    `Salida: ${checkOutStr} hasta las ${cabin.checkOutTime}`,
    `Huéspedes: ${reservation.guests}`,
    `Total: ${totalStr} CLP`,
    '',
    `¡Te esperamos en ${cabin.location}!`,
    `Contacto: ${cabin.contact.phone}`
  ].join('\n');

  return sendMailSafe({
    to: reservation.guestEmail,
    replyTo: getReplyToAddress() || undefined,
    subject: `¡Reserva Confirmada! (${code}) - ${cabin.name}`,
    text,
    html: `
      <h2>¡Tu reserva ha sido confirmada!</h2>
      <p>Estimado/a ${safeName},</p>
      <p>Te confirmamos que tu reserva <strong>${safeCode}</strong> en <strong>${escapeHtml(cabin.name)}</strong> está <strong>CONFIRMADA</strong>.</p>
      <ul>
        <li><strong>Entrada:</strong> ${checkInStr} desde las ${cabin.checkInTime}</li>
        <li><strong>Salida:</strong> ${checkOutStr} hasta las ${cabin.checkOutTime}</li>
        <li><strong>Huéspedes:</strong> ${reservation.guests}</li>
        <li><strong>Total:</strong> ${totalStr} CLP</li>
      </ul>
      <p>¡Te esperamos en ${escapeHtml(cabin.location)}!</p>
    `
  });
}

async function sendReservationCancelledEmail(reservation) {
  const code = reservation.bookingCode || `#${reservation.id}`;
  const safeName = escapeHtml(reservation.guestName);
  const safeCode = escapeHtml(code);
  const checkInStr = formatCLDate(reservation.checkIn);
  const checkOutStr = formatCLDate(reservation.checkOut);

  const text = [
    `Reserva Cancelada (${code}) - ${cabin.name}`,
    '',
    `Estimado/a ${reservation.guestName},`,
    `Te informamos que la reserva ${code} (${checkInStr} al ${checkOutStr}) ha sido cancelada.`,
    `Si deseas reprogramar o tienes consultas, contáctanos al ${cabin.contact.phone}.`
  ].join('\n');

  return sendMailSafe({
    to: reservation.guestEmail,
    replyTo: getReplyToAddress() || undefined,
    subject: `Reserva Cancelada (${code}) - ${cabin.name}`,
    text,
    html: `
      <h2>Reserva Cancelada</h2>
      <p>Estimado/a ${safeName},</p>
      <p>Te informamos que la reserva <strong>${safeCode}</strong> (${checkInStr} al ${checkOutStr}) ha sido cancelada.</p>
      <p>Si crees que se trata de un error o deseas reprogramar, contáctanos al ${escapeHtml(cabin.contact.phone)}.</p>
    `
  });
}

module.exports = {
  escapeHtml,
  getAdminNotifyEmail,
  getSmtpSummary,
  isEmailConfigured,
  verifySmtpConnection,
  setCustomTransporter,
  resetTransporter,
  sendMailSafe,
  sendReservationReceivedEmail,
  sendAdminNewReservationEmail,
  sendNewReservationNotifications,
  sendReservationConfirmedEmail,
  sendReservationCancelledEmail
};
