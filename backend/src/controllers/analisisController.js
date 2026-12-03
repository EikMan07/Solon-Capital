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

const actualizar = asyncHandler(async (req, res) => {
  const analisisId = Number(req.params.id);
  const resultado = await analisisService.actualizarAnalisis(req.usuario, analisisId, req.body);
  return res.status(200).json(resultado);
});

const eliminar = asyncHandler(async (req, res) => {
  const analisisId = Number(req.params.id);
  const resultado = await analisisService.eliminarAnalisis(req.usuario.id, analisisId);
  return res.status(200).json(resultado);
});

const resumenSalud = asyncHandler(async (req, res) => {
  const analisisId = Number(req.params.id);
  const resultado = await analisisService.generarResumenSalud(req.usuario, analisisId);
  return res.status(200).json(resultado);
});

const auditarClausulas = asyncHandler(async (req, res) => {
  const analisisId = Number(req.params.id);
  const resultado = await analisisService.auditarClausulasAnalisis(
    req.usuario,
    analisisId,
    req.body.texto_clausulas
  );
  return res.status(200).json(resultado);
});

const compararPrecios = asyncHandler(async (req, res) => {
  const analisisId = Number(req.params.id);
  const resultado = await analisisService.compararPreciosAnalisis(req.usuario, analisisId);
  return res.status(200).json(resultado);
});

const simularAmortizacion = asyncHandler(async (req, res) => {
  const analisisId = Number(req.params.id);
  const resultado = await analisisService.simularAmortizacionAnalisis(
    req.usuario,
    analisisId,
    req.body.abono_extra_mensual,
    req.body.penalizacion_anticipada_pct
  );
  return res.status(201).json(resultado);
});

module.exports = {
  escanear,
  calcular,
  listar,
  obtenerPorId,
  actualizar,
  eliminar,
  resumenSalud,
  auditarClausulas,
  compararPrecios,
  simularAmortizacion,
};
