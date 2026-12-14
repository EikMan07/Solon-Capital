'use strict';

const crypto = require('crypto');
const {
  getEnv,
  obtenerOrigenesPermitidos,
  obtenerCredencialesOauth,
  obtenerProveedoresOauthActivos,
} = require('../config/env');
const {
  sequelize,
  Usuario,
  IdentidadOauth,
  PreferenciaUsuario,
  ConsentimientoLegal,
} = require('../models');
const { firmarTokenSesion } = require('../middlewares/authMiddleware');
const { AppError } = require('../utils/errors');
const emailService = require('./emailService');
const n8nClientService = require('./n8nClientService');

const PROVEEDORES_VALIDOS = new Set(['google', 'github']);
const TIMEOUT_OAUTH_MS = 8000;
const VIGENCIA_OAUTH_TX_MS = 10 * 60 * 1000;

function validarOrigenContraLista(candidato, origenesPermitidos) {
  if (!candidato || typeof candidato !== 'string') return '';
  try {
    const url = new URL(candidato);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return '';
    }
    return origenesPermitidos.has(url.origin) ? url.origin : '';
  } catch (_err) {
    return '';
  }
}

function resolverOrigenFrontend(req) {
  const env = getEnv();
  const origenesPermitidos = new Set(obtenerOrigenesPermitidos(env));
  const origenPorDefecto = new URL(env.FRONTEND_URL).origin;

  const forwardedHostRaw = req?.headers?.['x-forwarded-host'];
  if (typeof forwardedHostRaw === 'string' && forwardedHostRaw.trim()) {
    const host = forwardedHostRaw.split(',')[0].trim();
    const protoRaw = req?.headers?.['x-forwarded-proto'];
    const proto =
      typeof protoRaw === 'string' && protoRaw.trim()
        ? protoRaw.split(',')[0].trim().toLowerCase()
        : 'https';
    if (proto === 'http' || proto === 'https') {
      const originValidado = validarOrigenContraLista(`${proto}://${host}`, origenesPermitidos);
      if (originValidado) return originValidado;
    }
  }

  const originHeader = req?.headers?.origin;
  const originValidado = validarOrigenContraLista(originHeader, origenesPermitidos);
  if (originValidado) {
    return originValidado;
  }

  return origenPorDefecto;
}

function construirRedirectUri(origenFrontend, proveedor) {
  const base = String(origenFrontend || '').replace(/\/+$/, '');
  return `${base}/api/auth/oauth/${proveedor}/callback`;
}

function rutaInicioPorRol(rol) {
  if (rol === 'administrador') return '/admin';
  if (rol === 'asesor_financiero') return '/asesor';
  if (rol === 'auditor_gobernanza') return '/auditoria';
  return '/panel';
}

function firmarTxOauth(payload) {
  const { CSRF_SECRET } = getEnv();
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const firmaHex = crypto.createHmac('sha256', CSRF_SECRET).update(payloadB64).digest('hex');
  return `${payloadB64}.${firmaHex}`;
}

function verificarTxOauth(cookieValor) {
  if (!cookieValor || typeof cookieValor !== 'string') {
    return null;
  }

  const partes = cookieValor.split('.');
  if (partes.length !== 2 || !partes[0] || !partes[1]) {
    return null;
  }

  const [payloadB64, firmaRecibida] = partes;
  const { CSRF_SECRET } = getEnv();
  const firmaEsperada = crypto.createHmac('sha256', CSRF_SECRET).update(payloadB64).digest('hex');

  const bufRecibida = Buffer.from(firmaRecibida, 'utf8');
  const bufEsperada = Buffer.from(firmaEsperada, 'utf8');
  if (
    bufRecibida.length !== bufEsperada.length ||
    !crypto.timingSafeEqual(bufRecibida, bufEsperada)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !Number.isFinite(parsed.exp) ||
      Date.now() > parsed.exp
    ) {
      return null;
    }
    return parsed;
  } catch (_err) {
    return null;
  }
}

