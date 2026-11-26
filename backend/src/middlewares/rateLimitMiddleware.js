'use strict';

const rateLimit = require('express-rate-limit');

function crearRespuestaLimite(mensaje) {
  return {
    error: {
      codigo: 'RATE_LIMIT_EXCEEDED',
      mensaje,
    },
  };
}

const rateLimitGlobal = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: crearRespuestaLimite('Demasiadas peticiones desde esta direccion. Intenta mas tarde.'),
});

const rateLimitAuth = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: crearRespuestaLimite('Demasiados intentos de autenticacion. Espera 15 minutos antes de reintentar.'),
});

const rateLimitIa = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => (req.usuario ? `usr:${req.usuario.id}` : String(req.ip || 'anon')),
  validate: { ip: false },
  message: crearRespuestaLimite('Limite horario de analisis con IA alcanzado. Intenta de nuevo en una hora.'),
});

module.exports = {
  rateLimitGlobal,
  rateLimitAuth,
  rateLimitIa,
};
