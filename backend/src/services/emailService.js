'use strict';

const { getEnv } = require('../config/env');

const BREVO_ENDPOINT = 'https://api.brevo.com/v3/smtp/email';
const TIMEOUT_BREVO_MS = 6000;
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

function obtenerConfigCorreo() {
  let envValidado = {};
  try {
    envValidado = getEnv() || {};
  } catch (_err) {
    envValidado = {};
  }

  const leerEnv = (clave, respaldo = '') =>
    process.env[clave] !== undefined ? process.env[clave] : (envValidado[clave] ?? respaldo);

  const brevoApiKey = String(leerEnv('BREVO_API_KEY', '')).trim();
  const brevoSenderEmail = String(leerEnv('BREVO_SENDER_EMAIL', '')).trim();
  const brevoSenderName = String(leerEnv('BREVO_SENDER_NAME', '')).trim() || 'Solon Capital';
  const tieneResendEnProcess =
    process.env.RESEND_API_KEY !== undefined || process.env.EMAIL_API_KEY !== undefined;
  const resendApiKey = String(
    tieneResendEnProcess
      ? process.env.RESEND_API_KEY || process.env.EMAIL_API_KEY || ''
      : envValidado.RESEND_API_KEY || envValidado.EMAIL_API_KEY || ''
  ).trim();
  const emailFromExplicito = String(leerEnv('EMAIL_FROM', '')).trim();
  const emailFrom =
    emailFromExplicito || (brevoSenderEmail ? `${brevoSenderName} <${brevoSenderEmail}>` : '');

  return {
    brevoApiKey,
    brevoSenderEmail,
    brevoSenderName,
    resendApiKey,
    emailFrom,
  };
}

