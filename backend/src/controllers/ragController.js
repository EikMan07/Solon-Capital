'use strict';

const asyncHandler = require('../utils/asyncHandler');
const ragService = require('../services/ragService');

const consultar = asyncHandler(async (req, res) => {
  const resultado = await ragService.consultarConsejeroRag(req.usuario, req.body.pregunta);
  return res.status(200).json(resultado);
});

module.exports = {
  consultar,
};
