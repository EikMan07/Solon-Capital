'use strict';

const crypto = require('crypto');
const request = require('supertest');
const app = require('../../src/app');
const emailService = require('../../src/services/emailService');
const n8nClientService = require('../../src/services/n8nClientService');
const { getEnv } = require('../../src/config/env');
const { sequelize, Usuario, TokenRecuperacionPassword } = require('../../src/models');

const HAS_LIVE_DB = process.env.SOLON_TEST_DB_CONFIGURED === 'true';
const describeDb = HAS_LIVE_DB ? describe : describe.skip;

if (!HAS_LIVE_DB) {
  console.warn(
    '[authRecuperacion.test.js] DATABASE_URL_TEST no definido; omitiendo pruebas de integracion contra PostgreSQL vivo.'
  );
}

describeDb('Integracion Recuperacion de Contrasena 3FN + Anti-Enumeracion (PostgreSQL vivo)', () => {
  const emailPrueba = `recup_${Date.now()}@solon.test`;
  const passwordInicial = 'ClaveInicial#2026';
  const passwordNueva = 'ClaveRenovada#2026';
  let usuarioPrueba;
  let spyEmailRecup;
  let spyEmailBienvenida;
  let spyN8n;

  beforeAll(async () => {
    spyEmailBienvenida = jest
      .spyOn(emailService, 'enviarCorreoBienvenida')
      .mockResolvedValue({ enviado: true, proveedor: 'brevo', id: 'mock-bienvenida' });
    spyN8n = jest
      .spyOn(n8nClientService, 'notificarOnboarding')
      .mockResolvedValue({ enviado: false, intentos: 0 });
    spyEmailRecup = jest
      .spyOn(emailService, 'enviarCorreoRecuperacionPassword')
      .mockResolvedValue({ enviado: true, proveedor: 'brevo', id: 'mock-recup' });

    const env = getEnv();
    const resReg = await request(app)
      .post('/api/auth/registro')
      .set('Origin', env.FRONTEND_URL)
      .send({
        nombre: 'Usuario Recuperacion Prueba',
        email: emailPrueba,
        password: passwordInicial,
        consentimiento_aceptado: true,
      });

    expect(resReg.status).toBe(201);
    usuarioPrueba = await Usuario.findOne({ where: { email: emailPrueba } });
    expect(usuarioPrueba).toBeTruthy();
  });

  afterAll(async () => {
    spyEmailRecup?.mockRestore();
    spyEmailBienvenida?.mockRestore();
    spyN8n?.mockRestore();
    if (usuarioPrueba?.id) {
      await TokenRecuperacionPassword.destroy({ where: { usuario_id: usuarioPrueba.id } });
    }
    await Usuario.destroy({ where: { email: emailPrueba } });
    await sequelize.close();
  });

  test('POST /api/auth/olvide-password responde 200 neutro para correo inexistente sin enviar correo', async () => {
    const env = getEnv();
    spyEmailRecup.mockClear();

    const res = await request(app)
      .post('/api/auth/olvide-password')
      .set('Origin', env.FRONTEND_URL)
      .set('X-Forwarded-For', '198.51.100.11')
      .send({ correo: `inexistente_${Date.now()}@solon.test` });

    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(typeof res.body.mensaje).toBe('string');
    expect(res.body.token).toBeUndefined();
    expect(res.body.token_hash).toBeUndefined();
    expect(res.body.enlaceRecuperacion).toBeUndefined();
    expect(spyEmailRecup).not.toHaveBeenCalled();
  });

  test('POST /api/auth/olvide-password guarda solo token_hash SHA-256, no filtra token y llama a emailService', async () => {
    const env = getEnv();
    spyEmailRecup.mockClear();

    const res = await request(app)
      .post('/api/auth/olvide-password')
      .set('Origin', env.FRONTEND_URL)
      .set('X-Forwarded-For', '198.51.100.12')
      .send({ correo: emailPrueba });

    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.token).toBeUndefined();
    expect(res.body.token_hash).toBeUndefined();
    expect(res.body.enlaceRecuperacion).toBeUndefined();

    expect(spyEmailRecup).toHaveBeenCalledTimes(1);
    const payloadCorreo = spyEmailRecup.mock.calls[0][0];
    expect(payloadCorreo.para).toBe(emailPrueba);
    expect(payloadCorreo.minutosExpiracion).toBe(30);

    const url = new URL(payloadCorreo.enlaceRecuperacion);
    expect(url.pathname).toBe('/restablecer-password');
    const tokenPlano = url.searchParams.get('token');
    expect(tokenPlano).toMatch(/^[a-f0-9]{64}$/);
    expect(JSON.stringify(res.body)).not.toContain(tokenPlano);

    const registroBd = await TokenRecuperacionPassword.findOne({
      where: { usuario_id: usuarioPrueba.id, usado_en: null },
      order: [['id', 'DESC']],
    });
    expect(registroBd).toBeTruthy();
    const hashEsperado = crypto.createHash('sha256').update(tokenPlano).digest('hex');
    expect(registroBd.token_hash).toBe(hashEsperado);
    expect(registroBd.token_hash).not.toBe(tokenPlano);
    expect(registroBd.usado_en).toBeNull();
  });

  test('POST /api/auth/restablecer-password actualiza clave, invalida sesion previa y bloquea reuso', async () => {
    const env = getEnv();

    const resLoginPrevio = await request(app)
      .post('/api/auth/login')
      .set('Origin', env.FRONTEND_URL)
      .send({ email: emailPrueba, password: passwordInicial });
    expect(resLoginPrevio.status).toBe(200);
    const cookiePrevia = resLoginPrevio.headers['set-cookie'];
    expect(Array.isArray(cookiePrevia)).toBe(true);

    spyEmailRecup.mockClear();
    const resSolicitar = await request(app)
      .post('/api/auth/olvide-password')
      .set('Origin', env.FRONTEND_URL)
      .send({ correo: emailPrueba });
    expect(resSolicitar.status).toBe(200);

    const enlace = spyEmailRecup.mock.calls[0][0].enlaceRecuperacion;
    const tokenPlano = new URL(enlace).searchParams.get('token');
    const tokenHash = crypto.createHash('sha256').update(tokenPlano).digest('hex');

    const resReset = await request(app)
      .post('/api/auth/restablecer-password')
      .set('Origin', env.FRONTEND_URL)
      .send({ token: tokenPlano, nueva_password: passwordNueva });

    expect(resReset.status).toBe(200);
    expect(resReset.body.ok).toBe(true);

    const registroUsado = await TokenRecuperacionPassword.findOne({
      where: { token_hash: tokenHash },
    });
    expect(registroUsado.usado_en).not.toBeNull();

    // Cookie emitida antes del restablecimiento queda revocada por token_version + 1
    const resCookieVieja = await request(app)
      .get('/api/auth/yo')
      .set('Cookie', cookiePrevia);
    expect(resCookieVieja.status).toBe(401);

    // Clave anterior rechazada y nueva aceptada
    const resLoginVieja = await request(app)
      .post('/api/auth/login')
      .set('Origin', env.FRONTEND_URL)
      .send({ email: emailPrueba, password: passwordInicial });
    expect(resLoginVieja.status).toBe(401);

    const resLoginNueva = await request(app)
      .post('/api/auth/login')
      .set('Origin', env.FRONTEND_URL)
      .send({ email: emailPrueba, password: passwordNueva });
    expect(resLoginNueva.status).toBe(200);

    // Reutilizacion del mismo token -> 400
    const resReuso = await request(app)
      .post('/api/auth/restablecer-password')
      .set('Origin', env.FRONTEND_URL)
      .send({ token: tokenPlano, nueva_password: 'OtraClaveValida#2026' });
    expect(resReuso.status).toBe(400);
    expect(resReuso.body.error?.codigo).toBe('TOKEN_RECUPERACION_INVALIDO');
  });

  test('POST /api/auth/restablecer-password rechaza token expirado (400) y payloads invalidos Zod (400)', async () => {
    const env = getEnv();
    const tokenExpirado = crypto.randomBytes(32).toString('hex');
    const hashExpirado = crypto.createHash('sha256').update(tokenExpirado).digest('hex');
    const creado = new Date(Date.now() - 60 * 60 * 1000);
    const expiro = new Date(Date.now() - 5 * 60 * 1000);

    await TokenRecuperacionPassword.create({
      usuario_id: usuarioPrueba.id,
      token_hash: hashExpirado,
      creado_en: creado,
      expira_en: expiro,
      usado_en: null,
    });

    const resExpirado = await request(app)
      .post('/api/auth/restablecer-password')
      .set('Origin', env.FRONTEND_URL)
      .set('X-Forwarded-For', '198.51.100.14')
      .send({ token: tokenExpirado, nueva_password: 'OtraClaveValida#2026' });
    expect(resExpirado.status).toBe(400);
    expect(resExpirado.body.error?.codigo).toBe('TOKEN_RECUPERACION_INVALIDO');

    const resZod = await request(app)
      .post('/api/auth/restablecer-password')
      .set('Origin', env.FRONTEND_URL)
      .set('X-Forwarded-For', '198.51.100.15')
      .send({ token: 'invalido', nueva_password: 'corta', campo_extra: true });
    expect(resZod.status).toBe(400);
  });
});
