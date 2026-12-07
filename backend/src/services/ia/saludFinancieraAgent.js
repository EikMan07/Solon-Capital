'use strict';

const { getEnv } = require('../../config/env');
const { AGENTES_TEXTO_CONFIG } = require('./agentesConfig');
const groqClient = require('./groqClient');
const {
  formatearMonto,
  formatearMontoConComas,
  formatearPorcentaje,
} = require('../../utils/formatters');

const DESCRIPCION_TRAMOS = Object.freeze({
  saludable: 'tramo saludable, hasta 25.00%',
  precaucion: 'tramo de precaución, entre 25.01% y 35.00%',
  riesgo_alto: 'tramo de riesgo alto, entre 35.01% y 50.00%',
  sobreendeudamiento_critico: 'tramo de sobreendeudamiento crítico, superior a 50.00%',
});

function resolverMonedaSegura(valor, respaldo = 'CRC') {
  const limpio = String(valor ?? '').trim().toUpperCase();
  if (limpio === 'USD' || limpio === 'CRC') {
    return limpio;
  }
  return String(respaldo ?? 'CRC').trim().toUpperCase() === 'USD' ? 'USD' : 'CRC';
}

function construirAlertaExposicionCambiaria(monedaCredito, monedaPerfil) {
  if (monedaCredito === 'USD' && monedaPerfil === 'CRC') {
    return 'Alerta cambiaria: este financiamiento está pactado en dólares mientras el ingreso mensual está en colones, por lo que existe exposición cambiaria real ante variaciones del tipo de cambio.';
  }
  if (monedaCredito === 'CRC' && monedaPerfil === 'USD') {
    return 'Alerta cambiaria: este financiamiento está pactado en colones mientras el ingreso mensual está en dólares, por lo que existe exposición cambiaria real ante variaciones del tipo de cambio.';
  }
  return '';
}

