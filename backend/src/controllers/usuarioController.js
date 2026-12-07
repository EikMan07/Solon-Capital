'use strict';

const asyncHandler = require('../utils/asyncHandler');
const preferenciasService = require('../services/preferenciasService');

const obtenerPreferencias = asyncHandler(async (req, res) => {
  const resultado = await preferenciasService.obtenerPerfilYPreferencias(req.usuario);
  return res.status(200).json(resultado);
});

const actualizarPerfilBasico = asyncHandler(async (req, res) => {
  const resultado = await preferenciasService.actualizarPerfilBasico(req.usuario.id, req.body);
  return res.status(200).json(resultado);
});

const actualizarPreferencias = asyncHandler(async (req, res) => {
  const resultado = await preferenciasService.actualizarPreferencias(req.usuario.id, req.body);
  return res.status(200).json(resultado);
});

const subirAvatar = asyncHandler(async (req, res) => {
  try {
    const resultado = await preferenciasService.actualizarAvatar(
      req.usuario.id,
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

const eliminarAvatar = asyncHandler(async (req, res) => {
  const resultado = await preferenciasService.eliminarAvatar(req.usuario.id);
  return res.status(200).json(resultado);
});

const marcarConsejoDiarioVisto = asyncHandler(async (req, res) => {
  const resultado = await preferenciasService.marcarConsejoDiarioVisto(
    req.usuario.id,
    req.body || {}
  );
  return res.status(200).json(resultado);
});

module.exports = {
  obtenerPreferencias,
  actualizarPerfilBasico,
  actualizarPreferencias,
  subirAvatar,
  eliminarAvatar,
  marcarConsejoDiarioVisto,
};
