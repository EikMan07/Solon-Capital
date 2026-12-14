'use strict';

const asyncHandler = require('../utils/asyncHandler');
const {
  establecerCookieSesion,
  limpiarCookieSesion,
  establecerCookieOauthTx,
  limpiarCookieOauthTx,
  getOauthTxCookieName,
} = require('../utils/cookies');
const authService = require('../services/authService');
const oauthService = require('../services/oauthService');

const registro = asyncHandler(async (req, res) => {
  const { usuario, sesionToken, csrfToken, preferencias, avatar_data_url } =
    await authService.registrarUsuario(req.body);
  establecerCookieSesion(res, sesionToken);
  return res.status(201).json({ usuario, csrfToken, preferencias, avatar_data_url });
});

const login = asyncHandler(async (req, res) => {
  const { usuario, sesionToken, csrfToken, preferencias, avatar_data_url } =
    await authService.iniciarSesion(req.body);
  establecerCookieSesion(res, sesionToken);
  return res.status(200).json({ usuario, csrfToken, preferencias, avatar_data_url });
});

const yo = asyncHandler(async (req, res) => {
  const sesion = await authService.obtenerSesionActual(req.usuario);
  return res.status(200).json(sesion);
});

const logout = asyncHandler(async (req, res) => {
  await authService.cerrarSesion(req.usuario.id);
  limpiarCookieSesion(res);
  return res.status(204).send();
});

const olvidePassword = asyncHandler(async (req, res) => {
  const resultado = await authService.solicitarRecuperacionPassword(req.body);
  return res.status(200).json(resultado);
});

const restablecerPassword = asyncHandler(async (req, res) => {
  const resultado = await authService.restablecerPasswordConToken(req.body);
  limpiarCookieSesion(res);
  return res.status(200).json(resultado);
});

const oauthProveedores = asyncHandler(async (_req, res) => {
  const proveedores = oauthService.obtenerProveedoresOauthActivos();
  return res.status(200).json(proveedores);
});

const oauthIniciar = asyncHandler(async (req, res) => {
  const origenFrontend = oauthService.resolverOrigenFrontend(req);
  try {
    const { urlAutorizacion, cookieTxValor } = oauthService.iniciarFlujoOauth({
      proveedor: req.params.proveedor,
      origenFrontend,
    });
    establecerCookieOauthTx(res, cookieTxValor);
    return res.redirect(302, urlAutorizacion);
  } catch (err) {
    limpiarCookieOauthTx(res);
    const codigo =
      err?.codigo === 'OAUTH_PROVEEDOR_NO_DISPONIBLE'
        ? 'proveedor_no_disponible'
        : 'error_oauth';
    return res.redirect(302, `${origenFrontend}/login?oauth_error=${codigo}`);
  }
});

const oauthCallback = asyncHandler(async (req, res) => {
  const nombreCookieTx = getOauthTxCookieName();
  const cookieTx =
    req.cookies?.[nombreCookieTx] ||
    req.cookies?.['__Host-oauth_tx'] ||
    req.cookies?.oauth_tx;
  const origenRespaldo = oauthService.resolverOrigenFrontend(req);

  const resultado = await oauthService.procesarCallbackOauth({
    proveedor: req.params.proveedor,
    code: typeof req.query?.code === 'string' ? req.query.code : '',
    state: typeof req.query?.state === 'string' ? req.query.state : '',
    errorProveedor: typeof req.query?.error === 'string' ? req.query.error : '',
    cookieTx,
    origenRespaldo,
  });

  limpiarCookieOauthTx(res);

  if (!resultado.ok) {
    return res.redirect(
      302,
      `${resultado.origenFrontend}/login?oauth_error=${encodeURIComponent(resultado.codigoError)}`
    );
  }

  establecerCookieSesion(res, resultado.sesionToken);
  return res.redirect(302, `${resultado.origenFrontend}${resultado.rutaDestino}`);
});

module.exports = {
  registro,
  login,
  yo,
  logout,
  olvidePassword,
  restablecerPassword,
  oauthProveedores,
  oauthIniciar,
  oauthCallback,
};
