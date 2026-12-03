'use strict';

const { getEnv } = require('../../config/env');
const { AGENTES_TEXTO_CONFIG } = require('./agentesConfig');
const { ejecutarAgenteTexto, registrarBitacoraIa } = require('./groqClient');

const NEGACION_PENALIZACION_REGEX =
  /\b(?:sin|no\s+(?:aplica|cobra|cobrar[aá]|existe|tiene|habr[aá]|genera)|exent[oa]\s+de|libre\s+de)\s+(?:ninguna?\s+|alguna?\s+)?(?:penalizaci[oó]n|comisi[oó]n|multa|cargo|recargo)|\b0+(?:[.,]0+)?\s*%\s+(?:de\s+)?(?:penalizaci[oó]n|comisi[oó]n|multa|cargo|recargo)/i;

const TERMINO_ANTICIPADO_REGEX =
  /(?:pagos?\s+(?:anticipados?|adelantados?)|liquidaci[oó]n\s+(?:anticipada|adelantada)|cancelaci[oó]n\s+(?:anticipada|adelantada)|abonos?\s+(?:extraordinarios?|anticipados?)|prepago)/i;

function extraerPorcentajePenalizacionTexto(textoClausulas) {
  const texto = String(textoClausulas || '');
  if (!texto) {
    return null;
  }

  const oraciones = texto.split(/[;\n]+|\.(?!\d)/);
  const patrones = [
    /(?:penalizaci[oó]n|comisi[oó]n|multa|cargo|recargo)[^%\d]{0,65}?(?:pagos?\s+(?:anticipados?|adelantados?)|liquidaci[oó]n\s+(?:anticipada|adelantada)|cancelaci[oó]n\s+(?:anticipada|adelantada)|abonos?\s+(?:extraordinarios?|anticipados?)|prepago)[^%\d]{0,40}?(\d+(?:[.,]\d+)?)\s*%/i,
    /(?:pagos?\s+(?:anticipados?|adelantados?)|liquidaci[oó]n\s+(?:anticipada|adelantada)|cancelaci[oó]n\s+(?:anticipada|adelantada)|abonos?\s+(?:extraordinarios?|anticipados?)|prepago)[^%\d]{0,55}?(?:penalizaci[oó]n|comisi[oó]n|multa|cargo|recargo)[^%\d]{0,35}?(\d+(?:[.,]\d+)?)\s*%/i,
    /(\d+(?:[.,]\d+)?)\s*%\s*(?:de\s+)?(?:penalizaci[oó]n|comisi[oó]n|multa|cargo|recargo)[^.\n]{0,55}?(?:pagos?\s+(?:anticipados?|adelantados?)|liquidaci[oó]n\s+(?:anticipada|adelantada)|cancelaci[oó]n\s+(?:anticipada|adelantada)|abonos?\s+(?:extraordinarios?|anticipados?)|prepago)/i,
    /(?:penalizaci[oó]n|comisi[oó]n|multa|cargo|recargo)\s+(?:del\s+|de\s+)?(\d+(?:[.,]\d+)?)\s*%[^.\n]{0,45}?(?:pagos?\s+(?:anticipados?|adelantados?)|liquidaci[oó]n\s+(?:anticipada|adelantada)|cancelaci[oó]n\s+(?:anticipada|adelantada)|abonos?\s+(?:extraordinarios?|anticipados?)|prepago)/i,
  ];

  for (const oracion of oraciones) {
    const segmento = oracion.trim();
    if (!segmento || NEGACION_PENALIZACION_REGEX.test(segmento) || !TERMINO_ANTICIPADO_REGEX.test(segmento)) {
      continue;
    }

    for (const patron of patrones) {
      const match = segmento.match(patron);
      if (match && match[1]) {
        const valor = Number(match[1].replace(',', '.'));
        if (Number.isFinite(valor) && valor > 0 && valor <= 50) {
          return Number(valor.toFixed(2));
        }
      }
    }
  }

  return null;
}

function construirRespaldoAuditor(textoClausulas) {
  const texto = String(textoClausulas || '');
  const porcentajePenalizacion = extraerPorcentajePenalizacionTexto(texto);
  const oracionesActivas = texto
    .split(/[;\n]+|\.(?!\d)/)
    .map((s) => s.trim())
    .filter((s) => s && !NEGACION_PENALIZACION_REGEX.test(s));

  const riesgoPorTexto = oracionesActivas.some((s) =>
    /penalizaci[oó]n|multa|pago\s+anticipado|pago\s+adelantado|liquidaci[oó]n\s+(?:anticipada|adelantada)|cancelaci[oó]n\s+(?:anticipada|adelantada)|abonos?\s+extraordinarios?/i.test(
      s
    )
  );
  const riesgoPenalizacion = riesgoPorTexto || porcentajePenalizacion !== null;
  const saltoTasa = /escalonad|promocional|mes\s+\d+|luego\s+sube|ajuste\s+de\s+tasa/i.test(texto);
  const tasas = [...new Set(texto.match(/\d+(?:[.,]\d+)?\s*%/g) || [])].slice(0, 10);
  const alertas = [];

  if (riesgoPenalizacion) {
    alertas.push(
      porcentajePenalizacion !== null
        ? `Se detecta posible comisión o penalización por pago anticipado del ${porcentajePenalizacion}%.`
        : 'Se detectan referencias a posibles cargos o condiciones por pago anticipado.'
    );
  }
  if (saltoTasa) {
    alertas.push('Se detectan menciones a posibles cambios o escalonamientos de tasa durante el plazo.');
  }
  if (alertas.length === 0) {
    alertas.push('No se identificaron palabras clave automáticas de penalización; revise el contrato completo.');
  }

  return {
    riesgo_penalizacion_anticipada: riesgoPenalizacion,
    porcentaje_penalizacion_detectado: porcentajePenalizacion,
    salto_tasa_detectado: saltoTasa,
    tasas_detectadas: tasas,
    alertas,
    resumen_sin_dictamen:
      'Revisión preliminar automática de respaldo (sin dictamen legal vinculante). Verifique tasas, comisiones y condiciones de pago anticipado antes de firmar.',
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
    const pctRespaldo =
      resultado.porcentaje_penalizacion_detectado !== null &&
      resultado.porcentaje_penalizacion_detectado !== undefined
        ? resultado.porcentaje_penalizacion_detectado
        : extraerPorcentajePenalizacionTexto(textoClausulas);
    return {
      ...resultado,
      porcentaje_penalizacion_detectado: resultado.riesgo_penalizacion_anticipada
        ? pctRespaldo
        : null,
      degradado: false,
    };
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
  extraerPorcentajePenalizacionTexto,
};
