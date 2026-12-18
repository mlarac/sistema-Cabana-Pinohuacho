/**
 * Script de diagnóstico SMTP:
 * Verifica conexión con el servidor SMTP configurado en .env y envía un correo de prueba.
 * Uso:
 *   npm run email:test
 *   npm run email:test -- destinatario@ejemplo.cl
 */
require('dotenv').config();
const emailService = require('../services/emailService');

async function run() {
  const summary = emailService.getSmtpSummary();
  console.log('Configuración SMTP detectada:', summary);

  if (!summary.configured) {
    console.error('Error: SMTP no está configurado en .env (revisa SMTP_HOST, SMTP_PORT, SMTP_USER y SMTP_PASS).');
    process.exit(1);
  }

  console.log('Verificando conexión SMTP...');
  const verify = await emailService.verifySmtpConnection();
  if (!verify.ok) {
    console.error('Fallo de conexión/autenticación SMTP:', verify.reason);
    process.exit(1);
  }
  console.log('Conexión SMTP verificada correctamente.');

  const target = (process.argv[2] || emailService.getAdminNotifyEmail()).trim();
  if (!target) {
    console.error('Error: Indica un destinatario o define ADMIN_NOTIFY_EMAIL en .env.');
    process.exit(1);
  }

  console.log(`Enviando correo de prueba a ${target}...`);
  const result = await emailService.sendMailSafe({
    to: target,
    subject: 'Prueba SMTP - Cabaña Pino Huacho',
    text: '¡Éxito! La configuración SMTP de Cabaña Pino Huacho está enviando correos correctamente.',
    html: '<h2>¡Éxito!</h2><p>La configuración SMTP de <strong>Cabaña Pino Huacho</strong> está enviando correos correctamente.</p>'
  });

  if (!result.sent) {
    console.error('Error enviando correo de prueba:', result.reason);
    process.exit(1);
  }

  console.log('Correo de prueba enviado correctamente. MessageId:', result.messageId);
  process.exit(0);
}

run();
