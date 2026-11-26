'use strict';

const asyncHandler = require('../utils/asyncHandler');
const analisisService = require('../services/analisisService');

const escanear = asyncHandler(async (req, res) => {
  try {
    const resultado = await analisisService.escanearEtiqueta(
      req.usuario,
      req.file.buffer,
      req.imagenMimeDetectado
    );
    return res.status(200).json(resultado);
  } finally {
    if (req.file) {
      req.file.buffer = null;
    }
  }
});

const calcular = asyncHandler(async (req, res) => {
  const analisis = await analisisService.calcularYGuardarAnalisis(req.usuario, req.body);
  return res.status(201).json({ analisis });
});

const listar = asyncHandler(async (req, res) => {
  const analisis = await analisisService.listarAnalisisUsuario(req.usuario.id);
  return res.status(200).json({ analisis });
});

const obtenerPorId = asyncHandler(async (req, res) => {
  const analisisId = Number(req.params.id);
  const analisis = await analisisService.obtenerAnalisisPorId(req.usuario.id, analisisId);
  return res.status(200).json({ analisis });
});

const resumenSalud = asyncHandler(async (req, res) => {
  const analisisId = Number(req.params.id);
  const resultado = await analisisService.generarResumenSalud(req.usuario, analisisId);
  return res.status(200).json(resultado);
});

module.exports = {
  escanear,
  calcular,
  listar,
  obtenerPorId,
  resumenSalud,
};
