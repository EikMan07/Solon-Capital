'use strict';

const { getEnv } = require('../config/env');
const { enmascararPii } = require('../utils/piiMasker');

const TIMEOUT_N8N_MS = 4000;
const ESPERA_REINTENTO_WF3_MS = 2000;

function esperar(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function enviarWebhookUnico(url, payloadSinPii, webhookCredential) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_N8N_MS);

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-N8N-Secret': webhookCredential,
      },
      body: JSON.stringify(payloadSinPii),
      signal: controller.signal,
    });
    return response.ok;
  } catch (err) {
    console.warn('[n8nClient] Fallo envio webhook:', enmascararPii(err?.message || 'ERROR_RED'));
    return false;
  } finally {
    clearTimeout(timer);
  }
}

async function dispararWebhookConReintento(url, payloadSinPii, { maxReintentos = 0, esperaMs = ESPERA_REINTENTO_WF3_MS } = {}) {
  let env;
  try {
    env = getEnv();
  } catch (err) {
    return { enviado: false, intentos: 0 };
  }

  for (let intento = 0; intento <= maxReintentos; intento += 1) {
    const ok = await enviarWebhookUnico(url, payloadSinPii, env.N8N_WEBHOOK_SECRET);
    if (ok) {
      return { enviado: true, intentos: intento + 1 };
    }
    if (intento < maxReintentos) {
      await esperar(esperaMs);
    }
  }

  return { enviado: false, intentos: maxReintentos + 1 };
}

/**
 * Dispara WF1 sin ninguna PII hacia n8n.
 */
async function notificarOnboarding({ rol = 'deudor' } = {}) {
  let env;
  try {
    env = getEnv();
  } catch (err) {
    return { enviado: false, intentos: 0 };
  }

  const payloadSinPii = {
    evento: 'usuario_registrado',
    fecha: new Date().toISOString(),
    rol,
  };

  return dispararWebhookConReintento(env.N8N_WF1_URL, payloadSinPii, { maxReintentos: 0 });
}

/**
 * Dispara WF3 sin ninguna PII hacia n8n con 1 reintento inline de 2 s.
 */
async function notificarBajaUsuario({ solicitudId, hashAnonimo, fechaBaja } = {}) {
  let env;
  try {
    env = getEnv();
  } catch (err) {
    return { enviado: false, intentos: 0 };
  }

  const payloadSinPii = {
    evento: 'usuario_eliminado',
    solicitud_id: solicitudId,
    hash_anonimo: hashAnonimo,
    fecha_baja: fechaBaja || new Date().toISOString(),
  };

  return dispararWebhookConReintento(env.N8N_WF3_URL, payloadSinPii, {
    maxReintentos: 1,
    esperaMs: ESPERA_REINTENTO_WF3_MS,
  });
}

module.exports = {
  notificarOnboarding,
  notificarBajaUsuario,
  TIMEOUT_N8N_MS,
};
