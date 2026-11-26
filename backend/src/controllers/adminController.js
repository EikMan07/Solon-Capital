'use strict';

const asyncHandler = require('../utils/asyncHandler');
const adminService = require('../services/adminService');

const listarUsuarios = asyncHandler(async (req, res) => {
  const usuarios = await adminService.listarUsuarios();
  return res.status(200).json({ usuarios });
});

const cambiarRol = asyncHandler(async (req, res) => {
  const usuarioObjetivoId = Number(req.params.id);
  const usuario = await adminService.cambiarRolUsuario(req.usuario.id, usuarioObjetivoId, req.body.rol);
  return res.status(200).json({ usuario });
});

const listarParametros = asyncHandler(async (req, res) => {
  const parametros = await adminService.listarParametros();
  return res.status(200).json({ parametros });
});

const actualizarParametro = asyncHandler(async (req, res) => {
  const parametro = await adminService.actualizarParametro(
    req.usuario.id,
    req.body.clave,
    req.body.valor
  );
  return res.status(200).json({ parametro });
});

const sincronizarBccr = asyncHandler(async (req, res) => {
  const resultado = await adminService.sincronizarBccrManual();
  return res.status(200).json(resultado);
});

const generarReporteEjecutivo = asyncHandler(async (req, res) => {
  const resultado = await adminService.generarReporteEjecutivo(req.usuario);
  return res.status(200).json(resultado);
});

module.exports = {
  listarUsuarios,
  cambiarRol,
  listarParametros,
  actualizarParametro,
  sincronizarBccr,
  generarReporteEjecutivo,
};
