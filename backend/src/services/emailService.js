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

function envolverHtmlCorreo(titulo, contenidoHtml) {
  const tituloSeguro = escaparHtml(titulo);
  return `<!DOCTYPE html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${tituloSeguro}</title>
  </head>
  <body style="margin: 0; padding: 24px; background-color: #F4F6F9; font-family: Inter, Arial, sans-serif; color: #0F2942;">
    <div style="background-color: #FFFFFF; border: 1px solid #D9E2EC; border-radius: 10px; max-width: 560px; margin: 0 auto; padding: 24px;">
      ${contenidoHtml}
    </div>
  </body>
</html>`;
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
  const html = envolverHtmlCorreo(
    'Bienvenido a Solón Capital',
    `<h2 style="color: #0F2942; margin-top: 0;">Bienvenido a Solón Capital</h2>
     <p>Hola ${nombreSeguro},</p>
     <p>Tu cuenta en <strong>Solón Capital</strong> fue creada correctamente bajo tu consentimiento expreso conforme a la Ley N.º 8968 de Costa Rica.</p>
     <p>Puedes revisar tu capacidad real de pago, analizar cuotas y gestionar tus preferencias de privacidad en cualquier momento.</p>`
  );

  return enviarCorreoResend({
    to: email,
    subject: 'Bienvenido a Solón Capital',
    html,
  });
}

async function enviarCorreoConfirmacionBaja(email, nombre) {
  const nombreSeguro = escaparHtml(nombre || 'Usuario');
  const html = envolverHtmlCorreo(
    'Confirmación de baja definitiva - Solón Capital',
    `<h2 style="color: #0F2942; margin-top: 0;">Confirmación de eliminación de cuenta</h2>
     <p>Hola ${nombreSeguro},</p>
     <p>Confirmamos que tu cuenta y tus datos personales fueron eliminados y anonimizados en <strong>Solón Capital</strong> conforme al derecho de supresión de la Ley N.º 8968.</p>`
  );

  return enviarCorreoResend({
    to: email,
    subject: 'Confirmación de baja definitiva - Solón Capital',
    html,
  });
}

async function enviarAlertaCambiaria(email, nombre, { fecha, compra_usd, venta_usd, variacion_pct }) {
  const nombreSeguro = escaparHtml(nombre || 'Usuario');
  const fechaSegura = escaparHtml(fecha);
  const compraFormateada = Number.isFinite(Number(compra_usd)) ? Number(compra_usd).toFixed(2) : '0.00';
  const ventaFormateada = Number.isFinite(Number(venta_usd)) ? Number(venta_usd).toFixed(2) : '0.00';
  const variacionFormateada = Number.isFinite(Number(variacion_pct)) ? Number(variacion_pct).toFixed(2) : '0.00';

  const html = envolverHtmlCorreo(
    'Alerta de variación cambiaria BCCR - Solón Capital',
    `<h2 style="color: #0F2942; margin-top: 0;">Alerta cambiaria BCCR - Solón Capital</h2>
     <p>Hola ${nombreSeguro},</p>
     <p>El tipo de cambio de venta del dólar (USD) registrado por el BCCR el <strong>${fechaSegura}</strong> presentó una variación de <strong>${variacionFormateada}%</strong>.</p>
     <p>Compra USD: <strong>${compraFormateada} CRC</strong> | Venta USD: <strong>${ventaFormateada} CRC</strong>.</p>
     <p>Si posees obligaciones activas en dólares y recibes ingresos en colones, te recomendamos revisar tu capacidad de pago proyectada.</p>`
  );

  return enviarCorreoResend({
    to: email,
    subject: 'Alerta de variación cambiaria BCCR - Solón Capital',
    html,
  });
}

module.exports = {
  enviarCorreoBienvenida,
  enviarCorreoConfirmacionBaja,
  enviarAlertaCambiaria,
  TIMEOUT_RESEND_MS,
};
