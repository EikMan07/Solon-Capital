'use strict';

const { getEnv } = require('../config/env');

const BREVO_ENDPOINT = 'https://api.brevo.com/v3/smtp/email';
const TIMEOUT_BREVO_MS = 6000;
const RESEND_ENDPOINT = 'https://api.resend.com/emails';
const TIMEOUT_RESEND_MS = 4000;
const URL_FRONTEND_RESPALDO = 'https://solon-capital.vercel.app';

function escaparHtml(texto) {
  return String(texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizarUrlHttp(candidato) {
  const limpio = String(candidato ?? '').trim();
  if (!limpio) return '';
  try {
    const parsed = new URL(limpio);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return '';
    }
    return limpio.replace(/\/+$/, '');
  } catch (_err) {
    return '';
  }
}

function resolverUrlFrontendBase() {
  let envValidado = {};
  try {
    envValidado = getEnv() || {};
  } catch (_err) {
    envValidado = {};
  }

  const leerEnv = (clave) =>
    process.env[clave] !== undefined ? process.env[clave] : envValidado[clave];

  const frontendUrl = normalizarUrlHttp(leerEnv('FRONTEND_URL'));
  if (frontendUrl) {
    return frontendUrl;
  }

  const corsOrigin = String(leerEnv('CORS_ORIGIN') ?? '');
  if (corsOrigin) {
    for (const item of corsOrigin.split(',')) {
      const urlCors = normalizarUrlHttp(item);
      if (urlCors) {
        return urlCors;
      }
    }
  }

  return URL_FRONTEND_RESPALDO;
}

function construirSaludoFormal(nombre) {
  const limpio = String(nombre ?? '').trim();
  if (!limpio) {
    return 'Hola:';
  }
  return `Hola, ${escaparHtml(limpio)}:`;
}

function construirPlantillaSolon({
  preheader = '',
  categoria = 'NOTIFICACIÓN OFICIAL',
  titulo = 'Solón Capital',
  saludo = 'Hola:',
  contenidoHtml = '',
  ctaTexto = '',
  ctaUrl = '',
  notaSeguridadHtml = '',
  colorNota = '#E0B354',
}) {
  const tituloSeguro = escaparHtml(titulo);
  const preheaderSeguro = escaparHtml(preheader);
  const categoriaSegura = escaparHtml(categoria);
  const urlPlataforma = escaparHtml(resolverUrlFrontendBase());
  const ctaTextoSeguro = String(ctaTexto || '').trim() ? escaparHtml(ctaTexto) : '';
  const ctaUrlSegura = normalizarUrlHttp(ctaUrl) ? escaparUrlAtributo(ctaUrl) : '';
  const colorBordeNota = colorNota === '#1B5E8A' ? '#1B5E8A' : '#E0B354';

  const bloquePreheader = preheaderSeguro
    ? `<div style="display: none; max-height: 0; max-width: 0; opacity: 0; overflow: hidden; mso-hide: all; font-size: 1px; line-height: 1px; color: #F4F6F9;">${preheaderSeguro}</div>`
    : '';

  const bloqueCta =
    ctaTextoSeguro && ctaUrlSegura
      ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin: 24px 0 20px 0;">
           <tr>
             <td align="center" bgcolor="#E0B354" style="background-color: #E0B354; border-radius: 8px; border: 1px solid #C99A3B;">
               <a href="${ctaUrlSegura}" target="_blank" rel="noopener noreferrer" style="display: inline-block; padding: 13px 26px; font-family: Inter, Arial, sans-serif; font-size: 14px; font-weight: 700; color: #07111F; text-decoration: none; border-radius: 8px; background-color: #E0B354;">
                 ${ctaTextoSeguro}
               </a>
             </td>
           </tr>
         </table>`
      : '';

  const bloqueNota = notaSeguridadHtml
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top: 20px;">
         <tr>
           <td bgcolor="#F8FAFC" style="background-color: #F8FAFC; border-left: 4px solid ${colorBordeNota}; padding: 14px 16px; border-radius: 0 8px 8px 0; font-family: Inter, Arial, sans-serif; font-size: 13px; line-height: 1.55; color: #334E68;">
             ${notaSeguridadHtml}
           </td>
         </tr>
       </table>`
    : '';

  return `<!DOCTYPE html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${tituloSeguro}</title>
  </head>
  <body style="margin: 0; padding: 0; background-color: #F4F6F9; font-family: Inter, Arial, sans-serif; color: #0F2942;">
    ${bloquePreheader}
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#F4F6F9" style="background-color: #F4F6F9; width: 100%; border-collapse: collapse;">
      <tr>
        <td align="center" style="padding: 28px 16px;">
          <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" bgcolor="#FFFFFF" style="width: 100%; max-width: 600px; background-color: #FFFFFF; border: 1px solid #D8E1EB; border-radius: 14px; border-collapse: separate; overflow: hidden;">
            <tr>
              <td height="4" bgcolor="#E0B354" style="height: 4px; background-color: #E0B354; font-size: 0; line-height: 0;">&nbsp;</td>
            </tr>
            <tr>
              <td bgcolor="#0F2942" style="background-color: #0F2942; padding: 20px 28px; border-bottom: 1px solid #0B1A2D;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse: collapse;">
                  <tr>
                    <td width="44" valign="middle" style="width: 44px; padding-right: 14px;">
                      <table role="presentation" width="42" cellpadding="0" cellspacing="0" border="0" style="border-collapse: collapse;">
                        <tr>
                          <td width="42" height="42" align="center" valign="middle" bgcolor="#163656" style="width: 42px; height: 42px; background-color: #163656; border: 1px solid #E0B354; border-radius: 10px; font-family: Inter, Arial, sans-serif; font-size: 15px; font-weight: 700; letter-spacing: 0.06em; color: #E0B354; text-align: center;">
                            SC
                          </td>
                        </tr>
                      </table>
                    </td>
                    <td valign="middle" style="font-family: Inter, Arial, sans-serif;">
                      <div style="font-size: 15px; font-weight: 700; letter-spacing: 0.1em; color: #F4F6F9; line-height: 1.2;">
                        SOLÓN CAPITAL
                      </div>
                      <div style="font-size: 12px; color: #B8C7D9; margin-top: 3px; line-height: 1.3;">
                        Defensa financiera y transparencia en Costa Rica
                      </div>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td bgcolor="#FFFFFF" style="background-color: #FFFFFF; padding: 28px 28px 24px 28px; font-family: Inter, Arial, sans-serif; color: #0F2942;">
                <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 14px;">
                  <tr>
                    <td bgcolor="#EEF3F8" style="background-color: #EEF3F8; border: 1px solid #D8E1EB; border-radius: 999px; padding: 4px 12px; font-family: Inter, Arial, sans-serif; font-size: 11px; font-weight: 700; letter-spacing: 0.08em; color: #1B5E8A;">
                      ${categoriaSegura}
                    </td>
                  </tr>
                </table>
                <h1 style="margin: 0 0 16px 0; font-family: Inter, Arial, sans-serif; font-size: 22px; line-height: 1.3; font-weight: 700; color: #0F2942;">
                  ${tituloSeguro}
                </h1>
                <p style="margin: 0 0 14px 0; font-size: 15px; line-height: 1.6; font-weight: 600; color: #0F2942;">
                  ${saludo}
                </p>
                ${contenidoHtml}
                ${bloqueCta}
                ${bloqueNota}
              </td>
            </tr>
            <tr>
              <td bgcolor="#F8FAFC" style="background-color: #F8FAFC; border-top: 1px solid #E2E8F0; padding: 18px 28px; font-family: Inter, Arial, sans-serif; font-size: 12px; line-height: 1.6; color: #4B607A;">
                <p style="margin: 0 0 6px 0;">
                  Mensaje automático transaccional emitido por
                  <a href="${urlPlataforma}" target="_blank" rel="noopener noreferrer" style="color: #1B5E8A; font-weight: 700; text-decoration: none;">Solón Capital</a>.
                </p>
                <p style="margin: 0;">
                  Protección de datos personales conforme a la Ley N.º 8968 de la República de Costa Rica.
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function escaparUrlAtributo(url) {
  return escaparHtml(String(url ?? '').trim());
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
  const urlBase = resolverUrlFrontendBase();
  const saludo = construirSaludoFormal(nombre);
  const titulo = 'Su cuenta en Solón Capital está lista';

  const contenidoHtml = `
    <p style="margin: 0 0 16px 0; font-size: 14px; line-height: 1.6; color: #243B53;">
      Su cuenta en <strong>Solón Capital</strong> fue creada correctamente bajo su consentimiento expreso conforme a la Ley N.º 8968 de Costa Rica.
    </p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#F8FAFC" style="background-color: #F8FAFC; border: 1px solid #D8E1EB; border-radius: 10px; border-collapse: separate; margin: 16px 0 4px 0;">
      <tr>
        <td style="padding: 16px 18px;">
          <div style="font-size: 12px; font-weight: 700; letter-spacing: 0.06em; color: #0F2942; margin-bottom: 12px;">
            PRIMEROS PASOS RECOMENDADOS
          </div>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse: collapse;">
            <tr>
              <td width="34" valign="top" style="padding: 0 10px 10px 0;">
                <span style="display: inline-block; background-color: #0F2942; color: #E0B354; font-weight: 700; font-size: 12px; padding: 4px 8px; border-radius: 6px;">01</span>
              </td>
              <td valign="top" style="padding: 2px 0 10px 0; font-size: 13px; line-height: 1.5; color: #243B53;">
                Configure su ingreso neto mensual y obligaciones vigentes en Finanzas y privacidad.
              </td>
            </tr>
            <tr>
              <td width="34" valign="top" style="padding: 0 10px 10px 0;">
                <span style="display: inline-block; background-color: #0F2942; color: #E0B354; font-weight: 700; font-size: 12px; padding: 4px 8px; border-radius: 6px;">02</span>
              </td>
              <td valign="top" style="padding: 2px 0 10px 0; font-size: 13px; line-height: 1.5; color: #243B53;">
                Escanee una etiqueta comercial o ingrese una oferta para conocer el costo total y la tasa real.
              </td>
            </tr>
            <tr>
              <td width="34" valign="top" style="padding: 0 10px 0 0;">
                <span style="display: inline-block; background-color: #0F2942; color: #E0B354; font-weight: 700; font-size: 12px; padding: 4px 8px; border-radius: 6px;">03</span>
              </td>
              <td valign="top" style="padding: 2px 0 0 0; font-size: 13px; line-height: 1.5; color: #243B53;">
                Consulte al Asistente financiero y al Consejero normativo antes de firmar un crédito.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>`;

  const html = construirPlantillaSolon({
    preheader: 'Su espacio de análisis financiero y protección al consumidor en Costa Rica ya se encuentra activo.',
    categoria: 'ALTA DE CUENTA',
    titulo,
    saludo,
    contenidoHtml,
    ctaTexto: 'Ingresar a mi panel',
    ctaUrl: `${urlBase}/panel`,
    notaSeguridadHtml:
      '<strong>Privacidad garantizada:</strong> las imágenes de etiquetas se procesan únicamente en memoria volátil sin almacenamiento en disco y usted conserva control total de su cuenta desde Mi perfil.',
    colorNota: '#1B5E8A',
  });

  return enviarCorreoHtml({
    para: email,
    asunto: titulo,
    html,
    tipo: 'bienvenida',
  });
}

async function enviarCorreoConfirmacionBaja(email, nombre, detalle = {}) {
  const saludo = construirSaludoFormal(nombre);
  const titulo = 'Confirmación de eliminación de cuenta en Solón Capital';
  const fechaTexto =
    detalle && detalle.fecha !== undefined && detalle.fecha !== null && String(detalle.fecha).trim() !== ''
      ? escaparHtml(String(detalle.fecha).trim())
      : '';
  const solicitudTexto =
    detalle &&
    detalle.solicitudId !== undefined &&
    detalle.solicitudId !== null &&
    String(detalle.solicitudId).trim() !== ''
      ? escaparHtml(String(detalle.solicitudId).trim())
      : '';

  const filasOpcionales = `${
    solicitudTexto
      ? `<tr>
           <td style="padding: 8px 0; border-top: 1px solid #E2E8F0; font-size: 13px; color: #4B607A; width: 38%;"><strong>Referencia</strong></td>
           <td style="padding: 8px 0; border-top: 1px solid #E2E8F0; font-size: 13px; color: #0F2942; font-family: 'Courier New', monospace;">#${solicitudTexto}</td>
         </tr>`
      : ''
  }${
    fechaTexto
      ? `<tr>
           <td style="padding: 8px 0; border-top: 1px solid #E2E8F0; font-size: 13px; color: #4B607A; width: 38%;"><strong>Fecha de ejecución</strong></td>
           <td style="padding: 8px 0; border-top: 1px solid #E2E8F0; font-size: 13px; color: #0F2942;">${fechaTexto}</td>
         </tr>`
      : ''
  }`;

  const contenidoHtml = `
    <p style="margin: 0 0 16px 0; font-size: 14px; line-height: 1.6; color: #243B53;">
      Confirmamos que su cuenta y sus datos personales fueron eliminados y anonimizados en <strong>Solón Capital</strong> conforme al derecho de supresión establecido en la Ley N.º 8968.
    </p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#F8FAFC" style="background-color: #F8FAFC; border: 1px solid #D8E1EB; border-radius: 10px; border-collapse: separate; margin: 16px 0 4px 0;">
      <tr>
        <td style="padding: 16px 18px;">
          <div style="font-size: 12px; font-weight: 700; letter-spacing: 0.06em; color: #0F2942; margin-bottom: 10px;">
            RESUMEN DE CUMPLIMIENTO LEY N.º 8968
          </div>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse: collapse;">
            <tr>
              <td valign="top" style="padding: 8px 12px 8px 0; font-size: 13px; color: #4B607A; width: 38%;"><strong>Estado</strong></td>
              <td valign="top" style="padding: 8px 0; font-size: 13px; font-weight: 700; color: #0F2942;">Eliminación definitiva completada</td>
            </tr>
            <tr>
              <td valign="top" style="padding: 8px 12px 8px 0; border-top: 1px solid #E2E8F0; font-size: 13px; color: #4B607A;"><strong>Datos eliminados físicamente</strong></td>
              <td valign="top" style="padding: 8px 0; border-top: 1px solid #E2E8F0; font-size: 13px; line-height: 1.5; color: #243B53;">Perfil financiero, deudas registradas, análisis de crédito, simulaciones y preferencias.</td>
            </tr>
            <tr>
              <td valign="top" style="padding: 8px 12px 0 0; border-top: 1px solid #E2E8F0; font-size: 13px; color: #4B607A;"><strong>Resguardo legal anónimo</strong></td>
              <td valign="top" style="padding: 8px 0 0 0; border-top: 1px solid #E2E8F0; font-size: 13px; line-height: 1.5; color: #243B53;">Únicamente se conserva un comprobante criptográfico irreversible sin datos personales para auditoría normativa.</td>
            </tr>
            ${filasOpcionales}
          </table>
        </td>
      </tr>
    </table>`;

  const html = construirPlantillaSolon({
    preheader: 'Comprobante de eliminación definitiva y anonimización conforme a la Ley N.º 8968.',
    categoria: 'COMPROBANTE LEY N.º 8968',
    titulo,
    saludo,
    contenidoHtml,
    notaSeguridadHtml:
      'Agradecemos la confianza depositada en <strong>Solón Capital</strong>. Este comprobante certifica el cierre definitivo de su información personal en la plataforma.',
    colorNota: '#1B5E8A',
  });

  return enviarCorreoHtml({
    para: email,
    asunto: titulo,
    html,
    tipo: 'baja_ley8968',
  });
}

async function enviarAlertaCambiaria(email, nombre, { fecha, compra_usd, venta_usd, variacion_pct }) {
  const urlBase = resolverUrlFrontendBase();
  const saludo = construirSaludoFormal(nombre);
  const fechaSegura = escaparHtml(fecha);
  const compraFormateada = Number.isFinite(Number(compra_usd)) ? Number(compra_usd).toFixed(2) : '0.00';
  const ventaFormateada = Number.isFinite(Number(venta_usd)) ? Number(venta_usd).toFixed(2) : '0.00';
  const variacionFormateada = Number.isFinite(Number(variacion_pct)) ? Number(variacion_pct).toFixed(2) : '0.00';
  const titulo = 'Alerta de variación cambiaria BCCR en Solón Capital';

  const contenidoHtml = `
    <p style="margin: 0 0 16px 0; font-size: 14px; line-height: 1.6; color: #243B53;">
      El tipo de cambio de venta del dólar estadounidense registrado por el Banco Central de Costa Rica el <strong>${fechaSegura}</strong> superó el umbral de seguimiento configurado en la plataforma.
    </p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse: separate; border-spacing: 8px 0; margin: 14px -8px 18px -8px;">
      <tr>
        <td width="33%" valign="top" bgcolor="#F8FAFC" style="background-color: #F8FAFC; border: 1px solid #D8E1EB; border-radius: 10px; padding: 12px 10px; text-align: center;">
          <div style="font-size: 11px; font-weight: 700; letter-spacing: 0.05em; color: #4B607A;">COMPRA USD</div>
          <div style="font-size: 15px; font-weight: 700; color: #0F2942; margin-top: 6px;">${compraFormateada} CRC</div>
        </td>
        <td width="33%" valign="top" bgcolor="#F8FAFC" style="background-color: #F8FAFC; border: 1px solid #D8E1EB; border-radius: 10px; padding: 12px 10px; text-align: center;">
          <div style="font-size: 11px; font-weight: 700; letter-spacing: 0.05em; color: #4B607A;">VENTA USD</div>
          <div style="font-size: 15px; font-weight: 700; color: #0F2942; margin-top: 6px;">${ventaFormateada} CRC</div>
        </td>
        <td width="33%" valign="top" bgcolor="#0F2942" style="background-color: #0F2942; border: 1px solid #E0B354; border-radius: 10px; padding: 12px 10px; text-align: center;">
          <div style="font-size: 11px; font-weight: 700; letter-spacing: 0.05em; color: #B8C7D9;">VARIACIÓN</div>
          <div style="font-size: 15px; font-weight: 700; color: #E0B354; margin-top: 6px;">${variacionFormateada}%</div>
        </td>
      </tr>
    </table>
    <p style="margin: 0; font-size: 14px; line-height: 1.6; color: #243B53;">
      Si mantiene obligaciones activas o cotizaciones en dólares y recibe ingresos en colones, le recomendamos revisar su capacidad de pago proyectada desde el panel antes de asumir nuevos compromisos.
    </p>`;

  const html = construirPlantillaSolon({
    preheader: 'Se detectó una variación relevante en el tipo de cambio oficial del dólar.',
    categoria: 'MONITOREO BCCR',
    titulo,
    saludo,
    contenidoHtml,
    ctaTexto: 'Revisar mi panel',
    ctaUrl: `${urlBase}/panel`,
    notaSeguridadHtml:
      'Indicadores referenciales basados en los registros oficiales diarios del Banco Central de Costa Rica para apoyar decisiones responsables.',
    colorNota: '#E0B354',
  });

  return enviarCorreoHtml({
    para: email,
    asunto: titulo,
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
  const saludo = construirSaludoFormal(nombre);
  const enlaceSeguro = escaparUrlAtributo(enlaceRecuperacion);
  const minutos = Number.isFinite(Number(minutosExpiracion)) ? Number(minutosExpiracion) : 30;
  const titulo = 'Restablecer contraseña en Solón Capital';

  const contenidoHtml = `
    <p style="margin: 0 0 16px 0; font-size: 14px; line-height: 1.6; color: #243B53;">
      Recibimos una solicitud para definir una nueva contraseña en su cuenta de <strong>Solón Capital</strong>. Utilice el botón siguiente para completar el proceso de forma segura.
    </p>`;

  const bloqueComplementario = `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#F8FAFC" style="background-color: #F8FAFC; border: 1px solid #D8E1EB; border-radius: 10px; border-collapse: separate; margin: 4px 0 14px 0;">
      <tr>
        <td style="padding: 14px 16px;">
          <div style="font-size: 12px; font-weight: 700; letter-spacing: 0.06em; color: #0F2942; margin-bottom: 8px;">
            CONDICIONES DE SEGURIDAD
          </div>
          <p style="margin: 0 0 6px 0; font-size: 13px; line-height: 1.5; color: #243B53;">
            <strong>Vigencia:</strong> ${minutos} minutos a partir de la emisión de este mensaje.
          </p>
          <p style="margin: 0; font-size: 13px; line-height: 1.5; color: #243B53;">
            <strong>Un solo uso:</strong> al confirmar su nueva contraseña se cerrarán automáticamente las sesiones abiertas en otros dispositivos.
          </p>
        </td>
      </tr>
    </table>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#F8FAFC" style="background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; border-collapse: separate;">
      <tr>
        <td style="padding: 12px 14px;">
          <div style="font-size: 12px; color: #4B607A; margin-bottom: 6px;">
            Si el botón no abre en su navegador, copie y pegue este enlace en la barra de direcciones:
          </div>
          <div style="font-family: 'Courier New', monospace; font-size: 12px; line-height: 1.5; color: #1B5E8A; word-break: break-all;">
            ${enlaceSeguro}
          </div>
        </td>
      </tr>
    </table>`;

  const html = construirPlantillaSolon({
    preheader: 'Enlace temporal de un solo uso para definir una nueva contraseña en su cuenta.',
    categoria: 'SEGURIDAD DE ACCESO',
    titulo,
    saludo,
    contenidoHtml,
    ctaTexto: 'Definir nueva contraseña',
    ctaUrl: enlaceRecuperacion,
    notaSeguridadHtml: `${bloqueComplementario}<p style="margin: 12px 0 0 0; font-size: 13px; line-height: 1.5; color: #334E68;">Si usted no solicitó este cambio, puede ignorar este mensaje con tranquilidad; su contraseña actual permanecerá intacta.</p>`,
    colorNota: '#E0B354',
  });

  return enviarCorreoHtml({
    para,
    asunto: titulo,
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
