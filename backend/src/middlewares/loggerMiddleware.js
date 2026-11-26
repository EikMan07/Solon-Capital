'use strict';

const { enmascararPii } = require('../utils/piiMasker');

/**
 * Registra cada peticion HTTP al finalizar la respuesta aplicando enmascaramiento PII.
 * Nunca imprime cabeceras, cookies, cuerpos ni credenciales.
 */
function loggerMiddleware(req, res, next) {
  const inicio = process.hrtime.bigint();

  res.on('finish', () => {
    const duracionMs = Number(process.hrtime.bigint() - inicio) / 1e6;
    const rutaBase = (req.originalUrl || req.url || '/').split('?')[0];
    const rutaSegura = enmascararPii(rutaBase);
    console.info(`[HTTP] ${req.method} ${rutaSegura} ${res.statusCode} ${duracionMs.toFixed(1)}ms`);
  });

  next();
}

module.exports = loggerMiddleware;
module.exports.loggerMiddleware = loggerMiddleware;
