'use strict';

const asyncHandler = require('../utils/asyncHandler');
const { establecerCookieSesion, limpiarCookieSesion } = require('../utils/cookies');
const authService = require('../services/authService');

const registro = asyncHandler(async (req, res) => {
  const { usuario, sesionToken, csrfToken, preferencias, avatar_data_url } =
    await authService.registrarUsuario(req.body);
  establecerCookieSesion(res, sesionToken);
  return res.status(201).json({ usuario, csrfToken, preferencias, avatar_data_url });
});

const login = asyncHandler(async (req, res) => {
  const { usuario, sesionToken, csrfToken, preferencias, avatar_data_url } =
    await authService.iniciarSesion(req.body);
  establecerCookieSesion(res, sesionToken);
  return res.status(200).json({ usuario, csrfToken, preferencias, avatar_data_url });
});

const yo = asyncHandler(async (req, res) => {
  const sesion = await authService.obtenerSesionActual(req.usuario);
  return res.status(200).json(sesion);
});

const logout = asyncHandler(async (req, res) => {
  await authService.cerrarSesion(req.usuario.id);
  limpiarCookieSesion(res);
  return res.status(204).send();
});

const olvidePassword = asyncHandler(async (req, res) => {
  const resultado = await authService.solicitarRecuperacionPassword(req.body);
  return res.status(200).json(resultado);
});

const restablecerPassword = asyncHandler(async (req, res) => {
  const resultado = await authService.restablecerPasswordConToken(req.body);
  limpiarCookieSesion(res);
  return res.status(200).json(resultado);
});

module.exports = {
  registro,
  login,
  yo,
  logout,
  olvidePassword,
  restablecerPassword,
};
