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

function obtenerCupoHorarioIa() {
  const configurado = Number.parseInt(process.env.IA_RATE_LIMIT_MAX || '', 10);
  if (Number.isInteger(configurado) && configurado > 0) {
    return configurado;
  }
  return process.env.NODE_ENV === 'production' ? 60 : 180;
}

const rateLimitGlobal = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: crearRespuestaLimite('Demasiadas peticiones desde esta dirección. Intenta más tarde.'),
});

const rateLimitAuth = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: crearRespuestaLimite('Demasiados intentos de autenticación. Espera 15 minutos antes de reintentar.'),
});

const rateLimitIa = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: () => obtenerCupoHorarioIa(),
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => (req.usuario ? `usr:${req.usuario.id}` : String(req.ip || 'anon')),
  validate: { ip: false },
  message: crearRespuestaLimite('Límite horario de análisis con inteligencia artificial alcanzado. Intenta de nuevo en una hora.'),
});

module.exports = {
  rateLimitGlobal,
  rateLimitAuth,
  rateLimitIa,
  obtenerCupoHorarioIa,
};
