'use strict';

const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../../src/app');
const emailService = require('../../src/services/emailService');
const n8nClientService = require('../../src/services/n8nClientService');
const { getEnv } = require('../../src/config/env');
const { sequelize, Usuario } = require('../../src/models');
const { generarTokenCsrf } = require('../../src/middlewares/csrf');

const HAS_LIVE_DB = process.env.SOLON_TEST_DB_CONFIGURED === 'true';
const describeDb = HAS_LIVE_DB ? describe : describe.skip;

describe('Integracion Perimetro Auth/Origin (sin dependencia BD)', () => {
  test('POST /api/auth/login rechaza con 403 cuando Origin pertenece a dominio ajeno', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Origin', 'https://atacante-externo.test')
      .send({ email: 'deudor@solon.test', password: 'ClaveSegura2026!' });

    expect(res.status).toBe(403);
    expect(res.body.error?.codigo).toBe('ORIGEN_NO_PERMITIDO');
  });

  test('POST /api/auth/logout exige sesion autenticada antes de llegar a CSRF (401)', async () => {
    const env = getEnv();
    const res = await request(app)
      .post('/api/auth/logout')
      .set('Origin', env.FRONTEND_URL)
      .send({});

    expect(res.status).toBe(401);
  });
});

if (!HAS_LIVE_DB) {
  console.warn('[authCsrf.test.js] DATABASE_URL_TEST no definido; omitiendo pruebas de integracion contra PostgreSQL vivo.');
}

describeDb('Integracion Auth + Cookie HttpOnly + CSRF + Tope 8h (PostgreSQL vivo)', () => {
  const emailPrueba = `auth_int_${Date.now()}@solon.test`;
  const passwordPrueba = 'ClaveSegura2026!';
  let csrfTokenActual;
  let cookiesSesion;
  let spyEmail;
  let spyN8n;

  beforeAll(() => {
    spyEmail = jest
      .spyOn(emailService, 'enviarCorreoBienvenida')
      .mockResolvedValue({ enviado: false, motivo: 'MOCK_INTEGRACION' });
    spyN8n = jest
      .spyOn(n8nClientService, 'notificarOnboarding')
      .mockResolvedValue({ enviado: false, intentos: 0 });
  });

  afterAll(async () => {
    spyEmail?.mockRestore();
    spyN8n?.mockRestore();
    await Usuario.destroy({ where: { email: emailPrueba } });
    await sequelize.close();
  });

  test('Registro atomico emite cookie HttpOnly, rechaza login incorrecto con 401 y rehidrata /yo', async () => {
    const env = getEnv();
    const resReg = await request(app)
      .post('/api/auth/registro')
      .set('Origin', env.FRONTEND_URL)
      .send({
        nombre: 'Usuario Prueba Int',
        email: emailPrueba,
        password: passwordPrueba,
        consentimiento_aceptado: true,
      });

    expect(resReg.status).toBe(201);
    expect(resReg.body.usuario.email).toBe(emailPrueba);
    expect(resReg.body.token).toBeUndefined();
    expect(resReg.body.csrfToken).toBeTruthy();

    cookiesSesion = resReg.headers['set-cookie'];
    expect(Array.isArray(cookiesSesion)).toBe(true);
    expect(cookiesSesion.join(';')).toContain('HttpOnly');
    csrfTokenActual = resReg.body.csrfToken;

    const resBadLogin = await request(app)
      .post('/api/auth/login')
      .set('Origin', env.FRONTEND_URL)
      .send({ email: emailPrueba, password: 'PasswordIncorrecta1!' });
    expect(resBadLogin.status).toBe(401);

    const resYo = await request(app)
      .get('/api/auth/yo')
      .set('Cookie', cookiesSesion);
    expect(resYo.status).toBe(200);
    expect(resYo.body.csrfToken).toBeTruthy();
    csrfTokenActual = resYo.body.csrfToken;
  });

  test('Rechaza 403 sin X-CSRF-Token, valida tope absoluto 8 h y revoca en logout (token_version)', async () => {
    const env = getEnv();

    // Sin X-CSRF-Token en ruta mutable -> 403
    const sinCsrf = await request(app)
      .put('/api/perfil')
      .set('Origin', env.FRONTEND_URL)
      .set('Cookie', cookiesSesion)
      .send({ moneda_preferida: 'CRC', ingreso_neto_mensual: 900000 });
    expect(sinCsrf.status).toBe(403);
    expect(sinCsrf.body.error.codigo).toBe('CSRF_TOKEN_AUSENTE');

    // Con X-CSRF-Token valido -> 200 y renovacion deslizante
    const conCsrf = await request(app)
      .put('/api/perfil')
      .set('Origin', env.FRONTEND_URL)
      .set('Cookie', cookiesSesion)
      .set('X-CSRF-Token', csrfTokenActual)
      .send({ moneda_preferida: 'CRC', ingreso_neto_mensual: 900000 });
    expect(conCsrf.status).toBe(200);
    expect(conCsrf.headers['set-cookie']).toBeDefined();

    // JWT cuyo ssa supera 8 horas -> 401 TOKEN_EXPIRADO
    const usuarioDb = await Usuario.findOne({ where: { email: emailPrueba } });
    const jwtVencido8h = jwt.sign(
      {
        id: usuarioDb.id,
        rol: usuarioDb.rol,
        tv: usuarioDb.token_version,
        ssa: Math.floor(Date.now() / 1000) - 9 * 3600,
      },
      env.JWT_SECRET,
      { algorithm: 'HS256', expiresIn: '25m', issuer: env.JWT_ISSUER, audience: env.JWT_AUDIENCE }
    );
    const res8h = await request(app)
      .get('/api/auth/yo')
      .set('Cookie', [`sid=${jwtVencido8h}`]);
    expect(res8h.status).toBe(401);

    // Logout incrementa token_version e invalida JWT previo inmediatamente
    const cookiePreLogout = conCsrf.headers['set-cookie'] || cookiesSesion;
    const resLogout = await request(app)
      .post('/api/auth/logout')
      .set('Origin', env.FRONTEND_URL)
      .set('Cookie', cookiePreLogout)
      .set('X-CSRF-Token', generarTokenCsrf(usuarioDb.id))
      .send({});
    expect(resLogout.status).toBe(204);

    const postLogout = await request(app)
      .get('/api/auth/yo')
      .set('Cookie', cookiePreLogout);
    expect(postLogout.status).toBe(401);
  });
});
