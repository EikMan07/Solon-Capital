'use strict';

const jwt = require('jsonwebtoken');
const { getEnv } = require('../config/env');
const { Usuario } = require('../models');
const { getCookieName, establecerCookieSesion, limpiarCookieSesion } = require('../utils/cookies');
const { UnauthorizedError } = require('../utils/errors');

const TOPE_ABSOLUTO_SESION_SEG = 8 * 60 * 60;

/**
 * Firma un JWT de sesion con expiracion deslizante (25m) y timestamp de inicio absoluto (ssa).
 */
function firmarTokenSesion({ id, rol, token_version: tokenVersion, ssa }) {
  const { JWT_SECRET, JWT_EXPIRES_IN, JWT_ISSUER, JWT_AUDIENCE } = getEnv();
  const inicioSesion = Number.isFinite(ssa) ? ssa : Math.floor(Date.now() / 1000);
  const payload = { id, rol, tv: tokenVersion, ssa: inicioSesion };
  return jwt.sign(payload, JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: JWT_EXPIRES_IN,
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
  });
}

/**
 * Verifica JWT desde cookie HttpOnly, valida tope de 8 h, consulta usuario y token_version en BD,
 * y renueva la sesion de forma deslizante.
 */
async function authMiddleware(req, res, next) {
  try {
    const nombreCookie = getCookieName();
    const token =
      req.cookies?.[nombreCookie] || req.cookies?.['__Host-sid'] || req.cookies?.sid;

    if (!token) {
      return next(new UnauthorizedError('No has iniciado sesion o la sesion ha expirado.', 'TOKEN_AUSENTE'));
    }

    const { JWT_SECRET, JWT_ISSUER, JWT_AUDIENCE } = getEnv();
    let payload;
    try {
      payload = jwt.verify(token, JWT_SECRET, {
        algorithms: ['HS256'],
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE,
      });
    } catch (error) {
      limpiarCookieSesion(res);
      const expirado = error.name === 'TokenExpiredError';
      return next(
        new UnauthorizedError(
          expirado
            ? 'Tu sesion expiro por inactividad. Inicia sesion de nuevo.'
            : 'Token de sesion invalido o adulterado.',
          expirado ? 'TOKEN_EXPIRADO' : 'TOKEN_INVALIDO'
        )
      );
    }

    const ahoraSeg = Math.floor(Date.now() / 1000);
    if (!Number.isFinite(payload.ssa) || ahoraSeg - payload.ssa > TOPE_ABSOLUTO_SESION_SEG) {
      limpiarCookieSesion(res);
      return next(
        new UnauthorizedError(
          'Tu sesion alcanzo el limite maximo de 8 horas. Inicia sesion nuevamente.',
          'TOKEN_EXPIRADO'
        )
      );
    }

    const usuario = await Usuario.findByPk(payload.id);
    if (!usuario || usuario.token_version !== payload.tv) {
      limpiarCookieSesion(res);
      return next(new UnauthorizedError('Sesion invalida o expirada.', 'TOKEN_EXPIRADO'));
    }

    req.usuario = usuario;
    req.sesionIniciadaEn = payload.ssa;

    const nuevoToken = firmarTokenSesion({
      id: usuario.id,
      rol: usuario.rol,
      token_version: usuario.token_version,
      ssa: payload.ssa,
    });
    establecerCookieSesion(res, nuevoToken);

    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = authMiddleware;
module.exports.authMiddleware = authMiddleware;
module.exports.firmarTokenSesion = firmarTokenSesion;
module.exports.TOPE_ABSOLUTO_SESION_SEG = TOPE_ABSOLUTO_SESION_SEG;
