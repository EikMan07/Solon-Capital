'use strict';

const { getEnv } = require('../config/env');
const { TipoCambio } = require('../models');
const { ExternalServiceError } = require('../utils/errors');

const BCCR_SDDE_BASE_URL =
  'https://apim.bccr.fi.cr/SDDE/api/Bccr.GE.SDDE.Publico.Indicadores.API/indicadoresEconomicos';
const HACIENDA_TC_URL = 'https://api.hacienda.go.cr/indicadores/tc/dolar';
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

  const inicioVentana = new Date(ahora.getTime() - 3 * 24 * 60 * 60 * 1000);
  const fechaInicioIso = formatter.format(inicioVentana);
  const [anioIni, mesIni, diaIni] = fechaInicioIso.split('-');

  return {
    fechaIso,
    fechaDdMmYyyy: `${dia}/${mes}/${anio}`,
    fechaYyyyMmDd: `${anio}/${mes}/${dia}`,
    fechaInicioVentanaYyyyMmDd: `${anioIni}/${mesIni}/${diaIni}`,
  };
}

async function consultarIndicadorBccrSdde(indicador, fechaInicioYyyyMmDd, fechaFinYyyyMmDd, { BCCR_TOKEN }) {
  const params = new URLSearchParams({
    fechaInicio: fechaInicioYyyyMmDd,
    fechaFin: fechaFinYyyyMmDd,
    idioma: 'ES',
  });

  const url = `${BCCR_SDDE_BASE_URL}/${indicador}/series?${params.toString()}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_BCCR_MS);

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${BCCR_TOKEN}`,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new ExternalServiceError(`BCCR SDDE respondio HTTP ${response.status}.`, 502, 'BCCR_HTTP_ERROR');
    }

    const payload = await response.json();
    const indicadorData = Array.isArray(payload?.datos) ? payload.datos[0] : null;
    const series = Array.isArray(indicadorData?.series) ? indicadorData.series : [];

    const validas = series
      .filter((item) => Number.isFinite(Number(item?.valorDatoPorPeriodo)) && Number(item.valorDatoPorPeriodo) > 0)
      .sort((a, b) => String(a.fecha || '').localeCompare(String(b.fecha || '')));

    if (!payload?.estado || validas.length === 0) {
      throw new ExternalServiceError('Respuesta JSON de BCCR SDDE sin series validas.', 502, 'BCCR_JSON_INVALIDO');
    }

    const ultimoValor = Number(validas[validas.length - 1].valorDatoPorPeriodo);
    return Number(ultimoValor.toFixed(4));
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

async function consultarTipoCambioHacienda() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_BCCR_MS);

  try {
    const response = await fetch(HACIENDA_TC_URL, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new ExternalServiceError(
        `API Hacienda tipo de cambio respondio HTTP ${response.status}.`,
        502,
        'HACIENDA_TC_HTTP_ERROR'
      );
    }

    const data = await response.json();
    const compra = Number(data?.compra?.valor);
    const venta = Number(data?.venta?.valor);

    if (!Number.isFinite(compra) || compra <= 0 || !Number.isFinite(venta) || venta <= 0) {
      throw new ExternalServiceError(
        'Respuesta de Hacienda sin compra/venta validos.',
        502,
        'HACIENDA_TC_INVALIDO'
      );
    }

    return {
      compraUsd: Number(compra.toFixed(4)),
      ventaUsd: Number(venta.toFixed(4)),
    };
  } catch (err) {
    if (err instanceof ExternalServiceError) {
      throw err;
    }
    if (err?.name === 'AbortError') {
      throw new ExternalServiceError(
        'Tiempo de espera agotado consultando respaldo de tipo de cambio en Hacienda (4 s).',
        503,
        'HACIENDA_TC_TIMEOUT'
      );
    }
    throw new ExternalServiceError(
      'Error de red al consultar respaldo de tipo de cambio en Hacienda.',
      503,
      'HACIENDA_TC_RED_ERROR'
    );
  } finally {
    clearTimeout(timer);
  }
}

async function sincronizarTipoCambioDiario(fechaReferencia = new Date()) {
  const env = getEnv();
  const { fechaIso, fechaYyyyMmDd, fechaInicioVentanaYyyyMmDd } = obtenerFechasCostaRica(fechaReferencia);

  let compraUsd;
  let ventaUsd;
  let fuente = 'BCCR';

  try {
    [compraUsd, ventaUsd] = await Promise.all([
      consultarIndicadorBccrSdde(INDICADOR_COMPRA, fechaInicioVentanaYyyyMmDd, fechaYyyyMmDd, env),
      consultarIndicadorBccrSdde(INDICADOR_VENTA, fechaInicioVentanaYyyyMmDd, fechaYyyyMmDd, env),
    ]);
  } catch (errBccr) {
    try {
      const respaldo = await consultarTipoCambioHacienda();
      compraUsd = respaldo.compraUsd;
      ventaUsd = respaldo.ventaUsd;
      fuente = 'HACIENDA_BCCR';
    } catch (errHacienda) {
      throw new ExternalServiceError(
        `No fue posible sincronizar tipo de cambio (BCCR: ${errBccr.code || 'ERROR'}, Hacienda: ${errHacienda.code || 'ERROR'}).`,
        503,
        'TIPO_CAMBIO_SYNC_FALLIDA'
      );
    }
  }

  await TipoCambio.upsert({
    fecha: fechaIso,
    compra_usd: compraUsd,
    venta_usd: ventaUsd,
    fuente,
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
  consultarTipoCambioHacienda,
  sincronizarTipoCambioDiario,
  sincronizarTipoCambioBccr: sincronizarTipoCambioDiario,
  obtenerTipoCambioVigente,
  TIMEOUT_BCCR_MS,
  HORAS_DEGRADACION_BCCR,
};
