'use strict';

const { getEnv } = require('../../config/env');
const { AGENTES_TEXTO_CONFIG } = require('./agentesConfig');
const { ejecutarAgenteTexto, registrarBitacoraIa } = require('./groqClient');

function construirRespaldoAuditor(textoClausulas) {
  const texto = String(textoClausulas || '');
  const riesgoPenalizacion = /penalizaci[oó]n|multa|pago\s+anticipado|cancelaci[oó]n\s+anticipada/i.test(texto);
  const saltoTasa = /escalonad|promocional|mes\s+\d+|luego\s+sube|ajuste\s+de\s+tasa/i.test(texto);
  const tasas = [...new Set(texto.match(/\d+(?:[.,]\d+)?\s*%/g) || [])].slice(0, 10);
  const alertas = [];

  if (riesgoPenalizacion) {
    alertas.push('Se detectan referencias a posibles cargos o condiciones por pago anticipado.');
  }
  if (saltoTasa) {
    alertas.push('Se detectan menciones a posibles cambios o escalonamientos de tasa durante el plazo.');
  }
  if (alertas.length === 0) {
    alertas.push('No se identificaron palabras clave automaticas de penalizacion; revise el contrato completo.');
  }

  return {
    riesgo_penalizacion_anticipada: riesgoPenalizacion,
    salto_tasa_detectado: saltoTasa,
    tasas_detectadas: tasas,
    alertas,
    resumen_sin_dictamen:
      'Revision preliminar automatica de respaldo (sin dictamen legal vinculante). Verifique tasas, comisiones y condiciones de pago anticipado antes de firmar.',
    degradado: true,
  };
}

async function auditarClausulas({ usuarioId, textoClausulas, nombreUsuario }) {
  const config = AGENTES_TEXTO_CONFIG.AGENTE_2_AUDITOR_CONTRATOS;
  const env = getEnv();

  try {
    const resultado = await ejecutarAgenteTexto({
      usuarioId,
      codigoAgente: config.codigoAgente,
      modelo: env.GROQ_MODEL_TEXT,
      systemPrompt: config.systemPrompt,
      datosEntrada: { texto_clausulas: textoClausulas },
      schemaSalida: config.schemaSalida,
      maxTokens: config.maxTokens,
      temperature: config.temperature,
      nombreUsuario,
    });
    return { ...resultado, degradado: false };
  } catch (err) {
    await registrarBitacoraIa({
      usuarioId,
      codigoAgente: config.codigoAgente,
      modeloGroq: env.GROQ_MODEL_TEXT,
      latenciaMs: 0,
      estado: 'degradado',
      resumenSinPii: 'Respaldo determinista aplicado en Agente 2',
    });
    return construirRespaldoAuditor(textoClausulas);
  }
}

module.exports = {
  auditarClausulas,
  construirRespaldoAuditor,
};