function compararCadenasTiempoConstante(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) {
    return false;
  }
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function iniciarFlujoOauth({ proveedor, origenFrontend }) {
  const proveedorNorm = String(proveedor || '').trim().toLowerCase();
  if (!PROVEEDORES_VALIDOS.has(proveedorNorm)) {
    throw new AppError('Proveedor de acceso no disponible.', 503, 'OAUTH_PROVEEDOR_NO_DISPONIBLE');
  }

  const env = getEnv();
  const credenciales = obtenerCredencialesOauth(proveedorNorm, env);
  if (!credenciales.clientId || !credenciales.clientSecret) {
    throw new AppError('Proveedor de acceso no disponible.', 503, 'OAUTH_PROVEEDOR_NO_DISPONIBLE');
  }

  const state = crypto.randomBytes(32).toString('hex');
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
  const redirectUri = construirRedirectUri(origenFrontend, proveedorNorm);

  const cookieTxValor = firmarTxOauth({
    state,
    codeVerifier,
    proveedor: proveedorNorm,
    origenFrontend,
    exp: Date.now() + VIGENCIA_OAUTH_TX_MS,
  });

  const url =
    proveedorNorm === 'google'
      ? new URL('https://accounts.google.com/o/oauth2/v2/auth')
      : new URL('https://github.com/login/oauth/authorize');

  url.searchParams.set('client_id', credenciales.clientId);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('code_challenge', codeChallenge);
  url.searchParams.set('code_challenge_method', 'S256');
  url.searchParams.set('state', state);

  if (proveedorNorm === 'google') {
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('scope', 'openid email profile');
    url.searchParams.set('prompt', 'select_account');
  } else {
    url.searchParams.set('scope', 'read:user user:email');
  }

  return {
    urlAutorizacion: url.toString(),
    cookieTxValor,
  };
}

async function fetchConTimeout(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_OAUTH_MS);
  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

function crearErrorOauth(codigo) {
  const err = new Error(codigo);
  err.codigoOauth = codigo;
  return err;
}

async function intercambiarGoogle({ code, codeVerifier, redirectUri, clientId, clientSecret }) {
  const tokenRes = await fetchConTimeout('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      code,
      code_verifier: codeVerifier,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }).toString(),
  });

  if (!tokenRes.ok) {
    throw crearErrorOauth('error_oauth');
  }

  const tokenData = await tokenRes.json().catch(() => null);
  const accessToken = tokenData?.access_token;
  if (!accessToken || typeof accessToken !== 'string') {
    throw crearErrorOauth('error_oauth');
  }

  const userRes = await fetchConTimeout('https://openidconnect.googleapis.com/v1/userinfo', {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    },
  });

  if (!userRes.ok) {
    throw crearErrorOauth('error_oauth');
  }

  const perfil = await userRes.json().catch(() => null);
  if (!perfil || !perfil.sub || !perfil.email) {
    throw crearErrorOauth('error_oauth');
  }
  if (perfil.email_verified !== true) {
    throw crearErrorOauth('correo_no_verificado');
  }

  return {
    sub: String(perfil.sub).trim(),
    email: String(perfil.email).trim().toLowerCase(),
    name: typeof perfil.name === 'string' ? perfil.name : '',
  };
}

