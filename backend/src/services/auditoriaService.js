'use strict';

const { Op } = require('sequelize');
const {
  BitacoraAgenteIa,
  ConsentimientoLegal,
  SolicitudEliminacion,
} = require('../models');
const cumplimientoLey8968Agent = require('./ia/cumplimientoLey8968Agent');

async function listarBitacoraIa({ limite = 100 } = {}) {
  return BitacoraAgenteIa.findAll({
    attributes: [
      'id',
      'hash_usuario_anonimo',
      'codigo_agente',
      'modelo_groq',
      'latencia_ms',
      'tokens_entrada',
      'tokens_salida',
      'estado',
      'resumen_sin_pii',
      'created_at',
    ],
    order: [['created_at', 'DESC']],
    limit: limite,
  });
}

async function listarConsentimientosAnonimizados({ limite = 100 } = {}) {
  return ConsentimientoLegal.findAll({
    attributes: [
      'id',
      'hash_usuario_anonimo',
      'tipo',
      'version_documento',
      'otorgado',
      'otorgado_en',
      'revocado_en',
      'created_at',
    ],
    order: [['created_at', 'DESC']],
    limit: limite,
  });
}

async function listarSolicitudesEliminacion({ limite = 100 } = {}) {
  return SolicitudEliminacion.findAll({
    attributes: ['id', 'hash_usuario_anonimo', 'estado', 'webhook_n8n_enviado', 'ejecutada_en', 'created_at'],
    order: [['ejecutada_en', 'DESC']],
    limit: limite,
  });
}

async function generarReporteCumplimiento(auditor, { idioma = 'es' } = {}) {
  const [
    totalEjecucionesIa,
    ejecucionesFallidas,
    consentimientosActivos,
    consentimientosAnonimizados,
    totalEliminaciones,
    eliminacionesSinCorreo,
  ] = await Promise.all([
    BitacoraAgenteIa.count(),
    BitacoraAgenteIa.count({ where: { estado: { [Op.in]: ['error', 'rate_limit'] } } }),
    ConsentimientoLegal.count({ where: { otorgado: true, revocado_en: { [Op.is]: null } } }),
    ConsentimientoLegal.count({ where: { usuario_id: { [Op.is]: null } } }),
    SolicitudEliminacion.count(),
    SolicitudEliminacion.count({ where: { estado: 'completada_sin_correo' } }),
  ]);

  const metricasGobernanza = {
    total_ejecuciones_ia: totalEjecucionesIa,
    ejecuciones_error_o_rate_limit: ejecucionesFallidas,
    consentimientos_activos: consentimientosActivos,
    consentimientos_anonimizados: consentimientosAnonimizados,
    total_eliminaciones: totalEliminaciones,
    eliminaciones_sin_correo: eliminacionesSinCorreo,
  };

  const reporte = await cumplimientoLey8968Agent.generarReporteCumplimientoIa({
    usuarioId: auditor.id,
    metricasGobernanza,
    idioma,
  });

  return {
    metricas: metricasGobernanza,
    reporte,
  };
}

module.exports = {
  listarBitacoraIa,
  listarConsentimientosAnonimizados,
  listarSolicitudesEliminacion,
  generarReporteCumplimiento,
};
