'use strict';

const asyncHandler = require('../utils/asyncHandler');
const { limpiarCookieSesion } = require('../utils/cookies');
const cuentaService = require('../services/cuentaService');

const eliminarCuenta = asyncHandler(async (req, res) => {
  const resultado = await cuentaService.eliminarCuentaDefinitiva(req.usuario.id, {
    password: req.body.password ?? req.body.password_actual,
    confirmacion_texto: req.body.confirmacion_texto,
  });
  limpiarCookieSesion(res);
  return res.status(200).json(resultado);
});

module.exports = {
  eliminarCuenta,
};