async function intercambiarGithub({ code, codeVerifier, redirectUri, clientId, clientSecret }) {
  const tokenRes = await fetchConTimeout('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      client_id: clientId,
      client_secret: clientSecret,
      code,
      redirect_uri: redirectUri,
      code_verifier: codeVerifier,
    }),
  });

  if (!tokenRes.ok) {
    throw crearErrorOauth('error_oauth');
  }

  const tokenData = await tokenRes.json().catch(() => null);
  const accessToken = tokenData?.access_token;
  if (!accessToken || typeof accessToken !== 'string') {
    throw crearErrorOauth('error_oauth');
  }

  const headersGithub = {
    Authorization: `Bearer ${accessToken}`,
    'User-Agent': 'SolonCapital/1.0',
    Accept: 'application/vnd.github+json',
  };

  const userRes = await fetchConTimeout('https://api.github.com/user', {
    method: 'GET',
    headers: headersGithub,
  });

  if (!userRes.ok) {
    throw crearErrorOauth('error_oauth');
  }

  const usuarioGithub = await userRes.json().catch(() => null);
  if (!usuarioGithub || usuarioGithub.id === undefined || usuarioGithub.id === null) {
    throw crearErrorOauth('error_oauth');
  }

  const emailsRes = await fetchConTimeout('https://api.github.com/user/emails', {
    method: 'GET',
    headers: headersGithub,
  });

  if (!emailsRes.ok) {
    throw crearErrorOauth('error_oauth');
  }

  const listaEmails = await emailsRes.json().catch(() => null);
  if (!Array.isArray(listaEmails)) {
    throw crearErrorOauth('correo_no_verificado');
  }

  const correoPrincipalVerificado =
    listaEmails.find(
      (item) => item && item.verified === true && item.primary === true && typeof item.email === 'string'
    ) ||
    listaEmails.find((item) => item && item.verified === true && typeof item.email === 'string');

  if (!correoPrincipalVerificado || !correoPrincipalVerificado.email.trim()) {
    throw crearErrorOauth('correo_no_verificado');
  }

  return {
    sub: String(usuarioGithub.id).trim(),
    email: correoPrincipalVerificado.email.trim().toLowerCase(),
    name:
      typeof usuarioGithub.name === 'string' && usuarioGithub.name.trim()
        ? usuarioGithub.name
        : typeof usuarioGithub.login === 'string'
          ? usuarioGithub.login
          : '',
  };
}

