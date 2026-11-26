'use strict';

const { Op } = require('sequelize');
const { ComercioConocido } = require('../models');
const { enmascararPii } = require('../utils/piiMasker');

const HACIENDA_AE_URL = 'https://api.hacienda.go.cr/fe/ae';
const TIMEOUT_HACIENDA_MS = 4000;
const TTL_CACHE_HACIENDA_MS = 7 * 24 * 60 * 60 * 1000;

function compactarCedulaJuridica(cedula) {
  if (!cedula || typeof cedula !== 'string') return null;
  const digitos = cedula.replace(/\D/g, '');
  if (/^3\d{9}$/.test(digitos)) {
    return digitos;
  }
  return null;
}

function formatearCedulaJuridica(cedula) {
  const digitos = compactarCedulaJuridica(cedula);
  if (!digitos) return null;
  return `${digitos[0]}-${digitos.slice(1, 4)}-${digitos.slice(4)}`;
}

function mapearEstadoTributario(estadoTexto) {
  if (!estadoTexto || typeof estadoTexto !== 'string') {
    return 'dato_por_validar';
  }
  if (/inactiv|cancel|suspend|moros|desinscri|baja/i.test(estadoTexto)) {
    return 'inactivo';
  }
  if (/inscrit|activ/i.test(estadoTexto)) {
    return 'verificado';
  }
  return 'dato_por_validar';
}

function cacheVigente(comercio, ahora = new Date()) {
  if (!comercio || !comercio.ultima_consulta_hacienda) {
    return false;
  }
  const fechaConsultaMs = new Date(comercio.ultima_consulta_hacienda).getTime();
  return Number.isFinite(fechaConsultaMs) && ahora.getTime() - fechaConsultaMs <= TTL_CACHE_HACIENDA_MS;
}

async function consultarHaciendaEnVivo(cedulaCompacta) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_HACIENDA_MS);

  try {
    const response = await fetch(`${HACIENDA_AE_URL}?identificacion=${encodeURIComponent(cedulaCompacta)}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });

    if (!response.ok) {
      return null;
    }

    const data = await response.json();
    const situacion = data?.situacion || {};
    const estadoTributario = situacion.estado || data?.estado || null;
    const razonSocial = data?.nombre || 'Comercio Consultado Hacienda';
    const actividad =
      Array.isArray(data?.actividades) && data.actividades.length > 0
        ? data.actividades[0]?.descripcion || null
        : null;

    if (!estadoTributario) {
      return null;
    }

    return {
      razon_social: String(razonSocial).slice(0, 180),
      estado_tributario: String(estadoTributario).slice(0, 40),
      actividad_economica: actividad ? String(actividad).slice(0, 200) : null,
    };
  } catch (err) {
    console.warn('[HaciendaService] Consulta degradada:', enmascararPii(err?.message || 'TIMEOUT_O_RED'));
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Resolucion tributaria en 3 niveles:
 * 1) Cedula juridica provista
 * 2) Cache local comercios_conocidos (TTL 7 dias)
 * 3) Consulta en vivo Ministerio de Hacienda (4 s) o degradacion controlada a 'dato_por_validar'
 */
async function validarComercioTributario({ cedulaJuridica = null, comercioNombre = null } = {}) {
  const cedulaCompacta = compactarCedulaJuridica(cedulaJuridica);
  const cedulaFormateada = formatearCedulaJuridica(cedulaJuridica);

  let comercioCache = null;
  if (cedulaFormateada && cedulaCompacta) {
    comercioCache = await ComercioConocido.findOne({
      where: {
        identificacion_tributaria: {
          [Op.in]: [cedulaFormateada, cedulaCompacta],
        },
      },
    });
  } else if (comercioNombre && comercioNombre.trim().length >= 2) {
    const nombreLimpio = comercioNombre.trim();
    comercioCache = await ComercioConocido.findOne({
      where: {
        [Op.or]: [
          { nombre_comercial: { [Op.iLike]: `%${nombreLimpio}%` } },
          { razon_social: { [Op.iLike]: `%${nombreLimpio}%` } },
        ],
      },
    });
  }

  if (comercioCache && cacheVigente(comercioCache)) {
    return {
      comercio_id: comercioCache.id,
      estado_validacion_tributaria: mapearEstadoTributario(comercioCache.estado_tributario),
      comercio: comercioCache,
    };
  }

  const cedulaParaConsultar =
    cedulaCompacta || compactarCedulaJuridica(comercioCache?.identificacion_tributaria || null);

  if (!cedulaParaConsultar) {
    return {
      comercio_id: comercioCache ? comercioCache.id : null,
      estado_validacion_tributaria: 'dato_por_validar',
      comercio: comercioCache,
    };
  }

  const resultadoVivo = await consultarHaciendaEnVivo(cedulaParaConsultar);
  if (!resultadoVivo) {
    return {
      comercio_id: comercioCache ? comercioCache.id : null,
      estado_validacion_tributaria: 'dato_por_validar',
      comercio: comercioCache,
    };
  }

  const cedulaGuardar = formatearCedulaJuridica(cedulaParaConsultar);
  const ahora = new Date();

  if (comercioCache) {
    comercioCache.razon_social = resultadoVivo.razon_social;
    comercioCache.estado_tributario = resultadoVivo.estado_tributario;
    comercioCache.actividad_economica = resultadoVivo.actividad_economica;
    comercioCache.ultima_consulta_hacienda = ahora;
    await comercioCache.save();
  } else {
    comercioCache = await ComercioConocido.create({
      nombre_comercial: (comercioNombre || resultadoVivo.razon_social).slice(0, 120),
      razon_social: resultadoVivo.razon_social,
      identificacion_tributaria: cedulaGuardar,
      estado_tributario: resultadoVivo.estado_tributario,
      actividad_economica: resultadoVivo.actividad_economica,
      ultima_consulta_hacienda: ahora,
    });
  }

  return {
    comercio_id: comercioCache.id,
    estado_validacion_tributaria: mapearEstadoTributario(resultadoVivo.estado_tributario),
    comercio: comercioCache,
  };
}

module.exports = {
  validarComercioTributario,
  compactarCedulaJuridica,
  formatearCedulaJuridica,
  mapearEstadoTributario,
  TIMEOUT_HACIENDA_MS,
  TTL_CACHE_HACIENDA_MS,
};
