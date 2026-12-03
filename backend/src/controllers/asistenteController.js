'use strict';

const asyncHandler = require('../utils/asyncHandler');
const asistenteFinancieroService = require('../services/asistenteFinancieroService');

const obtenerContexto = asyncHandler(async (req, res) => {
  const contexto = await asistenteFinancieroService.obtenerContextoFinancieroUsuario(req.usuario.id);
  return res.status(200).json({
    contexto_financiero: contexto,
  });
});

const conversar = asyncHandler(async (req, res) => {
  const mensaje = req.body.mensaje;
  const historial = Array.isArray(req.body.historial) ? req.body.historial : [];
  const resultado = await asistenteFinancieroService.conversarConAsistente(req.usuario, {
    mensaje,
    historial,
  });
  return res.status(200).json(resultado);
});

module.exports = {
  obtenerContexto,
  conversar,
};
