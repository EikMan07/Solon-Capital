'use strict';

const { getEnv } = require('../config/env');
const { TipoCambio } = require('../models');
const { ExternalServiceError } = require('../utils/errors');

const BCCR_WS_URL =
  'https://gee.bccr.fi.cr/Indicadores/Suscripciones/WS/wsindicadoreseconomicos.asmx/ObtenerIndicadoresEconomicosXML';
const INDICADOR_COMPRA = '317';
const INDICADOR_VENTA = '318';
const TIMEOUT_BCCR_MS = 4000;
const HORAS_DEGRADACION_BCCR = 72;

function obtenerFechasCostaRica(ahora = new Date()) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Costa_Rica',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const fechaIso = formatter.format(ahora); // YYYY-MM-DD
  const [anio, mes, dia] = fechaIso.split('-');
  return {
    fechaIso,
    fechaDdMmYyyy: `${dia}/${mes}/${anio}`,
  };
}

async function consultarIndicadorBccr(indicador, fechaDdMmYyyy, { BCCR_EMAIL, BCCR_TOKEN }) {
  const params = new URLSearchParams({
    Indicador: indicador,
    FechaInicio: fechaDdMmYyyy,
    FechaFinal: fechaDdMmYyyy,
    Nombre: 'SolonCapital',
    SubNiveles: 'N',
    CorreoElectronico: BCCR_EMAIL,
    Token: BCCR_TOKEN,
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_BCCR_MS);

  try {
    const response = await fetch(`${BCCR_WS_URL}?${params.toString()}`, {
      method: 'GET',
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new ExternalServiceError(`BCCR respondio HTTP ${response.status}.`, 502, 'BCCR_HTTP_ERROR');
    }

    const xml = await response.text();
    const match = xml.match(/<(?:[\w-]+:)?NUM_VALOR>\s*([\d.]+)\s*<\/(?:[\w-]+:)?NUM_VALOR>/i);
    if (!match) {
      throw new ExternalServiceError('Respuesta XML de BCCR sin NUM_VALOR valido.', 502, 'BCCR_XML_INVALIDO');
    }

    const valor = Number.parseFloat(match[1]);
    if (!Number.isFinite(valor) || valor <= 0) {
      throw new ExternalServiceError('Valor numerico de BCCR invalido.', 502, 'BCCR_VALOR_INVALIDO');
    }

    return Number(valor.toFixed(4));
  } catch (err) {
    if (err instanceof ExternalServiceError) {
      throw err;
    }
    if (err?.name === 'AbortError') {
      throw new ExternalServiceError('Tiempo de espera agotado consultando BCCR (4 s).', 503, 'BCCR_TIMEOUT');
    }
    throw new ExternalServiceError('Error de red al consultar BCCR.', 503, 'BCCR_RED_ERROR');
  } finally {
    clearTimeout(timer);
  }
}

async function sincronizarTipoCambioDiario(fechaReferencia = new Date()) {
  const env = getEnv();
  const { fechaIso, fechaDdMmYyyy } = obtenerFechasCostaRica(fechaReferencia);

  const [compraUsd, ventaUsd] = await Promise.all([
    consultarIndicadorBccr(INDICADOR_COMPRA, fechaDdMmYyyy, env),
    consultarIndicadorBccr(INDICADOR_VENTA, fechaDdMmYyyy, env),
  ]);

  await TipoCambio.upsert({
    fecha: fechaIso,
    compra_usd: compraUsd,
    venta_usd: ventaUsd,
    fuente: 'BCCR',
  });

  const registro = await TipoCambio.findOne({ where: { fecha: fechaIso } });
  return registro;
}

async function obtenerTipoCambioVigente(ahora = new Date()) {
  const tipoCambio = await TipoCambio.findOne({
    order: [['fecha', 'DESC']],
  });

  if (!tipoCambio) {
    throw new ExternalServiceError(
      'No existe ningun tipo de cambio registrado en base de datos.',
      503,
      'TIPO_CAMBIO_NO_DISPONIBLE'
    );
  }

  const fechaRegistroMs = tipoCambio.updated_at
    ? new Date(tipoCambio.updated_at).getTime()
    : new Date(`${tipoCambio.fecha}T12:00:00-06:00`).getTime();

  const antiguedadHoras = (ahora.getTime() - fechaRegistroMs) / (1000 * 60 * 60);
  const tipoCambioDegradado = !Number.isFinite(antiguedadHoras) || antiguedadHoras > HORAS_DEGRADACION_BCCR;

  return {
    tipoCambio,
    tipoCambioDegradado,
  };
}

module.exports = {
  obtenerFechasCostaRica,
  sincronizarTipoCambioDiario,
  sincronizarTipoCambioBccr: sincronizarTipoCambioDiario,
  obtenerTipoCambioVigente,
  TIMEOUT_BCCR_MS,
  HORAS_DEGRADACION_BCCR,
};
