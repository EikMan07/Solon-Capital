'use strict';

const { getEnv } = require('../../config/env');
const { AGENTES_TEXTO_CONFIG } = require('./agentesConfig');
const { ejecutarAgenteTexto, registrarBitacoraIa } = require('./groqClient');
const { formatearMonto, formatearPorcentaje } = require('../../utils/formatters');

const DESCRIPCION_TRAMOS = Object.freeze({
  saludable: 'tramo saludable, hasta 25.00%',
  precaucion: 'tramo de precaución, entre 25.01% y 35.00%',
  riesgo_alto: 'tramo de riesgo alto, entre 35.01% y 50.00%',
  sobreendeudamiento_critico: 'tramo de sobreendeudamiento crítico, superior a 50.00%',
});

function construirPlantillaRespaldo(metricas) {
  const tramoTexto = DESCRIPCION_TRAMOS[metricas.tramo_dti] || 'tramo en revisión';
  const moneda = metricas.moneda === 'USD' ? 'USD' : 'CRC';
  const dtiTexto = formatearPorcentaje(metricas.dti_porcentaje);
  const costoTexto = formatearMonto(metricas.costo_total_real, moneda);
  const interesesTexto = formatearMonto(metricas.intereses_totales, moneda);
  const excedenteTexto = formatearMonto(metricas.excedente_libre_residual, moneda);

  const partes = [
    `Tu nivel de endeudamiento proyectado es de ${dtiTexto} (${tramoTexto}).`,
    `El costo total real del financiamiento asciende a ${costoTexto}, incluyendo ${interesesTexto} en intereses y cargos.`,
    metricas.deficit_flujo
      ? `Atención: el excedente libre residual es negativo o cero (${excedenteTexto}), por lo que la cuota compromete tus gastos esenciales.`
      : `Mantienes un excedente libre residual positivo estimado en ${excedenteTexto}.`,
  ];

  if (metricas.tipo_cambio_degradado) {
    partes.push('[DATO POR VALIDAR]: el tipo de cambio BCCR de referencia supera las 72 horas de vigencia.');
  }
  if (metricas.estado_validacion_tributaria === 'dato_por_validar') {
    partes.push('[DATO POR VALIDAR]: la situación tributaria del comercio no pudo validarse en vivo ante Hacienda.');
  } else if (metricas.estado_validacion_tributaria === 'inactivo') {
    partes.push('Alerta comercial: el comercio figura como inactivo ante el Ministerio de Hacienda.');
  }

  return partes.join(' ');
}

function limpiarElementoLista(texto) {
  return String(texto || '')
    .trim()
    .replace(/[.;,\s]+$/, '');
}

function formatearResumenEstructurado(salidaIa, metricas) {
  const lineas = [salidaIa.resumen_ejecutivo];
  const alertasLimpias = (salidaIa.alertas_clave || [])
    .map(limpiarElementoLista)
    .filter(Boolean);
  if (alertasLimpias.length > 0) {
    lineas.push(`Alertas clave: ${alertasLimpias.join('; ')}.`);
  }
  const pasosLimpios = (salidaIa.recomendaciones_practicas || [])
    .map(limpiarElementoLista)
    .filter(Boolean);
  if (pasosLimpios.length > 0) {
    lineas.push(`Siguientes pasos sugeridos: ${pasosLimpios.join('; ')}.`);
  }
  if (metricas.tipo_cambio_degradado || metricas.estado_validacion_tributaria === 'dato_por_validar') {
    lineas.push('Nota de validación: existen referencias marcadas como [DATO POR VALIDAR].');
  }
  return lineas.join('\n\n');
}

async function generarResumenSalud({ usuarioId, analisis }) {
  const config = AGENTES_TEXTO_CONFIG.AGENTE_6_SALUD_FINANCIERA;
  const env = getEnv();

  const metricasAnonimas = {
    moneda: analisis.moneda,
    precio_contado: Number(analisis.precio_contado),
    prima: Number(analisis.prima),
    cuota: Number(analisis.cuota),
    periodicidad: analisis.periodicidad,
    plazo_meses: Number(analisis.plazo_meses),
    tasa_anual_nominal: Number(analisis.tasa_anual_nominal),
    tasa_efectiva_anual: Number(analisis.tasa_efectiva_anual),
    es_tasa_implicita: Boolean(analisis.es_tasa_implicita),
    tiene_tasa_escalonada: Boolean(analisis.tiene_tasa_escalonada),
    costo_total_real: Number(analisis.costo_total_real),
    intereses_totales: Number(analisis.intereses_totales),
    dti_porcentaje: Number(analisis.dti_porcentaje),
    tramo_dti: analisis.tramo_dti,
    excedente_libre_residual: Number(analisis.excedente_libre_residual),
    deficit_flujo: Boolean(analisis.deficit_flujo),
    estado_validacion_tributaria: analisis.estado_validacion_tributaria,
    tipo_cambio_degradado: Boolean(analisis.tipo_cambio_degradado),
  };

  try {
    const salida = await ejecutarAgenteTexto({
      usuarioId,
      codigoAgente: config.codigoAgente,
      modelo: env.GROQ_MODEL_TEXT,
      systemPrompt: config.systemPrompt,
      datosEntrada: metricasAnonimas,
      schemaSalida: config.schemaSalida,
      maxTokens: config.maxTokens,
      temperature: config.temperature,
    });

    return {
      resumen: formatearResumenEstructurado(salida, metricasAnonimas),
      degradado: false,
    };
  } catch (err) {
    await registrarBitacoraIa({
      usuarioId,
      codigoAgente: config.codigoAgente,
      modeloGroq: env.GROQ_MODEL_TEXT,
      latenciaMs: 0,
      estado: 'degradado',
      resumenSinPii: 'Uso de plantilla determinista de respaldo en Agente 6',
    });

    return {
      resumen: construirPlantillaRespaldo(metricasAnonimas),
      degradado: true,
    };
  }
}

module.exports = {
  generarResumenSalud,
  construirPlantillaRespaldo,
  formatearResumenEstructurado,
  limpiarElementoLista,
};
