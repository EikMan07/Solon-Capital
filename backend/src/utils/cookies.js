'use strict';

const { getEnv } = require('../config/env');

const DURACION_SESION_MS = 25 * 60 * 1000;
const DURACION_OAUTH_TX_MS = 10 * 60 * 1000;

function getCookieName() {
  return process.env.NODE_ENV === 'production' ? '__Host-sid' : 'sid';
}

function getOauthTxCookieName() {
  return process.env.NODE_ENV === 'production' ? '__Host-oauth_tx' : 'oauth_tx';
}

function getCookieOptions() {
  const env = getEnv();
  return {
    httpOnly: true,
    secure: Boolean(env.COOKIE_SECURE),
    sameSite: env.COOKIE_SAMESITE,
    path: '/',
  };
}

function validarConfiguracionCookies() {
  const isProd = process.env.NODE_ENV === 'production';
  const nombre = getCookieName();
  const opciones = getCookieOptions();

  if (isProd && !opciones.secure) {
    throw new Error('[Seguridad] En NODE_ENV=production la cookie de sesion exige Secure=true.');
  }
  if (opciones.sameSite === 'none' && !opciones.secure) {
    throw new Error('[Seguridad] SameSite=None exige obligatoriamente Secure=true.');
  }
  if ((nombre.startsWith('__Host-') || nombre.startsWith('__Secure-')) && !opciones.secure) {
    throw new Error(`[Seguridad] El prefijo de cookie ${nombre} exige Secure=true.`);
  }
}

function establecerCookieSesion(res, valorSesion) {
  const nombre = getCookieName();
  const opciones = getCookieOptions();
  res.cookie(nombre, valorSesion, {
    httpOnly: true,
    secure: opciones.secure,
    sameSite: opciones.sameSite,
    path: opciones.path,
    maxAge: DURACION_SESION_MS,
  });
}

function limpiarCookieSesion(res) {
  const nombre = getCookieName();
  const opciones = getCookieOptions();
  res.clearCookie(nombre, {
    httpOnly: true,
    secure: opciones.secure,
    sameSite: opciones.sameSite,
    path: opciones.path,
  });
}

function establecerCookieOauthTx(res, valorTx) {
  const nombre = getOauthTxCookieName();
  const opciones = getCookieOptions();
  res.cookie(nombre, valorTx, {
    httpOnly: true,
    secure: opciones.secure,
    sameSite: 'lax',
    path: '/',
    maxAge: DURACION_OAUTH_TX_MS,
  });
}

function limpiarCookieOauthTx(res) {
  const nombre = getOauthTxCookieName();
  const opciones = getCookieOptions();
  res.clearCookie(nombre, {
    httpOnly: true,
    secure: opciones.secure,
    sameSite: 'lax',
    path: '/',
  });
}

module.exports = {
  DURACION_SESION_MS,
  DURACION_OAUTH_TX_MS,
  getCookieName,
  getOauthTxCookieName,
  getCookieOptions,
  validarConfiguracionCookies,
  establecerCookieSesion,
  limpiarCookieSesion,
  establecerCookieOauthTx,
  limpiarCookieOauthTx,
  setCookieSesion: establecerCookieSesion,
  clearCookieSesion: limpiarCookieSesion,
};
