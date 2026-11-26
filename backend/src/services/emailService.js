'use strict';

const { getEnv } = require('../config/env');
const { enmascararPii } = require('../utils/piiMasker');

const RESEND_ENDPOINT = 'https://api.resend.com/emails';
const TIMEOUT_RESEND_MS = 4000;

function escaparHtml(texto) {
  return String(texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function enviarCorreoResend({ to, subject, html }) {
  const apiKey = process.env.EMAIL_API_KEY;
  if (!apiKey) {
    return { enviado: false, motivo: 'EMAIL_API_KEY_NO_CONFIGURADA' };
  }

  let env;
  try {
    env = getEnv();
  } catch (err) {
    return { enviado: false, motivo: 'ENTORNO_NO_VALIDADO' };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_RESEND_MS);

  try {
    const response = await fetch(RESEND_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.EMAIL_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: env.EMAIL_FROM,
        to: [to],
        subject,
        html,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      return { enviado: false, status: response.status, motivo: 'RESEND_HTTP_ERROR' };
    }

    const data = await response.json();
    return { enviado: true, id: data?.id || null };
  } catch (err) {
    const motivo = err?.name === 'AbortError' ? 'RESEND_TIMEOUT' : 'RESEND_RED_ERROR';
    console.warn('[EmailService] Envio diferido no completado:', enmascararPii(err?.message || motivo));
    return { enviado: false, motivo };
  } finally {
    clearTimeout(timer);
  }
}

async function enviarCorreoBienvenida(email, nombre) {
  const nombreSeguro = escaparHtml(nombre || 'Usuario');
  const html = `
    <div style="font-family: Inter, Arial, sans-serif; color: #0F2942; max-width: 560px; margin: 0 auto;">
      <h2 style="color: #0F2942;">Bienvenido a Solon Capital</h2>
      <p>Hola ${nombreSeguro},</p>
      <p>Tu cuenta en <strong>Solon Capital</strong> fue creada correctamente bajo tu consentimiento expreso conforme a la Ley N.º 8968 de Costa Rica.</p>
      <p>Puedes revisar tu capacidad real de pago, analizar cuotas y gestionar tus preferencias de privacidad en cualquier momento.</p>
    </div>
  `;

  return enviarCorreoResend({
    to: email,
    subject: 'Bienvenido a Solon Capital',
    html,
  });
}

async function enviarCorreoConfirmacionBaja(email, nombre) {
  const nombreSeguro = escaparHtml(nombre || 'Usuario');
  const html = `
    <div style="font-family: Inter, Arial, sans-serif; color: #0F2942; max-width: 560px; margin: 0 auto;">
      <h2 style="color: #0F2942;">Confirmacion de eliminacion de cuenta</h2>
      <p>Hola ${nombreSeguro},</p>
      <p>Confirmamos que tu cuenta y tus datos personales fueron eliminados y anonimizados en <strong>Solon Capital</strong> conforme al derecho de supresion de la Ley N.º 8968.</p>
    </div>
  `;

  return enviarCorreoResend({
    to: email,
    subject: 'Confirmacion de baja definitiva - Solon Capital',
    html,
  });
}

async function enviarAlertaCambiaria(email, nombre, { fecha, compra_usd, venta_usd, variacion_pct }) {
  const nombreSeguro = escaparHtml(nombre || 'Usuario');
  const fechaSegura = escaparHtml(fecha);
  const html = `
    <div style="font-family: Inter, Arial, sans-serif; color: #0F2942; max-width: 560px; margin: 0 auto;">
      <h2 style="color: #0F2942;">Alerta cambiaria BCCR - Solon Capital</h2>
      <p>Hola ${nombreSeguro},</p>
      <p>El tipo de cambio de venta del dolar (USD) registrado por el BCCR el <strong>${fechaSegura}</strong> presento una variacion de <strong>${Number(variacion_pct)}%</strong>.</p>
      <p>Compra USD: <strong>${Number(compra_usd)} CRC</strong> | Venta USD: <strong>${Number(venta_usd)} CRC</strong>.</p>
      <p>Si posees obligaciones activas en dolares y recibes ingresos en colones, te recomendamos revisar tu capacidad de pago proyectada.</p>
    </div>
  `;

  return enviarCorreoResend({
    to: email,
    subject: 'Alerta de variacion cambiaria BCCR - Solon Capital',
    html,
  });
}

module.exports = {
  enviarCorreoBienvenida,
  enviarCorreoConfirmacionBaja,
  enviarAlertaCambiaria,
  TIMEOUT_RESEND_MS,
};
