'use strict';

const crypto = require('crypto');
const request = require('supertest');
const app = require('../../src/app');
const emailService = require('../../src/services/emailService');
const n8nClientService = require('../../src/services/n8nClientService');
const { getEnv } = require('../../src/config/env');
const {
  sequelize,
  Usuario,
  IdentidadOauth,
  PreferenciaUsuario,
  ConsentimientoLegal,
  SolicitudEliminacion,
} = require('../../src/models');
const { generarTokenCsrf } = require('../../src/middlewares/csrf');

const HAS_LIVE_DB = process.env.SOLON_TEST_DB_CONFIGURED === 'true';
const describeDb = HAS_LIVE_DB ? describe : describe.skip;

function extraerCookie(setCookies, nombre) {
  const lista = Array.isArray(setCookies) ? setCookies : setCookies ? [setCookies] : [];
  return lista.find((c) => c.startsWith(`${nombre}=`)) || '';
}

function extraerParCookie(cookieCompleta) {
  return String(cookieCompleta || '').split(';')[0];
}

function credencialPrueba() {
  return crypto.randomBytes(12).toString('hex');
}

describe('Integracion Rutas OAuth 2.0 PKCE S256 (sin dependencia BD)', () => {
  const envOriginal = {
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
    GITHUB_CLIENT_ID: process.env.GITHUB_CLIENT_ID,
    GITHUB_CLIENT_SECRET: process.env.GITHUB_CLIENT_SECRET,
  };

  afterEach(() => {
    for (const [k, v] of Object.entries(envOriginal)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  });

  test('GET /api/auth/oauth/proveedores refleja estado configurado sin exponer secretos', async () => {
    process.env.GOOGLE_CLIENT_ID = credencialPrueba();
    process.env.GOOGLE_CLIENT_SECRET = credencialPrueba();
    delete process.env.GITHUB_CLIENT_ID;
    delete process.env.GITHUB_CLIENT_SECRET;

    const resParcial = await request(app).get('/api/auth/oauth/proveedores');
    expect(resParcial.status).toBe(200);
    expect(resParcial.body).toEqual({ google: true, github: false });

    process.env.GITHUB_CLIENT_ID = credencialPrueba();
    process.env.GITHUB_CLIENT_SECRET = credencialPrueba();

    const resAmbos = await request(app).get('/api/auth/oauth/proveedores');
    expect(resAmbos.status).toBe(200);
    expect(resAmbos.body).toEqual({ google: true, github: true });
    expect(JSON.stringify(resAmbos.body)).not.toContain('secret');
  });

  test('GET /api/auth/oauth/google y /github devuelven 302 con PKCE S256, state y cookie HttpOnly oauth_tx', async () => {
    process.env.GOOGLE_CLIENT_ID = credencialPrueba();
    process.env.GOOGLE_CLIENT_SECRET = credencialPrueba();
    process.env.GITHUB_CLIENT_ID = credencialPrueba();
    process.env.GITHUB_CLIENT_SECRET = credencialPrueba();

    const resGoogle = await request(app)
      .get('/api/auth/oauth/google')
      .set('X-Forwarded-For', '198.51.100.201');
    expect(resGoogle.status).toBe(302);
    const urlGoogle = new URL(resGoogle.headers.location);
    expect(urlGoogle.origin).toBe('https://accounts.google.com');
    expect(urlGoogle.pathname).toBe('/o/oauth2/v2/auth');
    expect(urlGoogle.searchParams.get('code_challenge_method')).toBe('S256');
    expect(urlGoogle.searchParams.get('code_challenge')).toBeTruthy();
    expect(urlGoogle.searchParams.get('state')).toMatch(/^[a-f0-9]{64}$/);
    const cookieGoogle = extraerCookie(resGoogle.headers['set-cookie'], 'oauth_tx');
    expect(cookieGoogle).toContain('HttpOnly');
    expect(cookieGoogle).toContain('SameSite=Lax');

    const resGithub = await request(app)
      .get('/api/auth/oauth/github')
      .set('X-Forwarded-For', '198.51.100.202');
    expect(resGithub.status).toBe(302);
    const urlGithub = new URL(resGithub.headers.location);
    expect(urlGithub.origin).toBe('https://github.com');
    expect(urlGithub.pathname).toBe('/login/oauth/authorize');
    expect(urlGithub.searchParams.get('code_challenge_method')).toBe('S256');
    expect(urlGithub.searchParams.get('state')).toMatch(/^[a-f0-9]{64}$/);
    expect(extraerCookie(resGithub.headers['set-cookie'], 'oauth_tx')).toContain('HttpOnly');
  });

  test('Callback con state alterado y cancelacion del proveedor redirigen a /login con oauth_error y limpian oauth_tx', async () => {
    process.env.GOOGLE_CLIENT_ID = credencialPrueba();
    process.env.GOOGLE_CLIENT_SECRET = credencialPrueba();
    const env = getEnv();

    const resInicio = await request(app)
      .get('/api/auth/oauth/google')
      .set('X-Forwarded-For', '198.51.100.203');
    const cookieTx = extraerParCookie(extraerCookie(resInicio.headers['set-cookie'], 'oauth_tx'));

    const resStateMal = await request(app)
      .get('/api/auth/oauth/google/callback?code=abc123&state=estado-adulterado')
      .set('Cookie', [cookieTx])
      .set('X-Forwarded-For', '198.51.100.204');
    expect(resStateMal.status).toBe(302);
    expect(resStateMal.headers.location).toBe(`${env.FRONTEND_URL}/login?oauth_error=estado_invalido`);
    expect(extraerCookie(resStateMal.headers['set-cookie'], 'oauth_tx')).toContain('Expires=Thu, 01 Jan 1970');

    const resCancelado = await request(app)
      .get('/api/auth/oauth/google/callback?error=access_denied')
      .set('Cookie', [cookieTx])
      .set('X-Forwarded-For', '198.51.100.205');
    expect(resCancelado.status).toBe(302);
    expect(resCancelado.headers.location).toBe(`${env.FRONTEND_URL}/login?oauth_error=acceso_cancelado`);
  });
});

if (!HAS_LIVE_DB) {
  console.warn(
    '[authOauth.test.js] DATABASE_URL_TEST no definido; omitiendo pruebas de integracion OAuth contra PostgreSQL vivo.'
  );
}

describeDb('Integracion OAuth 2.0 + PKCE + Ley N. 8968 (PostgreSQL vivo)', () => {
  const fetchOriginal = global.fetch;
  const correosLimpiar = [];
  const hashesLimpiar = [];
  let spyEmailBienvenida;
  let spyEmailBaja;
  let spyN8nOnboarding;
  let spyN8nBaja;

  beforeAll(() => {
    process.env.GOOGLE_CLIENT_ID = credencialPrueba();
    process.env.GOOGLE_CLIENT_SECRET = credencialPrueba();
    process.env.GITHUB_CLIENT_ID = credencialPrueba();
    process.env.GITHUB_CLIENT_SECRET = credencialPrueba();

    spyEmailBienvenida = jest
      .spyOn(emailService, 'enviarCorreoBienvenida')
      .mockResolvedValue({ enviado: true, proveedor: 'brevo', id: 'mock-oauth-bienv' });
    spyEmailBaja = jest
      .spyOn(emailService, 'enviarCorreoConfirmacionBaja')
      .mockResolvedValue({ enviado: true, proveedor: 'brevo', id: 'mock-oauth-baja' });
    spyN8nOnboarding = jest
      .spyOn(n8nClientService, 'notificarOnboarding')
      .mockResolvedValue({ enviado: false, intentos: 0 });
    spyN8nBaja = jest
      .spyOn(n8nClientService, 'notificarBajaUsuario')
      .mockResolvedValue({ enviado: true, intentos: 1 });
  });

  afterEach(() => {
    global.fetch = fetchOriginal;
  });

  afterAll(async () => {
    global.fetch = fetchOriginal;
    spyEmailBienvenida?.mockRestore();
    spyEmailBaja?.mockRestore();
    spyN8nOnboarding?.mockRestore();
    spyN8nBaja?.mockRestore();
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
    delete process.env.GITHUB_CLIENT_ID;
    delete process.env.GITHUB_CLIENT_SECRET;

    if (correosLimpiar.length > 0) {
      await Usuario.destroy({ where: { email: correosLimpiar } });
    }
    if (hashesLimpiar.length > 0) {
      await ConsentimientoLegal.destroy({ where: { hash_usuario_anonimo: hashesLimpiar } });
      await SolicitudEliminacion.destroy({ where: { hash_usuario_anonimo: hashesLimpiar } });
    }
    await sequelize.close();
  });

  test('Callback Google usuario nuevo crea Usuario sin password_hash, IdentidadOauth, PreferenciaUsuario, ConsentimientoLegal y /api/auth/yo devuelve perfil completo', async () => {
    const emailNuevo = `oauth_google_${Date.now()}@solon.test`;
    correosLimpiar.push(emailNuevo);
    const subGoogle = `google-sub-${Date.now()}`;
    const env = getEnv();

    const resInicio = await request(app)
      .get('/api/auth/oauth/google')
      .set('X-Forwarded-For', '198.51.100.210');
    const state = new URL(resInicio.headers.location).searchParams.get('state');
    const cookieTx = extraerParCookie(extraerCookie(resInicio.headers['set-cookie'], 'oauth_tx'));

    global.fetch = jest.fn(async (url) => {
      if (String(url) === 'https://oauth2.googleapis.com/token') {
        return {
          ok: true,
          json: async () => ({ access_token: 'mock-google-token', token_type: 'Bearer' }),
        };
      }
      if (String(url) === 'https://openidconnect.googleapis.com/v1/userinfo') {
        return {
          ok: true,
          json: async () => ({
            sub: subGoogle,
            email: emailNuevo,
            email_verified: true,
            name: 'Elena Vargas',
            picture: 'https://lh3.googleusercontent.com/no-guardar-avatar',
          }),
        };
      }
      throw new Error(`URL inesperada en fetch mock: ${url}`);
    });

    const resCb = await request(app)
      .get(`/api/auth/oauth/google/callback?code=code-google-1&state=${state}`)
      .set('Cookie', [cookieTx])
      .set('X-Forwarded-For', '198.51.100.211');

    expect(resCb.status).toBe(302);
    expect(resCb.headers.location).toBe(`${env.FRONTEND_URL}/panel`);
    expect(resCb.headers.location).not.toContain('token');

    const cookieSid = extraerCookie(resCb.headers['set-cookie'], 'sid');
    expect(cookieSid).toContain('HttpOnly');
    expect(extraerCookie(resCb.headers['set-cookie'], 'oauth_tx')).toContain('Expires=Thu, 01 Jan 1970');

    const usuario = await Usuario.scope('conPassword').findOne({ where: { email: emailNuevo } });
    expect(usuario).not.toBeNull();
    expect(usuario.rol).toBe('deudor');
    expect(usuario.password_hash).toBeNull();

    const identidad = await IdentidadOauth.findOne({
      where: { usuario_id: usuario.id, proveedor: 'google' },
    });
    expect(identidad).not.toBeNull();
    expect(identidad.proveedor_usuario_id).toBe(subGoogle);

    const pref = await PreferenciaUsuario.findOne({ where: { usuario_id: usuario.id } });
    expect(pref).not.toBeNull();

    const consent = await ConsentimientoLegal.findOne({
      where: { usuario_id: usuario.id, tipo: 'terminos_privacidad' },
    });
    expect(consent).not.toBeNull();
    expect(consent.version_documento).toBe('v1.0-ley8968');

    const resYo = await request(app)
      .get('/api/auth/yo')
      .set('Cookie', [extraerParCookie(cookieSid)]);
    expect(resYo.status).toBe(200);
    expect(resYo.body.usuario.email).toBe(emailNuevo);
    expect(resYo.body.usuario.tiene_password_local).toBe(false);
    expect(resYo.body.usuario.proveedores_oauth).toEqual(['google']);
    expect(resYo.body.usuario.password_hash).toBeUndefined();

    // Login clasico con contrasena sobre cuenta OAuth-only devuelve 401 generico
    const resLoginClasico = await request(app)
      .post('/api/auth/login')
      .set('Origin', env.FRONTEND_URL)
      .set('X-Forwarded-For', '198.51.100.212')
      .send({ email: emailNuevo, password: 'CualquierClave2026!' });
    expect(resLoginClasico.status).toBe(401);
    expect(resLoginClasico.body.error.codigo).toBe('CREDENCIALES_INVALIDAS');

    // Baja definitiva sin password local usando confirmacion_texto: 'ELIMINAR'
    const csrf = generarTokenCsrf(usuario.id);
    const resBaja = await request(app)
      .delete('/api/cuenta')
      .set('Origin', env.FRONTEND_URL)
      .set('Cookie', [extraerParCookie(cookieSid)])
      .set('X-CSRF-Token', csrf)
      .set('X-Forwarded-For', '198.51.100.213')
      .send({ confirmacion_texto: 'eliminar' });
    expect(resBaja.status).toBe(200);

    const solicitud = await SolicitudEliminacion.findByPk(resBaja.body.solicitud_id);
    expect(solicitud).not.toBeNull();
    hashesLimpiar.push(solicitud.hash_usuario_anonimo);

    const usuarioBorrado = await Usuario.findByPk(usuario.id);
    expect(usuarioBorrado).toBeNull();
    const identRestantes = await IdentidadOauth.count({ where: { usuario_id: usuario.id } });
    expect(identRestantes).toBe(0);
  });

  test('Callback GitHub vincula cuenta existente verificada conservando rol y sin duplicar usuario', async () => {
    const emailExistente = `asesor_oauth_${Date.now()}@solon.test`;
    correosLimpiar.push(emailExistente);
    const env = getEnv();

    const existente = await Usuario.create({
      rol: 'asesor_financiero',
      nombre: 'Asesor Vinculado',
      email: emailExistente,
      password_hash: 'ClaveLocal#2026',
    });

    const resInicio = await request(app)
      .get('/api/auth/oauth/github')
      .set('X-Forwarded-For', '198.51.100.214');
    const state = new URL(resInicio.headers.location).searchParams.get('state');
    const cookieTx = extraerParCookie(extraerCookie(resInicio.headers['set-cookie'], 'oauth_tx'));

    global.fetch = jest.fn(async (url) => {
      if (String(url) === 'https://github.com/login/oauth/access_token') {
        return {
          ok: true,
          json: async () => ({ access_token: 'mock-gh-token' }),
        };
      }
      if (String(url) === 'https://api.github.com/user') {
        return {
          ok: true,
          json: async () => ({ id: 882244, login: 'asesorgh', name: 'Asesor GitHub', email: null }),
        };
      }
      if (String(url) === 'https://api.github.com/user/emails') {
        return {
          ok: true,
          json: async () => [
            { email: 'sin-verificar@solon.test', primary: false, verified: false },
            { email: emailExistente, primary: true, verified: true },
          ],
        };
      }
      throw new Error(`URL inesperada en fetch mock GitHub: ${url}`);
    });

    const resCb = await request(app)
      .get(`/api/auth/oauth/github/callback?code=code-gh-1&state=${state}`)
      .set('Cookie', [cookieTx])
      .set('X-Forwarded-For', '198.51.100.215');

    expect(resCb.status).toBe(302);
    expect(resCb.headers.location).toBe(`${env.FRONTEND_URL}/asesor`);

    const totalUsuarios = await Usuario.count({ where: { email: emailExistente } });
    expect(totalUsuarios).toBe(1);

    const identidad = await IdentidadOauth.findOne({
      where: { usuario_id: existente.id, proveedor: 'github' },
    });
    expect(identidad).not.toBeNull();
    expect(identidad.correo_proveedor).toBe(emailExistente);
  });

  test('Callback rechaza correo no verificado sin crear usuario', async () => {
    const correoNoVerif = `noverif_${Date.now()}@solon.test`;
    const env = getEnv();

    const resInicio = await request(app)
      .get('/api/auth/oauth/google')
      .set('X-Forwarded-For', '198.51.100.216');
    const state = new URL(resInicio.headers.location).searchParams.get('state');
    const cookieTx = extraerParCookie(extraerCookie(resInicio.headers['set-cookie'], 'oauth_tx'));

    global.fetch = jest.fn(async (url) => {
      if (String(url) === 'https://oauth2.googleapis.com/token') {
        return { ok: true, json: async () => ({ access_token: 'mock-tok' }) };
      }
      if (String(url) === 'https://openidconnect.googleapis.com/v1/userinfo') {
        return {
          ok: true,
          json: async () => ({
            sub: 'google-noverif',
            email: correoNoVerif,
            email_verified: false,
            name: 'Sin Verificar',
          }),
        };
      }
      throw new Error(`URL inesperada: ${url}`);
    });

    const resCb = await request(app)
      .get(`/api/auth/oauth/google/callback?code=code-noverif&state=${state}`)
      .set('Cookie', [cookieTx])
      .set('X-Forwarded-For', '198.51.100.217');

    expect(resCb.status).toBe(302);
    expect(resCb.headers.location).toBe(
      `${env.FRONTEND_URL}/login?oauth_error=correo_no_verificado`
    );
    expect(await Usuario.findOne({ where: { email: correoNoVerif } })).toBeNull();
  });
});
