'use strict';

const crypto = require('crypto');
const { getEnv } = require('../config/env');
const { UnauthorizedError } = require('../utils/errors');

function webhookAuthMiddleware(req, res, next) {
  const firmaRecibida = req.headers['x-n8n-secret'];
  if (!firmaRecibida || typeof firmaRecibida !== 'string') {
    return next(new UnauthorizedError('Credencial de webhook ausente.', 'WEBHOOK_NO_AUTORIZADO'));
  }

  const { N8N_WEBHOOK_SECRET } = getEnv();
  const bufRecibido = Buffer.from(firmaRecibida, 'utf8');
  const bufEsperado = Buffer.from(N8N_WEBHOOK_SECRET, 'utf8');

  if (bufRecibido.length !== bufEsperado.length || !crypto.timingSafeEqual(bufRecibido, bufEsperado)) {
    return next(new UnauthorizedError('Credencial de webhook invalida.', 'WEBHOOK_NO_AUTORIZADO'));
  }

  return next();
}

module.exports = webhookAuthMiddleware;
module.exports.webhookAuthMiddleware = webhookAuthMiddleware;
