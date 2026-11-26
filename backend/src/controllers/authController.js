'use strict';

const asyncHandler = require('../utils/asyncHandler');
const { establecerCookieSesion, limpiarCookieSesion } = require('../utils/cookies');
const authService = require('../services/authService');

const registro = asyncHandler(async (req, res) => {
  const { usuario, sesionToken, csrfToken } = await authService.registrarUsuario(req.body);
  establecerCookieSesion(res, sesionToken);
  return res.status(201).json({ usuario, csrfToken });
});

const login = asyncHandler(async (req, res) => {
  const { usuario, sesionToken, csrfToken } = await authService.iniciarSesion(req.body);
  establecerCookieSesion(res, sesionToken);
  return res.status(200).json({ usuario, csrfToken });
});

const yo = asyncHandler(async (req, res) => {
  const sesion = authService.obtenerSesionActual(req.usuario);
  return res.status(200).json(sesion);
});

const logout = asyncHandler(async (req, res) => {
  await authService.cerrarSesion(req.usuario.id);
  limpiarCookieSesion(res);
  return res.status(204).send();
});

module.exports = {
  registro,
  login,
  yo,
  logout,
};
