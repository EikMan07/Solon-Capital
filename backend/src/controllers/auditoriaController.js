'use strict';

const asyncHandler = require('../utils/asyncHandler');
const auditoriaService = require('../services/auditoriaService');

const listarBitacoraIa = asyncHandler(async (req, res) => {
  const registros = await auditoriaService.listarBitacoraIa();
  return res.status(200).json({ registros });
});

const listarConsentimientos = asyncHandler(async (req, res) => {
  const consentimientos = await auditoriaService.listarConsentimientosAnonimizados();
  return res.status(200).json({ consentimientos });
});

const listarSolicitudesEliminacion = asyncHandler(async (req, res) => {
  const eliminaciones = await auditoriaService.listarSolicitudesEliminacion();
  return res.status(200).json({ eliminaciones });
});

const generarReporteCumplimiento = asyncHandler(async (req, res) => {
  const idioma = req.body?.idioma || 'es';
  const resultado = await auditoriaService.generarReporteCumplimiento(req.usuario, { idioma });
  return res.status(200).json(resultado);
});

module.exports = {
  listarBitacoraIa,
  listarConsentimientos,
  listarSolicitudesEliminacion,
  generarReporteCumplimiento,
};
