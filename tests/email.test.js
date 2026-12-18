process.env.NODE_ENV = 'test';

const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const nodemailer = require('nodemailer');
const request = require('supertest');

const app = require('../app');
const { sequelize } = require('../models');
const emailService = require('../services/emailService');

function createCaptureTransporter() {
  const sentMessages = [];
  const inner = nodemailer.createTransport({ jsonTransport: true });

  return {
    sentMessages,
    transporter: {
      async verify() {
        return true;
      },
      async sendMail(options) {
        const info = await inner.sendMail(options);
        sentMessages.push({
          options,
          parsed: JSON.parse(info.message)
        });
        return info;
      }
    }
  };
}

function extractCsrfFromHtml(html) {
  const m = html.match(/name="_csrf"\s+value="([^"]+)"/);
  return m ? m[1] : null;
}

describe('EmailService: Guest Backup & Admin Notifications', () => {
  let capture;
  const origNotify = process.env.ADMIN_NOTIFY_EMAIL;
  const origAdminEmail = process.env.ADMIN_EMAIL;
  const origEmailFrom = process.env.EMAIL_FROM;

  beforeEach(async () => {
    await sequelize.sync({ force: true });
    capture = createCaptureTransporter();
    emailService.setCustomTransporter(capture.transporter);
    process.env.ADMIN_NOTIFY_EMAIL = 'dueno@pinohuacho.cl';
    process.env.EMAIL_FROM = 'reservas@pinohuacho.cl';
  });

  afterEach(() => {
    emailService.resetTransporter();
    if (origNotify === undefined) delete process.env.ADMIN_NOTIFY_EMAIL;
    else process.env.ADMIN_NOTIFY_EMAIL = origNotify;
    if (origAdminEmail === undefined) delete process.env.ADMIN_EMAIL;
    else process.env.ADMIN_EMAIL = origAdminEmail;
    if (origEmailFrom === undefined) delete process.env.EMAIL_FROM;
    else process.env.EMAIL_FROM = origEmailFrom;
  });

  it('sends both guest backup email and admin notification with replyTo, text, HTML and XSS escaping', async () => {
    const reservation = {
      id: 42,
      bookingCode: 'PH-2027-ABCD',
      guestName: 'Ana <script>alert(1)</script> Pérez',
      guestEmail: 'ana@cliente.cl',
      guestPhone: '+56 9 5555 1111',
      checkIn: '2027-11-10',
      checkOut: '2027-11-13',
      guests: 4,
      totalPrice: 150000,
      notes: 'Llegamos tarde <b>gracias</b>'
    };

    const result = await emailService.sendNewReservationNotifications(reservation);

    assert.equal(result.guest.sent, true);
    assert.equal(result.admin.sent, true);
    assert.equal(capture.sentMessages.length, 2);

    const guestMail = capture.sentMessages.find((m) => m.options.to === 'ana@cliente.cl');
    const adminMail = capture.sentMessages.find((m) => m.options.to === 'dueno@pinohuacho.cl');

    assert.ok(guestMail, 'Guest backup email should be sent');
    assert.ok(adminMail, 'Admin notification email should be sent');

    // Validar correo al huésped
    assert.match(guestMail.options.subject, /PH-2027-ABCD/);
    assert.ok(guestMail.options.text.includes('PH-2027-ABCD'));
    assert.ok(guestMail.options.text.includes('10/11/2027'));
    assert.ok(guestMail.options.text.includes('13/11/2027'));
    assert.doesNotMatch(guestMail.options.html, /<script>/);
    assert.match(guestMail.options.html, /&lt;script&gt;/);
    assert.ok(guestMail.options.replyTo, 'Guest email should include replyTo');

    // Validar correo al admin
    assert.equal(adminMail.options.replyTo, 'ana@cliente.cl');
    assert.match(adminMail.options.subject, /PH-2027-ABCD/);
    assert.ok(adminMail.options.text.includes('+56 9 5555 1111'));
    assert.ok(adminMail.options.html.includes('ana@cliente.cl'));
    assert.doesNotMatch(adminMail.options.html, /<script>/);
  });

  it('falls back to ADMIN_EMAIL when ADMIN_NOTIFY_EMAIL is empty', async () => {
    delete process.env.ADMIN_NOTIFY_EMAIL;
    process.env.ADMIN_EMAIL = 'admin-fallback@pinohuacho.cl';

    const res = await emailService.sendAdminNewReservationEmail({
      id: 7,
      bookingCode: 'PH-2027-7777',
      guestName: 'Luis',
      guestEmail: 'luis@example.com',
      guestPhone: '+56 9 2222 3333',
      checkIn: '2027-11-20',
      checkOut: '2027-11-22',
      guests: 2,
      totalPrice: 100000,
      notes: null
    });

    assert.equal(res.sent, true);
    assert.equal(capture.sentMessages[0].options.to, 'admin-fallback@pinohuacho.cl');
  });

  it('triggers both guest and admin emails during full HTTP POST /reservar flow', async () => {
    const agent = request.agent(app);
    const getForm = await agent.get('/reservar');
    const csrf = extractCsrfFromHtml(getForm.text);

    const postRes = await agent.post('/reservar').type('form').send({
      _csrf: csrf,
      guestName: 'Camila Rojas',
      guestEmail: 'camila@viajera.cl',
      guestPhone: '+56 9 4444 5555',
      checkIn: '2027-12-01',
      checkOut: '2027-12-03',
      guests: 3,
      notes: 'Cuna si es posible'
    });

    assert.equal(postRes.status, 201);
    assert.match(postRes.text, /Te enviamos un correo con el respaldo de tu solicitud/);
    assert.equal(capture.sentMessages.length, 2);

    const recipients = capture.sentMessages.map((m) => m.options.to).sort();
    assert.deepEqual(recipients, ['camila@viajera.cl', 'dueno@pinohuacho.cl']);
  });
});
