'use strict';

const asyncHandler = require('../utils/asyncHandler');
const adminService = require('../services/adminService');

const sincronizarBccr = asyncHandler(async (req, res) => {
  const resultado = await adminService.sincronizarBccrYAlertarDesdeWebhook();
  return res.status(200).json(resultado);
});

module.exports = {
  sincronizarBccr,
};
