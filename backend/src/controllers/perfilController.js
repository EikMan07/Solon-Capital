'use strict';

const asyncHandler = require('../utils/asyncHandler');
const perfilService = require('../services/perfilService');

const obtenerPerfil = asyncHandler(async (req, res) => {
  const perfil = await perfilService.obtenerPerfil(req.usuario.id);
  return res.status(200).json({ perfil });
});

const actualizarPerfil = asyncHandler(async (req, res) => {
  const perfil = await perfilService.actualizarPerfil(req.usuario.id, req.body);
  return res.status(200).json({ perfil });
});

const listarDeudas = asyncHandler(async (req, res) => {
  const deudas = await perfilService.listarDeudas(req.usuario.id);
  return res.status(200).json({ deudas });
});

const crearDeuda = asyncHandler(async (req, res) => {
  const deuda = await perfilService.crearDeuda(req.usuario.id, req.body);
  return res.status(201).json({ deuda });
});

const actualizarDeuda = asyncHandler(async (req, res) => {
  const deudaId = Number(req.params.id);
  const deuda = await perfilService.actualizarDeuda(req.usuario.id, deudaId, req.body);
  return res.status(200).json({ deuda });
});

const registrarPagoDeuda = asyncHandler(async (req, res) => {
  const deudaId = Number(req.params.id);
  const resultado = await perfilService.registrarPagoDeuda(req.usuario.id, deudaId, req.body);
  return res.status(200).json(resultado);
});

const eliminarDeuda = asyncHandler(async (req, res) => {
  const deudaId = Number(req.params.id);
  await perfilService.eliminarDeuda(req.usuario.id, deudaId);
  return res.status(204).send();
});

module.exports = {
  obtenerPerfil,
  actualizarPerfil,
  listarDeudas,
  crearDeuda,
  actualizarDeuda,
  registrarPagoDeuda,
  eliminarDeuda,
};