async function enviarViaBrevo({ para, asunto, html, tipo = 'transaccional' }) {
  const { brevoApiKey, brevoSenderEmail, brevoSenderName } = obtenerConfigCorreo();
  if (!brevoApiKey || !brevoSenderEmail) {
    return { enviado: false, proveedor: 'brevo', motivo: 'BREVO_NO_CONFIGURADO' };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_BREVO_MS);

  try {
    const response = await fetch(BREVO_ENDPOINT, {
      method: 'POST',
      headers: {
        'api-key': brevoApiKey,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        sender: { name: brevoSenderName, email: brevoSenderEmail },
        to: [{ email: para }],
        subject: asunto,
        htmlContent: html,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      console.warn('[EmailService] Rechazo HTTP de proveedor', {
        proveedor: 'brevo',
        tipo,
        status: response.status,
      });
      return {
        enviado: false,
        proveedor: 'brevo',
        status: response.status,
        motivo: 'BREVO_HTTP_ERROR',
      };
    }

    const data = await response.json().catch(() => ({}));
    return {
      enviado: true,
      proveedor: 'brevo',
      id: data?.messageId || data?.id || null,
    };
  } catch (err) {
    const motivo = err?.name === 'AbortError' ? 'BREVO_TIMEOUT' : 'BREVO_RED_ERROR';
    console.warn('[EmailService] Fallo de envio de correo', {
      proveedor: 'brevo',
      tipo,
      motivo,
      error: err?.name || 'Error',
    });
    return { enviado: false, proveedor: 'brevo', motivo };
  } finally {
    clearTimeout(timer);
  }
}

async function enviarViaResend({ para, asunto, html, tipo = 'transaccional' }) {
  const { resendApiKey, emailFrom } = obtenerConfigCorreo();
  if (!resendApiKey || !emailFrom) {
    return { enviado: false, proveedor: 'resend', motivo: 'RESEND_NO_CONFIGURADO' };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_RESEND_MS);

  try {
    const response = await fetch(RESEND_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: emailFrom,
        to: [para],
        subject: asunto,
        html,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      console.warn('[EmailService] Rechazo HTTP de proveedor', {
        proveedor: 'resend',
        tipo,
        status: response.status,
      });
      return {
        enviado: false,
        proveedor: 'resend',
        status: response.status,
        motivo: 'RESEND_HTTP_ERROR',
      };
    }

    const data = await response.json().catch(() => ({}));
    return {
      enviado: true,
      proveedor: 'resend',
      id: data?.id || null,
    };
  } catch (err) {
    const motivo = err?.name === 'AbortError' ? 'RESEND_TIMEOUT' : 'RESEND_RED_ERROR';
    console.warn('[EmailService] Fallo de envio de correo', {
      proveedor: 'resend',
      tipo,
      motivo,
      error: err?.name || 'Error',
    });
    return { enviado: false, proveedor: 'resend', motivo };
  } finally {
    clearTimeout(timer);
  }
}

async function enviarCorreoHtml({ para, asunto, html, tipo = 'transaccional' }) {
  const { brevoApiKey, brevoSenderEmail, resendApiKey, emailFrom } = obtenerConfigCorreo();
  const tieneBrevo = Boolean(brevoApiKey && brevoSenderEmail);
  const tieneResend = Boolean(resendApiKey && emailFrom);

  if (tieneBrevo) {
    const resBrevo = await enviarViaBrevo({ para, asunto, html, tipo });
    if (resBrevo.enviado || !tieneResend) {
      return resBrevo;
    }
    return enviarViaResend({ para, asunto, html, tipo });
  }

  if (tieneResend) {
    return enviarViaResend({ para, asunto, html, tipo });
  }

  return {
    enviado: false,
    proveedor: 'ninguno',
    motivo: 'PROVEEDOR_CORREO_NO_CONFIGURADO',
  };
}

async function enviarCorreoBienvenida(email, nombre) {
  const nombreSeguro = escaparHtml(nombre || 'Usuario');
  const html = envolverHtmlCorreo(
    'Su cuenta en Solón Capital está lista',
    `<h2 style="color: #0F2942; margin-top: 0;">Su cuenta en Solón Capital está lista</h2>
     <p>Hola ${nombreSeguro},</p>
     <p>Su cuenta en <strong>Solón Capital</strong> fue creada correctamente bajo su consentimiento expreso conforme a la Ley N.º 8968 de Costa Rica.</p>
     <p>Desde su panel puede revisar su capacidad real de pago, analizar ofertas comerciales y gestionar sus preferencias de privacidad en cualquier momento.</p>`
  );

  return enviarCorreoHtml({
    para: email,
    asunto: 'Su cuenta en Solón Capital está lista',
    html,
    tipo: 'bienvenida',
  });
}

async function enviarCorreoConfirmacionBaja(email, nombre) {
  const nombreSeguro = escaparHtml(nombre || 'Usuario');
  const html = envolverHtmlCorreo(
    'Confirmación de baja definitiva - Solón Capital',
    `<h2 style="color: #0F2942; margin-top: 0;">Confirmación de eliminación de cuenta</h2>
     <p>Hola ${nombreSeguro},</p>
     <p>Confirmamos que su cuenta y sus datos personales fueron eliminados y anonimizados en <strong>Solón Capital</strong> conforme al derecho de supresión de la Ley N.º 8968.</p>`
  );

  return enviarCorreoHtml({
    para: email,
    asunto: 'Confirmación de baja definitiva - Solón Capital',
    html,
    tipo: 'baja_ley8968',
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
     <p>Si posee obligaciones activas en dólares y recibe ingresos en colones, le recomendamos revisar su capacidad de pago proyectada.</p>`
  );

  return enviarCorreoHtml({
    para: email,
    asunto: 'Alerta de variación cambiaria BCCR - Solón Capital',
    html,
    tipo: 'alerta_cambiaria',
  });
}

async function enviarCorreoRecuperacionPassword({
  para,
  nombre,
  enlaceRecuperacion,
  minutosExpiracion = 30,
}) {
  const nombreSeguro = escaparHtml(nombre || 'Usuario');
  const enlaceSeguro = escaparHtml(enlaceRecuperacion);
  const minutos = Number.isFinite(Number(minutosExpiracion)) ? Number(minutosExpiracion) : 30;
  const html = envolverHtmlCorreo(
    'Restablecer contraseña - Solón Capital',
    `<h2 style="color: #0F2942; margin-top: 0;">Solicitud de restablecimiento de contraseña</h2>
     <p>Hola ${nombreSeguro},</p>
     <p>Recibimos una solicitud para definir una nueva contraseña en su cuenta de <strong>Solón Capital</strong>.</p>
     <p style="margin: 22px 0;">
       <a href="${enlaceSeguro}" style="display: inline-block; background-color: #E0B354; color: #07111F; text-decoration: none; font-weight: 700; padding: 12px 20px; border-radius: 8px; border: 1px solid #C99A3B;">
         Restablecer contraseña
       </a>
     </p>
     <p>Si el botón no abre en su navegador, copie y pegue este enlace:</p>
     <p style="word-break: break-all; font-size: 13px; color: #1B5E8A;">${enlaceSeguro}</p>
     <p>Este enlace vence en <strong>${minutos} minutos</strong> y solo puede utilizarse una vez.</p>
     <p style="font-size: 13px; color: #4B607A;">Si no solicitó este cambio, puede ignorar este mensaje de forma segura; su contraseña actual no será modificada.</p>`
  );

  return enviarCorreoHtml({
    para,
    asunto: 'Restablecer contraseña - Solón Capital',
    html,
    tipo: 'recuperacion_password',
  });
}

module.exports = {
  enviarCorreoHtml,
  enviarViaBrevo,
  enviarViaResend,
  enviarCorreoBienvenida,
  enviarCorreoConfirmacionBaja,
  enviarConfirmacionBaja: enviarCorreoConfirmacionBaja,
  enviarAlertaCambiaria,
  enviarCorreoRecuperacionPassword,
  TIMEOUT_BREVO_MS,
  TIMEOUT_RESEND_MS,
};
