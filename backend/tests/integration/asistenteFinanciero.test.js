'use strict';

const request = require('supertest');
const app = require('../../src/app');
const groqClient = require('../../src/services/ia/groqClient');
const {
  sequelize,
  Usuario,
  DeudaActual,
  TipoCambio,
  BitacoraAgenteIa,
} = require('../../src/models');
const { firmarTokenSesion } = require('../../src/middlewares/authMiddleware');
const { generarTokenCsrf } = require('../../src/middlewares/csrf');

const HAS_LIVE_DB = process.env.SOLON_TEST_DB_CONFIGURED === 'true';
const describeDb = HAS_LIVE_DB ? describe : describe.skip;

if (!HAS_LIVE_DB) {
  console.warn(
    '[asistenteFinanciero.test.js] SOLON_TEST_DB_CONFIGURED no activo; omitiendo pruebas de integracion.'
  );
}

describeDb('Integracion Asistente Financiero Conversacional y No Regresion RAG (PostgreSQL vivo)', () => {
  const sufijo = Date.now();
  let deudor;
  let asesor;
  let admin;
  let tipoCambioTest;

  beforeAll(async () => {
    tipoCambioTest = await TipoCambio.create({
      fecha: '2026-12-01',
      compra_usd: 500.0,
      venta_usd: 510.0,
      fuente: 'BCCR',
      updated_at: new Date(),
    });

    deudor = await Usuario.create({
      rol: 'deudor',
      nombre: 'Roberto Morales Vargas',
      email: `asistente_deudor_${sufijo}@solon.test`,
      password_hash: 'ClaveSegura2026!',
      moneda_preferida: 'CRC',
      ingreso_neto_mensual: 1000000,
      gastos_fijos_mensuales: 300000,
    });

    asesor = await Usuario.create({
      rol: 'asesor_financiero',
      nombre: 'Asesora Prueba',
      email: `asistente_asesor_${sufijo}@solon.test`,
      password_hash: 'ClaveSegura2026!',
      moneda_preferida: 'CRC',
    });

    admin = await Usuario.create({
      rol: 'administrador',
      nombre: 'Admin Prueba',
      email: `asistente_admin_${sufijo}@solon.test`,
      password_hash: 'ClaveSegura2026!',
      moneda_preferida: 'CRC',
    });

    await DeudaActual.create({
      usuario_id: deudor.id,
      descripcion: 'Tarjeta personal',
      cuota_mensual: 100000,
      moneda: 'CRC',
      activa: true,
      archivada: false,
    });

    await DeudaActual.create({
      usuario_id: deudor.id,
      descripcion: 'Cuota equipo USD',
      cuota_mensual: 100,
      moneda: 'USD',
      activa: true,
      archivada: false,
    });

    await DeudaActual.create({
      usuario_id: deudor.id,
      descripcion: 'Deuda cancelada archivada',
      cuota_mensual: 250000,
      moneda: 'CRC',
      activa: false,
      archivada: true,
      archivada_en: new Date(),
    });

    await DeudaActual.create({
      usuario_id: deudor.id,
      descripcion: 'Deuda pausada temporal',
      cuota_mensual: 90000,
      moneda: 'CRC',
      activa: false,
      archivada: false,
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    if (deudor) {
      await BitacoraAgenteIa.destroy({ where: { usuario_id: deudor.id } });
      await DeudaActual.destroy({ where: { usuario_id: deudor.id } });
      await Usuario.destroy({ where: { id: deudor.id } });
    }
    if (asesor) await Usuario.destroy({ where: { id: asesor.id } });
    if (admin) await Usuario.destroy({ where: { id: admin.id } });
    if (tipoCambioTest) await TipoCambio.destroy({ where: { id: tipoCambioTest.id } });
    await sequelize.close();
  });

  test('GET /api/asistente/contexto calcula salario libre exacto excluyendo archivadas y convirtiendo USD BCCR', async () => {
    const jwtDeudor = firmarTokenSesion(deudor);

    const res = await request(app)
      .get('/api/asistente/contexto')
      .set('Cookie', [`sid=${jwtDeudor}`]);

    expect(res.status).toBe(200);
    const ctx = res.body.contexto_financiero;
    // Cuotas activas: 100,000 CRC + 100 USD * 510 = 151,000 CRC -> Excedente = 1,000,000 - 300,000 - 151,000 = 549,000
    expect(ctx.moneda_principal).toBe('CRC');
    expect(ctx.ingreso_neto_mensual).toBe(1000000);
    expect(ctx.gastos_fijos_mensuales).toBe(300000);
    expect(ctx.total_cuotas_vigentes).toBe(151000);
    expect(ctx.excedente_libre_actual).toBe(549000);
    expect(ctx.dti_actual_pct).toBe(15.1);
    expect(ctx.tramo_dti_actual).toBe('saludable');
    expect(ctx.conteo_deudas).toEqual({ activas: 2, pausadas: 1, archivadas: 1 });
    expect(ctx.exposicion_otra_moneda).toEqual({ moneda_otra: 'USD', total_otra_moneda: 100 });
  });

  test('POST /api/asistente/conversar responde salario libre con cero PII hacia Groq', async () => {
    const jwtDeudor = firmarTokenSesion(deudor);
    const csrfDeudor = generarTokenCsrf(deudor.id);

    const spyGroq = jest.spyOn(groqClient, 'ejecutarAgenteTexto').mockResolvedValue({
      respuesta: 'Su salario libre actual es de ₡549,000.00 después de sus gastos esenciales y cuotas vigentes.',
      recomendaciones: ['Conserve una reserva mensual equivalente al diez por ciento de su excedente.'],
      siguiente_pregunta_sugerida: '¿Desea simular un financiamiento nuevo contra este presupuesto?',
    });

    const res = await request(app)
      .post('/api/asistente/conversar')
      .set('Cookie', [`sid=${jwtDeudor}`])
      .set('X-CSRF-Token', csrfDeudor)
      .send({
        mensaje: 'Soy Roberto Morales Vargas, correo roberto@ejemplo.cr, ¿cuánto me queda libre?',
      });

    expect(res.status).toBe(200);
    expect(res.body.degradado).toBe(false);
    expect(res.body.contexto_financiero.excedente_libre_actual).toBe(549000);
    expect(res.body.respuesta).toContain('₡549,000.00');

    expect(spyGroq).toHaveBeenCalledTimes(1);
    const llamada = spyGroq.mock.calls[0][0];
    expect(llamada.codigoAgente).toBe('AGENTE_6_SALUD_FINANCIERA');
    const payloadSerializado = JSON.stringify(llamada.datosEntrada);
    expect(payloadSerializado).not.toContain('Roberto Morales Vargas');
    expect(payloadSerializado).not.toContain('roberto@ejemplo.cr');
    expect(payloadSerializado).not.toContain(deudor.email);
  });

  test('POST /api/asistente/conversar simula prestamo de 2,000,000 para carro y registra bitacora sin PII ante respaldo', async () => {
    const jwtDeudor = firmarTokenSesion(deudor);
    const csrfDeudor = generarTokenCsrf(deudor.id);

    jest.spyOn(groqClient, 'ejecutarAgenteTexto').mockRejectedValueOnce(new Error('Simulacion 429'));

    const res = await request(app)
      .post('/api/asistente/conversar')
      .set('Cookie', [`sid=${jwtDeudor}`])
      .set('X-CSRF-Token', csrfDeudor)
      .send({
        mensaje: 'Quiero sacar un préstamo de 2,000,000 de colones para un carro a 36 meses',
        historial: [
          {
            rol: 'usuario',
            contenido: 'Mi correo es prueba@correo.cr',
          },
        ],
      });

    expect(res.status).toBe(200);
    expect(res.body.degradado).toBe(true);
    expect(res.body.simulacion_escenario).not.toBeNull();
    expect(res.body.simulacion_escenario.tipo).toBe('prestamo');
    expect(res.body.simulacion_escenario.plazos).toHaveLength(3);
    expect(res.body.simulacion_escenario.alternativa_con_prima).not.toBeNull();
    expect(res.body.simulacion_escenario.alternativa_con_prima.prima_sugerida).toBe(400000);

    const registrosBitacora = await BitacoraAgenteIa.findAll({
      where: { usuario_id: deudor.id },
      order: [['id', 'DESC']],
    });
    expect(registrosBitacora.length).toBeGreaterThanOrEqual(1);
    expect(registrosBitacora[0].codigo_agente).toBe('AGENTE_6_SALUD_FINANCIERA');
    expect(registrosBitacora[0].estado).toBe('degradado');
    expect(registrosBitacora[0].resumen_sin_pii).not.toContain('Roberto Morales');
  });

  test('Seguridad HTTP: 401 sin sesion, 403 sin CSRF o rol distinto y 400 body strict', async () => {
    const jwtDeudor = firmarTokenSesion(deudor);
    const csrfDeudor = generarTokenCsrf(deudor.id);
    const jwtAsesor = firmarTokenSesion(asesor);
    const csrfAsesor = generarTokenCsrf(asesor.id);
    const jwtAdmin = firmarTokenSesion(admin);
    const csrfAdmin = generarTokenCsrf(admin.id);

    const res401 = await request(app).get('/api/asistente/contexto');
    expect(res401.status).toBe(401);

    const resNoCsrf = await request(app)
      .post('/api/asistente/conversar')
      .set('Cookie', [`sid=${jwtDeudor}`])
      .send({ mensaje: 'Consulta sin token CSRF' });
    expect(resNoCsrf.status).toBe(403);

    const resAsesor = await request(app)
      .post('/api/asistente/conversar')
      .set('Cookie', [`sid=${jwtAsesor}`])
      .set('X-CSRF-Token', csrfAsesor)
      .send({ mensaje: 'Consulta bloqueada por rol asesor' });
    expect(resAsesor.status).toBe(403);

    const resAdmin = await request(app)
      .get('/api/asistente/contexto')
      .set('Cookie', [`sid=${jwtAdmin}`])
      .set('X-CSRF-Token', csrfAdmin);
    expect(resAdmin.status).toBe(403);

    const resStrict = await request(app)
      .post('/api/asistente/conversar')
      .set('Cookie', [`sid=${jwtDeudor}`])
      .set('X-CSRF-Token', csrfDeudor)
      .send({
        mensaje: 'Consulta con campo extra prohibido',
        usuario_id_falso: 999,
      });
    expect(resStrict.status).toBe(400);
  });

  test('No regresion RAG: /api/rag/consultar sigue fail-closed con 0 citas fuera de dominio', async () => {
    const jwtDeudor = firmarTokenSesion(deudor);
    const csrfDeudor = generarTokenCsrf(deudor.id);

    const resRag = await request(app)
      .post('/api/rag/consultar')
      .set('Cookie', [`sid=${jwtDeudor}`])
      .set('X-CSRF-Token', csrfDeudor)
      .send({ pregunta: 'Reglamento municipal inexistente de estacionamientos espaciales zzz999' });

    expect(resRag.status).toBe(200);
    expect(resRag.body.fail_closed).toBe(true);
    expect(resRag.body.citas).toEqual([]);
  });
});