function normalizarNombreExterno(nombreCrudo, correo) {
  const sinControl = String(nombreCrudo || '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);

  if (sinControl.length >= 2) {
    return sinControl;
  }

  const prefijoCorreo = String(correo || '')
    .split('@')[0]
    .replace(/[^a-zA-Z0-9 ._-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);

  if (prefijoCorreo.length >= 2) {
    return prefijoCorreo;
  }

  return 'Usuario Solon';
}

async function procesarCallbackOauth({
  proveedor,
  code,
  state,
  cookieTx,
  errorProveedor,
  origenRespaldo,
}) {
  const env = getEnv();
  const origenesPermitidos = new Set(obtenerOrigenesPermitidos(env));
  const origenPorDefecto = new URL(env.FRONTEND_URL).origin;
  const payloadTx = verificarTxOauth(cookieTx);

  const origenSeguro =
    validarOrigenContraLista(payloadTx?.origenFrontend, origenesPermitidos) ||
    validarOrigenContraLista(origenRespaldo, origenesPermitidos) ||
    origenPorDefecto;

  if (errorProveedor) {
    return {
      ok: false,
      codigoError: 'acceso_cancelado',
      origenFrontend: origenSeguro,
    };
  }

  const proveedorNorm = String(proveedor || '').trim().toLowerCase();
  if (!PROVEEDORES_VALIDOS.has(proveedorNorm)) {
    return {
      ok: false,
      codigoError: 'proveedor_no_disponible',
      origenFrontend: origenSeguro,
    };
  }

  if (
    !payloadTx ||
    payloadTx.proveedor !== proveedorNorm ||
    typeof code !== 'string' ||
    !code.trim() ||
    !compararCadenasTiempoConstante(state, payloadTx.state)
  ) {
    return {
      ok: false,
      codigoError: 'estado_invalido',
      origenFrontend: origenSeguro,
    };
  }

  const credenciales = obtenerCredencialesOauth(proveedorNorm, env);
  if (!credenciales.clientId || !credenciales.clientSecret) {
    return {
      ok: false,
      codigoError: 'proveedor_no_disponible',
      origenFrontend: origenSeguro,
    };
  }

  const redirectUri = construirRedirectUri(origenSeguro, proveedorNorm);

  try {
    const perfil =
      proveedorNorm === 'google'
        ? await intercambiarGoogle({
            code: code.trim(),
            codeVerifier: payloadTx.codeVerifier,
            redirectUri,
            clientId: credenciales.clientId,
            clientSecret: credenciales.clientSecret,
          })
        : await intercambiarGithub({
            code: code.trim(),
            codeVerifier: payloadTx.codeVerifier,
            redirectUri,
            clientId: credenciales.clientId,
            clientSecret: credenciales.clientSecret,
          });

    const correoNormalizado = String(perfil.email || '').trim().toLowerCase();
    if (!correoNormalizado || correoNormalizado.length > 160) {
      throw crearErrorOauth('error_oauth');
    }
    const nombreNormalizado = normalizarNombreExterno(perfil.name, correoNormalizado);

    let esUsuarioNuevo = false;
    const usuarioFinal = await sequelize.transaction(async (transaction) => {
      const identidad = await IdentidadOauth.findOne({
        where: {
          proveedor: proveedorNorm,
          proveedor_usuario_id: perfil.sub,
        },
        transaction,
      });

      if (identidad) {
        const usuarioVinculado = await Usuario.scope('conPassword').findByPk(
          identidad.usuario_id,
          { transaction }
        );
        if (!usuarioVinculado || usuarioVinculado.activo === false) {
          throw crearErrorOauth('cuenta_inactiva');
        }
        if (identidad.correo_proveedor !== correoNormalizado) {
          identidad.correo_proveedor = correoNormalizado;
          await identidad.save({ transaction });
        }
        return usuarioVinculado;
      }

      const usuarioExistente = await Usuario.scope('conPassword').findOne({
        where: { email: correoNormalizado },
        transaction,
      });

      if (usuarioExistente) {
        if (usuarioExistente.activo === false) {
          throw crearErrorOauth('cuenta_inactiva');
        }
        await IdentidadOauth.create(
          {
            usuario_id: usuarioExistente.id,
            proveedor: proveedorNorm,
            proveedor_usuario_id: perfil.sub,
            correo_proveedor: correoNormalizado,
          },
          { transaction }
        );
        return usuarioExistente;
      }

      esUsuarioNuevo = true;
      const creado = await Usuario.create(
        {
          rol: 'deudor',
          nombre: nombreNormalizado,
          email: correoNormalizado,
          password_hash: null,
          moneda_preferida: 'CRC',
        },
        { transaction }
      );

      await PreferenciaUsuario.create(
        {
          usuario_id: creado.id,
        },
        { transaction }
      );

      await IdentidadOauth.create(
        {
          usuario_id: creado.id,
          proveedor: proveedorNorm,
          proveedor_usuario_id: perfil.sub,
          correo_proveedor: correoNormalizado,
        },
        { transaction }
      );

      await ConsentimientoLegal.create(
        {
          usuario_id: creado.id,
          tipo: 'terminos_privacidad',
          version_documento: 'v1.0-ley8968',
          otorgado: true,
          otorgado_en: new Date(),
        },
        { transaction }
      );

      return creado;
    });

    if (esUsuarioNuevo) {
      Promise.allSettled([
        emailService.enviarCorreoBienvenida(usuarioFinal.email, usuarioFinal.nombre),
        n8nClientService.notificarOnboarding({ rol: usuarioFinal.rol }),
      ]).catch((err) => {
        console.warn(
          '[OAuthService] Error secundario en notificacion de bienvenida:',
          err?.message || 'error'
        );
      });
    }

    const sesionToken = firmarTokenSesion({
      id: usuarioFinal.id,
      rol: usuarioFinal.rol,
      token_version: usuarioFinal.token_version,
    });

    return {
      ok: true,
      sesionToken,
      rutaDestino: rutaInicioPorRol(usuarioFinal.rol),
      origenFrontend: origenSeguro,
    };
  } catch (err) {
    const codigoError =
      err?.codigoOauth === 'correo_no_verificado' ||
      err?.codigoOauth === 'cuenta_inactiva' ||
      err?.codigoOauth === 'estado_invalido' ||
      err?.codigoOauth === 'proveedor_no_disponible'
        ? err.codigoOauth
        : 'error_oauth';
    console.warn('[OAuthService] Callback OAuth finalizado con rechazo controlado:', {
      proveedor: proveedorNorm,
      codigo: codigoError,
    });
    return {
      ok: false,
      codigoError,
      origenFrontend: origenSeguro,
    };
  }
}

module.exports = {
  PROVEEDORES_VALIDOS,
  TIMEOUT_OAUTH_MS,
  obtenerProveedoresOauthActivos,
  resolverOrigenFrontend,
  construirRedirectUri,
  rutaInicioPorRol,
  firmarTxOauth,
  verificarTxOauth,
  iniciarFlujoOauth,
  procesarCallbackOauth,
};
