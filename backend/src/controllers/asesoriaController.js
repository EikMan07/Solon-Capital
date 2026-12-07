'use strict';

const asyncHandler = require('../utils/asyncHandler');
const asesoriaService = require('../services/asesoriaService');

const solicitar = asyncHandler(async (req, res) => {
  const caso = await asesoriaService.solicitarAsesoria(req.usuario, req.body);
  return res.status(201).json({ caso });
});

const listarCasos = asyncHandler(async (req, res) => {
  const casos = await asesoriaService.listarCasosAsesoria(req.usuario);
  return res.status(200).json({ casos });
});

const revocar = asyncHandler(async (req, res) => {
  const casoId = Number(req.params.id);
  const caso = await asesoriaService.revocarAsesoria(req.usuario, casoId);
  return res.status(200).json({ caso });
});

const recomendar = asyncHandler(async (req, res) => {
  const casoId = Number(req.params.id);
  const caso = await asesoriaService.registrarRecomendacionAsesor(req.usuario, casoId, req.body);
  return res.status(200).json({ caso });
});

const generarBorradorIa = asyncHandler(async (req, res) => {
  const casoId = Number(req.params.id);
  const resultado = await asesoriaService.generarBorradorIaCaso(req.usuario, casoId);
  return res.status(200).json(resultado);
});

module.exports = {
  solicitar,
  listarCasos,
  revocar,
  recomendar,
  generarBorradorIa,
};