function construirVariantesNumericasMonto(valor) {
  const numero = Number(valor);
  if (!Number.isFinite(numero)) return [];
  const abs = Math.abs(numero);
  const [ent, dec] = abs.toFixed(2).split('.');
  const conComas = ent.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const conEspacios = ent.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const candidatos = new Set([
    `${conComas}.${dec}`,
    `${conEspacios},${dec}`,
    `${ent}.${dec}`,
    `${ent},${dec}`,
    conComas,
    ent,
  ]);
  return Array.from(candidatos).map((item) => item.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
}

function sanitizarTextoSaludFinanciera(texto, metricas = {}) {
  const monedaCredito = resolverMonedaSegura(
    metricas.monedaCredito || metricas.moneda_credito || metricas.moneda,
    'CRC'
  );
  const monedaPerfil = resolverMonedaSegura(
    metricas.monedaPerfil || metricas.moneda_perfil,
    monedaCredito
  );
  const exposicionCambiaria =
    typeof metricas.exposicion_cambiaria === 'boolean'
      ? metricas.exposicion_cambiaria
      : monedaCredito !== monedaPerfil;

  const dtiBruto =
    metricas.dtiPorcentaje ??
    metricas.dti_porcentaje ??
    metricas.porcentaje_endeudamiento_sobre_100;
  const dtiPct =
    dtiBruto !== undefined && dtiBruto !== null && dtiBruto !== '' && Number.isFinite(Number(dtiBruto))
      ? Number(dtiBruto)
      : NaN;

  let limpio = String(texto || '')
    .replace(/\(\s*(?:dti|ratio|porcentaje_endeudamiento)\s*[:=]\s*[\d.,]+%?\s*\)/gi, '')
    .replace(/\(\s*(?:₡|US\$|CRC|USD)\s*\)/gi, '')
    .replace(/\(\s*DTI\s*\)/gi, '')
    .replace(/\(\s*nivel de endeudamiento\s*\)/gi, '')
    .replace(/\bDTI\b/gi, 'nivel de endeudamiento')
    .replace(/tipo de cambio degradado/gi, 'referencia cambiaria por validar')
    .replace(/([a-zA-ZáéíóúÁÉÍÓÚñÑ])\s*\/\s*([a-zA-ZáéíóúÁÉÍÓÚñÑ])/g, '$1 o $2')
    .replace(/\b([a-z]{2,})_([a-z0-9_]{2,})\b/g, (m) => m.replace(/_/g, ' '));

  if (Number.isFinite(dtiPct) && dtiPct > 0 && dtiPct < 1) {
    const exactoTexto = `${dtiPct.toFixed(2)}%`;
    const pct100x = Math.round(dtiPct * 100);
    if (pct100x >= 1 && !limpio.includes(exactoTexto)) {
      const regex100x = new RegExp(`(?<![\\d.,])${pct100x}(?:[.,]0+)?\\s*%`, 'g');
      limpio = limpio.replace(regex100x, (match, offset, fullStr) => {
        const previo = fullStr.slice(Math.max(0, offset - 32), offset);
        const posterior = fullStr.slice(offset + match.length, offset + match.length + 24);
        const esUmbralOTasa =
          /(?:debajo\s+del?|encima\s+del?|l[ií]mite\s+del?|umbral\s+del?|hasta\s+(?:el\s+)?|entre\s+(?:el\s+)?|superior\s+al?|inferior\s+al?|tasa(?:\s+\w+){0,3}\s+del?)\s*$/i.test(
            previo
          ) ||
          /^\s*(?:recomendad[oa]|cr[ií]tic[oa]|tna|tea|anual|nominal|efectiv[oa])/i.test(
            posterior
          );
        return esUmbralOTasa ? match : exactoTexto;
      });
    }
  }

  if (exposicionCambiaria) {
    limpio = limpio
      .replace(/[^.]*\bno\s+se\s+detecta\s+exposici[oó]n\s+cambiaria[^.]*\.?/gi, '')
      .replace(/[^.]*\bsin\s+riesgo\s+cambiario\s+adicional[^.]*\.?/gi, '')
      .replace(/[^.]*\bno\s+(?:presenta|existe)\s+(?:riesgo\s+cambiario|exposici[oó]n\s+cambiaria)[^.]*\.?/gi, '');

    const variantesExcedente = construirVariantesNumericasMonto(metricas.excedente_libre_residual);
    const excedenteCorrecto = formatearMontoConComas(metricas.excedente_libre_residual, monedaPerfil);

    if (variantesExcedente.length > 0) {
      const patronNumero = variantesExcedente.join('|');
      if (monedaPerfil === 'CRC') {
        const regexUsd = new RegExp(
          `(-?)\\s*(?:US\\$|USD|\\$)\\s*(${patronNumero})(?:\\s*USD)?|(-?)\\s*(${patronNumero})\\s*(?:USD|d[oó]lares)\\b`,
          'gi'
        );
        limpio = limpio.replace(regexUsd, excedenteCorrecto);
      } else {
        const regexCrc = new RegExp(
          `(-?)\\s*(?:₡|CRC)\\s*(${patronNumero})(?:\\s*CRC)?|(-?)\\s*(${patronNumero})\\s*(?:CRC|colones)\\b`,
          'gi'
        );
        limpio = limpio.replace(regexCrc, excedenteCorrecto);
      }
    }
  }

  return limpio
    .replace(/[ \t]+([,.;:!?])/g, '$1')
    .replace(/\.{2,}/g, '.')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    .trim();
}

function construirPlantillaRespaldo(metricas) {
  const tramoTexto = DESCRIPCION_TRAMOS[metricas.tramo_dti] || 'tramo en revisión';
  const monedaCredito = resolverMonedaSegura(metricas.moneda_credito || metricas.moneda, 'CRC');
  const monedaPerfil = resolverMonedaSegura(metricas.moneda_perfil, monedaCredito);
  const exposicionCambiaria =
    typeof metricas.exposicion_cambiaria === 'boolean'
      ? metricas.exposicion_cambiaria
      : monedaCredito !== monedaPerfil;

  const dtiTexto = formatearPorcentaje(metricas.dti_porcentaje);
  const costoTexto = formatearMonto(metricas.costo_total_real, monedaCredito);
  const interesesTexto = formatearMonto(metricas.intereses_totales, monedaCredito);
  const excedenteTexto = formatearMonto(metricas.excedente_libre_residual, monedaPerfil);

  const partes = [
    `El nivel de endeudamiento proyectado es de ${dtiTexto} (${tramoTexto}).`,
    `El costo total real del financiamiento asciende a ${costoTexto}, incluyendo ${interesesTexto} en intereses y cargos.`,
    metricas.deficit_flujo
      ? `Atención: el excedente libre residual es negativo o cero (${excedenteTexto}), por lo que la cuota compromete los gastos esenciales.`
      : `Se mantiene un excedente libre residual positivo estimado en ${excedenteTexto}.`,
  ];

  if (exposicionCambiaria) {
    partes.push(construirAlertaExposicionCambiaria(monedaCredito, monedaPerfil));
  }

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
  const monedaCredito = resolverMonedaSegura(metricas.moneda_credito || metricas.moneda, 'CRC');
  const monedaPerfil = resolverMonedaSegura(metricas.moneda_perfil, monedaCredito);
  const exposicionCambiaria =
    typeof metricas.exposicion_cambiaria === 'boolean'
      ? metricas.exposicion_cambiaria
      : monedaCredito !== monedaPerfil;

  const resumenSanitizado = sanitizarTextoSaludFinanciera(salidaIa.resumen_ejecutivo, metricas);
  const lineas = [resumenSanitizado].filter(Boolean);

  const alertasLimpias = (salidaIa.alertas_clave || [])
    .map((item) => limpiarElementoLista(sanitizarTextoSaludFinanciera(item, metricas)))
    .filter(Boolean);

  const pasosLimpios = (salidaIa.recomendaciones_practicas || [])
    .map((item) => limpiarElementoLista(sanitizarTextoSaludFinanciera(item, metricas)))
    .filter(Boolean);

  const textoCombinado = [resumenSanitizado, ...alertasLimpias, ...pasosLimpios].join(' ').toLowerCase();
  if (
    exposicionCambiaria &&
    !/(exposici[oó]n\s+cambiaria|riesgo\s+cambiario|variaci[oó]n(?:es)?\s+del\s+tipo\s+de\s+cambio)/.test(
      textoCombinado
    )
  ) {
    alertasLimpias.unshift(limpiarElementoLista(construirAlertaExposicionCambiaria(monedaCredito, monedaPerfil)));
  }

  if (alertasLimpias.length > 0) {
    lineas.push(`Alertas clave: ${alertasLimpias.join('; ')}.`);
  }
  if (pasosLimpios.length > 0) {
    lineas.push(`Siguientes pasos sugeridos: ${pasosLimpios.join('; ')}.`);
  }
  if (metricas.tipo_cambio_degradado || metricas.estado_validacion_tributaria === 'dato_por_validar') {
    lineas.push('Nota de validación: existen referencias marcadas como [DATO POR VALIDAR].');
  }
  return sanitizarTextoSaludFinanciera(lineas.join('\n\n'), metricas);
}

async function generarResumenSalud({ usuarioId, analisis, monedaPerfil = null }) {
  const config = AGENTES_TEXTO_CONFIG.AGENTE_6_SALUD_FINANCIERA;
  const env = getEnv();
  const monedaCredito = resolverMonedaSegura(analisis.moneda_credito || analisis.moneda, 'CRC');
  const monedaPerfilResuelta = resolverMonedaSegura(
    monedaPerfil || analisis.moneda_perfil || analisis.usuario?.moneda_preferida,
    monedaCredito
  );
  const exposicionCambiaria = monedaCredito !== monedaPerfilResuelta;
  const dtiNumero = Number(analisis.dti_porcentaje);

  const metricasInternas = {
    moneda: monedaCredito,
    moneda_credito: monedaCredito,
    moneda_perfil: monedaPerfilResuelta,
    exposicion_cambiaria: exposicionCambiaria,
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
    dti_porcentaje: dtiNumero,
    porcentaje_endeudamiento_sobre_100: dtiNumero,
    porcentaje_endeudamiento_texto: formatearPorcentaje(dtiNumero),
    tramo_dti: analisis.tramo_dti,
    excedente_libre_residual: Number(analisis.excedente_libre_residual),
    deficit_flujo: Boolean(analisis.deficit_flujo),
    estado_validacion_tributaria: analisis.estado_validacion_tributaria,
    tipo_cambio_degradado: Boolean(analisis.tipo_cambio_degradado),
  };

  const payloadGroq = { ...metricasInternas };
  delete payloadGroq.dti_porcentaje;

  try {
    const salida = await groqClient.ejecutarAgenteTexto({
      usuarioId,
      codigoAgente: config.codigoAgente,
      modelo: env.GROQ_MODEL_TEXT,
      systemPrompt: config.systemPrompt,
      datosEntrada: payloadGroq,
      schemaSalida: config.schemaSalida,
      maxTokens: config.maxTokens,
      temperature: config.temperature,
    });

    return {
      resumen: formatearResumenEstructurado(salida, metricasInternas),
      degradado: false,
    };
  } catch (err) {
    await groqClient.registrarBitacoraIa({
      usuarioId,
      codigoAgente: config.codigoAgente,
      modeloGroq: env.GROQ_MODEL_TEXT,
      latenciaMs: 0,
      estado: 'degradado',
      resumenSinPii: 'Uso de plantilla determinista de respaldo en Agente 6',
    });

    return {
      resumen: construirPlantillaRespaldo(metricasInternas),
      degradado: true,
    };
  }
}

module.exports = {
  generarResumenSalud,
  construirPlantillaRespaldo,
  formatearResumenEstructurado,
  limpiarElementoLista,
  sanitizarTextoSaludFinanciera,
};
