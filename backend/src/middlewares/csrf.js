'use strict';

const crypto = require('crypto');
const { getEnv, obtenerOrigenesPermitidos } = require('../config/env');

const METODOS_MUTABLES = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const VIGENCIA_CSRF_MS = 8 * 60 * 60 * 1000;

/**
 * Capa 2 anti-CSRF: verifica Origin / Referer frente a FRONTEND_URL y CORS_ORIGIN en metodos mutables.
 */
function verificarOrigen(req, res, next) {
  if (!METODOS_MUTABLES.has(req.method)) {
    return next();
  }

  const env = getEnv();
  let allowedOrigins;
  try {
    allowedOrigins = new Set(obtenerOrigenesPermitidos(env));
  } catch (err) {
    return next(err);
  }

  const origen = req.headers.origin;
  const referer = req.headers.referer;

  if (origen) {
    if (!allowedOrigins.has(origen)) {
      return res.status(403).json({
        error: {
          codigo: 'ORIGEN_NO_PERMITIDO',
          mensaje: 'Peticion bloqueada por seguridad de origen.',
        },
      });
    }
    return next();
  }

  if (referer) {
    try {
      const refererUrl = new URL(referer);
      if (!allowedOrigins.has(refererUrl.origin)) {
        return res.status(403).json({
          error: {
            codigo: 'ORIGEN_NO_PERMITIDO',
            mensaje: 'Peticion bloqueada por seguridad de origen (referer).',
          },
        });
      }
      return next();
    } catch (err) {
      return res.status(403).json({
        error: {
          codigo: 'ORIGEN_NO_PERMITIDO',
          mensaje: 'Cabecera Referer malformada.',
        },
      });
    }
  }

  // En pruebas unitarias/Supertest puede omitirse Origin cuando no se prueba esa regla;
  // en desarrollo y produccion toda peticion web mutable exige Origin o Referer.
  if (env.NODE_ENV === 'test') {
    return next();
  }

  return res.status(403).json({
    error: {
      codigo: 'ORIGEN_AUSENTE',
      mensaje: 'Falta cabecera de origen requerida para metodos mutables.',
    },
  });
}

/**
 * Genera token anti-CSRF firmado con HMAC-SHA256 ligado al usuario: `<timestamp>.<hmac>`.
 */
function generarTokenCsrf(usuarioId) {
  const { CSRF_SECRET } = getEnv();
  const timestamp = Date.now().toString();
  const datos = `${usuarioId}:${timestamp}`;
  const hmac = crypto.createHmac('sha256', CSRF_SECRET).update(datos).digest('hex');
  return `${timestamp}.${hmac}`;
}

/**
 * Capa 3 anti-CSRF: valida X-CSRF-Token en tiempo constante despues de authMiddleware.
 */
function verificarCsrf(req, res, next) {
  if (!METODOS_MUTABLES.has(req.method)) {
    return next();
  }

  const tokenRecibido = req.headers['x-csrf-token'];
  if (!tokenRecibido || typeof tokenRecibido !== 'string') {
    return res.status(403).json({
      error: {
        codigo: 'CSRF_TOKEN_AUSENTE',
        mensaje: 'Falta el token anti-CSRF en la cabecera X-CSRF-Token.',
      },
    });
  }

  const partes = tokenRecibido.split('.');
  if (partes.length !== 2 || !partes[0] || !partes[1]) {
    return res.status(403).json({
      error: {
        codigo: 'CSRF_TOKEN_INVALIDO',
        mensaje: 'Formato de token anti-CSRF invalido.',
      },
    });
  }

  const [timestampStr, hmacRecibido] = partes;
  const timestamp = Number.parseInt(timestampStr, 10);
  const ahora = Date.now();

  if (!Number.isFinite(timestamp) || String(timestamp) !== timestampStr || ahora - timestamp > VIGENCIA_CSRF_MS || timestamp > ahora + 60000) {
    return res.status(403).json({
      error: {
        codigo: 'CSRF_TOKEN_EXPIRADO',
        mensaje: 'El token anti-CSRF ha expirado. Recarga o inicia sesion nuevamente.',
      },
    });
  }

  const usuarioId = req.usuario?.id;
  if (!usuarioId) {
    return res.status(401).json({
      error: {
        codigo: 'TOKEN_AUSENTE',
        mensaje: 'Se requiere sesion autenticada antes de validar CSRF.',
      },
    });
  }

  const { CSRF_SECRET } = getEnv();
  const hmacEsperado = crypto.createHmac('sha256', CSRF_SECRET).update(`${usuarioId}:${timestampStr}`).digest('hex');
  const bufRecibido = Buffer.from(hmacRecibido, 'utf8');
  const bufEsperado = Buffer.from(hmacEsperado, 'utf8');

  if (bufRecibido.length !== bufEsperado.length || !crypto.timingSafeEqual(bufRecibido, bufEsperado)) {
    return res.status(403).json({
      error: {
        codigo: 'CSRF_TOKEN_INVALIDO',
        mensaje: 'Token anti-CSRF invalido o adulterado.',
      },
    });
  }

  return next();
}

module.exports = {
  verificarOrigen,
  generarTokenCsrf,
  verificarCsrf,
  VIGENCIA_CSRF_MS,
};
