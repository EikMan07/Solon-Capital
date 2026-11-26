'use strict';

const request = require('supertest');
const app = require('../../src/app');
const emailService = require('../../src/services/emailService');
const n8nClientService = require('../../src/services/n8nClientService');
const {
  sequelize,
  Usuario,
  BitacoraAgenteIa,
  ConsentimientoLegal,
  SolicitudEliminacion,
} = require('../../src/models');
const { firmarTokenSesion } = require('../../src/middlewares/authMiddleware');
const { generarTokenCsrf } = require('../../src/middlewares/csrf');

const HAS_LIVE_DB = process.env.SOLON_TEST_DB_CONFIGURED === 'true';
const describeDb = HAS_LIVE_DB ? describe : describe.skip;

describe('Integracion Validacion Esquema Baja Ley N. 8968 (sin dependencia BD)', () => {
  test('DELETE /api/cuenta sin sesion devuelve 401', async () => {
    const res = await request(app).delete('/api/cuenta').send({ password: 'ClaveSegura2026!' });
    expect(res.status).toBe(401);
  });
});

if (!HAS_LIVE_DB) {
  console.warn('[bajaLey8968.test.js] DATABASE_URL_TEST no definido; omitiendo prueba ACID de baja Ley N. 8968 en PostgreSQL vivo.');
}

describeDb('Integracion Baja Atomica Ley N. 8968 (PostgreSQL vivo)', () => {
  const emailBaja = `baja_${Date.now()}@solon.test`;
  const passwordBaja = 'ClaveSegura2026!';
  let usuarioBaja;
  let jwtBaja;
  let csrfBaja;
  let spyEmail;
  let spyN8n;

  beforeAll(async () => {
    usuarioBaja = await Usuario.create({
      rol: 'deudor',
      nombre: 'Deudor Baja',
      email: emailBaja,
      password_hash: passwordBaja,
    });

    await ConsentimientoLegal.create({
      usuario_id: usuarioBaja.id,
      tipo: 'terminos_privacidad',
      version_documento: 'v1.0',
      otorgado: true,
      otorgado_en: new Date(),
    });

    await BitacoraAgenteIa.create({
      usuario_id: usuarioBaja.id,
      codigo_agente: 'AGENTE_6_SALUD_FINANCIERA',
      modelo_groq: 'llama-3.3-70b-versatile',
      latencia_ms: 120,
      tokens_entrada: 50,
      tokens_salida: 80,
      estado: 'exito',
      resumen_sin_pii: 'Ejecucion previa a solicitud de baja',
    });

    jwtBaja = firmarTokenSesion(usuarioBaja);
    csrfBaja = generarTokenCsrf(usuarioBaja.id);

    // Simular fallo en Resend para validar continuidad 'completada_sin_correo'
    spyEmail = jest.spyOn(emailService, 'enviarCorreoConfirmacionBaja').mockResolvedValue({
      enviado: false,
      motivo: 'RESEND_SIMULADO_CAIDO',
    });

    spyN8n = jest.spyOn(n8nClientService, 'notificarBajaUsuario').mockResolvedValue({
      enviado: true,
      intentos: 1,
    });
  });

  afterAll(async () => {
    spyEmail?.mockRestore();
    spyN8n?.mockRestore();
    await sequelize.close();
  });

  test('Elimina usuario en cascada, anonimiza bitacoras/consentimientos, continua ante fallo Resend, 401 inmediato y WF3 sin PII', async () => {
    const res = await request(app)
      .delete('/api/cuenta')
      .set('Cookie', [`sid=${jwtBaja}`])
      .set('X-CSRF-Token', csrfBaja)
      .send({ password: passwordBaja });

    expect(res.status).toBe(200);
    expect(res.body.estado).toBe('completada_sin_correo');
    expect(res.body.webhook_n8n_enviado).toBe(true);

    // Verificar usuario eliminado fisicamente
    const userEnBd = await Usuario.findByPk(usuarioBaja.id);
    expect(userEnBd).toBeNull();

    // Verificar solicitud de eliminacion sin usuario_id ni email
    const solicitud = await SolicitudEliminacion.findByPk(res.body.solicitud_id);
    expect(solicitud).not.toBeNull();
    expect(solicitud.hash_usuario_anonimo).toHaveLength(64);

    // Verificar anonimizacion de consentimiento y bitacora
    const consentAnon = await ConsentimientoLegal.findOne({
      where: { hash_usuario_anonimo: solicitud.hash_usuario_anonimo },
    });
    expect(consentAnon).not.toBeNull();
    expect(consentAnon.usuario_id).toBeNull();

    const bitacoraAnon = await BitacoraAgenteIa.findOne({
      where: { hash_usuario_anonimo: solicitud.hash_usuario_anonimo },
    });
    expect(bitacoraAnon).not.toBeNull();
    expect(bitacoraAnon.usuario_id).toBeNull();

    // Verificar payload WF3 sin PII
    expect(spyN8n).toHaveBeenCalledTimes(1);
    const payloadWf3 = spyN8n.mock.calls[0][0];
    expect(payloadWf3).toEqual({
      solicitudId: solicitud.id,
      hashAnonimo: solicitud.hash_usuario_anonimo,
      fechaBaja: expect.any(String),
    });
    expect(JSON.stringify(payloadWf3)).not.toContain(emailBaja);

    // JWT anterior rechazado inmediatamente con 401
    const resYoPostBaja = await request(app)
      .get('/api/auth/yo')
      .set('Cookie', [`sid=${jwtBaja}`]);
    expect(resYoPostBaja.status).toBe(401);
  });
});
