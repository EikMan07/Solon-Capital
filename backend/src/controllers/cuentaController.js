'use strict';

const asyncHandler = require('../utils/asyncHandler');
const { limpiarCookieSesion } = require('../utils/cookies');
const cuentaService = require('../services/cuentaService');

const eliminarCuenta = asyncHandler(async (req, res) => {
  const resultado = await cuentaService.eliminarCuentaDefinitiva(req.usuario.id, req.body.password);
  limpiarCookieSesion(res);
  return res.status(200).json(resultado);
});

module.exports = {
  eliminarCuenta,
};
