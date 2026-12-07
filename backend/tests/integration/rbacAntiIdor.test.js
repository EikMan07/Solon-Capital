'use strict';

const request = require('supertest');
const app = require('../../src/app');
const groqClient = require('../../src/services/ia/groqClient');
const {
  sequelize,
  Usuario,
  DeudaActual,
  TipoCambio,
  AnalisisCredito,
  CasoAsesoria,
  BitacoraAgenteIa,
} = require('../../src/models');
const { firmarTokenSesion } = require('../../src/middlewares/authMiddleware');
const { generarTokenCsrf } = require('../../src/middlewares/csrf');

const HAS_LIVE_DB = process.env.SOLON_TEST_DB_CONFIGURED === 'true';
const describeDb = HAS_LIVE_DB ? describe : describe.skip;

describe('Integracion Webhook Auth n8n (sin dependencia BD)', () => {
  test('POST /api/webhooks/n8n/sincronizar-bccr omite verificarOrigen y rechaza 401 ante X-N8N-Secret invalido o ausente', async () => {
    const sinHeader = await request(app)
      .post('/api/webhooks/n8n/sincronizar-bccr')
      .send({});
    expect(sinHeader.status).toBe(401);

    const secretoInvalido = await request(app)
      .post('/api/webhooks/n8n/sincronizar-bccr')
      .set('X-N8N-Secret', 'credencial-erronea-0000')
      .send({});
    expect(secretoInvalido.status).toBe(401);
  });
});

if (!HAS_LIVE_DB) {
  console.warn('[rbacAntiIdor.test.js] DATABASE_URL_TEST no definido; omitiendo pruebas RBAC/IDOR en PostgreSQL vivo.');
}

describeDb('Integracion RBAC 4 roles, Anti-IDOR 404, Opt-in Asesoria y ultimo Admin 409 (PostgreSQL vivo)', () => {
  const sufijo = Date.now();
  let deudorA;
  let deudorB;
  let asesor;
  let admin;
  let auditor;
  let deudaAjena;
  let analisisCriticoA;
  let tipoCambio;

  beforeAll(async () => {
    [deudorA, deudorB, asesor, admin, auditor] = await Promise.all([
      Usuario.create({ rol: 'deudor', nombre: 'Deudor A', email: `deudora_${sufijo}@solon.test`, password_hash: 'ClaveSegura2026!', ingreso_neto_mensual: 800000 }),
      Usuario.create({ rol: 'deudor', nombre: 'Deudor B', email: `deudorb_${sufijo}@solon.test`, password_hash: 'ClaveSegura2026!', ingreso_neto_mensual: 800000 }),
      Usuario.create({ rol: 'asesor_financiero', nombre: 'Asesor Int', email: `asesor_${sufijo}@solon.test`, password_hash: 'ClaveSegura2026!' }),
      Usuario.create({ rol: 'administrador', nombre: 'Admin Int', email: `admin_${sufijo}@solon.test`, password_hash: 'ClaveSegura2026!' }),
      Usuario.create({ rol: 'auditor_gobernanza', nombre: 'Auditor Int', email: `auditor_${sufijo}@solon.test`, password_hash: 'ClaveSegura2026!' }),
    ]);

    deudaAjena = await DeudaActual.create({
      usuario_id: deudorB.id,
      descripcion: 'Deuda privada B',
      cuota_mensual: 50000,
      moneda: 'CRC',
    });

    tipoCambio = await TipoCambio.findOne({ order: [['fecha', 'DESC']] });
    if (!tipoCambio) {
      tipoCambio = await TipoCambio.create({ fecha: '2026-11-26', compra_usd: 503.1, venta_usd: 510.85, fuente: 'BCCR' });
    }

    analisisCriticoA = await AnalisisCredito.create({
      usuario_id: deudorA.id,
      tipo_cambio_id: tipoCambio.id,
      nombre_producto: 'Producto Critico',
      moneda: 'CRC',
      precio_contado: 500000,
      prima: 0,
      cuota: 30000,
      periodicidad: 'mensual',
      plazo_meses: 24,
      numero_cuotas: 24,
      tasa_anual_nominal: 32,
      tasa_efectiva_anual: 37.14,
      costo_total_real: 720000,
      intereses_totales: 220000,
      dti_porcentaje: 60.0,
      tramo_dti: 'sobreendeudamiento_critico',
      excedente_libre_residual: -20000,
      deficit_flujo: true,
      estado_validacion_tributaria: 'dato_por_validar',
      tipo_cambio_degradado: false,
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    if (asesor) {
      await BitacoraAgenteIa.destroy({ where: { usuario_id: asesor.id } });
    }
    await Usuario.destroy({ where: { id: [deudorA.id, deudorB.id, asesor.id, admin.id, auditor.id] } });
    await sequelize.close();
  });

  test('RBAC rechaza con 403 roles indebidos y anti-IDOR devuelve 404 en deudas ajenas', async () => {
    const jwtAuditor = firmarTokenSesion(auditor);
    const res403 = await request(app)
      .get('/api/admin/usuarios')
      .set('Cookie', [`sid=${jwtAuditor}`]);
    expect(res403.status).toBe(403);

    const jwtDeudorA = firmarTokenSesion(deudorA);
    const csrfA = generarTokenCsrf(deudorA.id);
    const resIdor = await request(app)
      .put(`/api/deudas/${deudaAjena.id}`)
      .set('Cookie', [`sid=${jwtDeudorA}`])
      .set('X-CSRF-Token', csrfA)
      .send({ descripcion: 'Intento IDOR' });
    expect(resIdor.status).toBe(404);
  });

  test('Flujo opt-in y revocacion de asesoria + bloqueo 403 al asesor tras revocar', async () => {
    const jwtA = firmarTokenSesion(deudorA);
    const csrfA = generarTokenCsrf(deudorA.id);
    const jwtAsesor = firmarTokenSesion(asesor);
    const csrfAsesor = generarTokenCsrf(asesor.id);

    const resSolicitar = await request(app)
      .post('/api/asesoria/solicitar')
      .set('Cookie', [`sid=${jwtA}`])
      .set('X-CSRF-Token', csrfA)
      .send({ analisis_id: analisisCriticoA.id, consentimiento_aceptado: true });
    expect(resSolicitar.status).toBe(201);
    const casoId = resSolicitar.body.caso.id;

    const resBandeja = await request(app)
      .get('/api/asesoria/casos')
      .set('Cookie', [`sid=${jwtAsesor}`]);
    expect(resBandeja.status).toBe(200);
    expect(resBandeja.body.casos.some((c) => c.id === casoId)).toBe(true);

    const resRevocar = await request(app)
      .post(`/api/asesoria/casos/${casoId}/revocar`)
      .set('Cookie', [`sid=${jwtA}`])
      .set('X-CSRF-Token', csrfA)
      .send({});
    expect(resRevocar.status).toBe(200);

    const resRecomendar = await request(app)
      .patch(`/api/asesoria/casos/${casoId}/recomendar`)
      .set('Cookie', [`sid=${jwtAsesor}`])
      .set('X-CSRF-Token', csrfAsesor)
      .send({ recomendacion_asesor: 'Consolidar deudas en una sola cuota mensual menor.' });
    expect(resRecomendar.status).toBe(403);
  });

  test('POST /api/asesoria/casos/:id/borrador-ia exige asesor_financiero, CSRF y consentimiento activo sin PII ni escritura automatica', async () => {
    const jwtA = firmarTokenSesion(deudorA);
    const csrfA = generarTokenCsrf(deudorA.id);
    const jwtAsesor = firmarTokenSesion(asesor);
    const csrfAsesor = generarTokenCsrf(asesor.id);
    const jwtAdmin = firmarTokenSesion(admin);
    const csrfAdmin = generarTokenCsrf(admin.id);
    const jwtAuditor = firmarTokenSesion(auditor);
    const csrfAuditor = generarTokenCsrf(auditor.id);

    const resSolicitar = await request(app)
      .post('/api/asesoria/solicitar')
      .set('Cookie', [`sid=${jwtA}`])
      .set('X-CSRF-Token', csrfA)
      .send({ analisis_id: analisisCriticoA.id, consentimiento_aceptado: true });
    expect(resSolicitar.status).toBe(201);
    const casoId = resSolicitar.body.caso.id;

    const spyGroq = jest.spyOn(groqClient, 'ejecutarAgenteTexto').mockResolvedValue({
      resumen_ejecutivo:
        'El compromiso mensual de 60.00% excede la zona prudente y genera presión de liquidez.',
      alertas_clave: ['Excedente libre residual negativo en el escenario actual'],
      recomendaciones_practicas: [
        'Evaluar ampliación de plazo o reducción de obligaciones antes de asumir nuevas cuotas',
      ],
    });

    const resOk = await request(app)
      .post(`/api/asesoria/casos/${casoId}/borrador-ia`)
      .set('Cookie', [`sid=${jwtAsesor}`])
      .set('X-CSRF-Token', csrfAsesor)
      .send({});
    expect(resOk.status).toBe(200);
    expect(resOk.body.caso_id).toBe(casoId);
    expect(resOk.body.degradado).toBe(false);
    expect(typeof resOk.body.borrador_recomendacion).toBe('string');
    expect(resOk.body.borrador_recomendacion).toContain('60.00%');

    expect(spyGroq).toHaveBeenCalledTimes(1);
    const payloadEnviado = JSON.stringify(spyGroq.mock.calls[0][0].datosEntrada);
    expect(payloadEnviado).not.toContain('Deudor A');
    expect(payloadEnviado).not.toContain(deudorA.email);
    expect(payloadEnviado).not.toContain('Producto Critico');

    const casoSinGuardar = await CasoAsesoria.findByPk(casoId);
    expect(casoSinGuardar.recomendacion_asesor).toBeNull();
    expect(casoSinGuardar.estado).toBe('abierto');

    jest.spyOn(groqClient, 'ejecutarAgenteTexto').mockRejectedValueOnce(new Error('Simulacion 429'));
    const resDegradado = await request(app)
      .post(`/api/asesoria/casos/${casoId}/borrador-ia`)
      .set('Cookie', [`sid=${jwtAsesor}`])
      .set('X-CSRF-Token', csrfAsesor)
      .send({});
    expect(resDegradado.status).toBe(200);
    expect(resDegradado.body.degradado).toBe(true);
    expect(resDegradado.body.borrador_recomendacion).toContain('El nivel de endeudamiento');
    expect(resDegradado.body.borrador_recomendacion).not.toContain('Tu nivel');
    expect(resDegradado.body.borrador_recomendacion).not.toContain('tus gastos');
    expect(resDegradado.body.borrador_recomendacion).not.toMatch(/\bDTI\b/);
    expect(resDegradado.body.borrador_recomendacion).not.toMatch(/[a-z]{2,}_[a-z0-9_]{2,}/);

    const casoPostDegradacion = await CasoAsesoria.findByPk(casoId);
    expect(casoPostDegradacion.recomendacion_asesor).toBeNull();
    expect(casoPostDegradacion.estado).toBe('abierto');

    const res401 = await request(app)
      .post(`/api/asesoria/casos/${casoId}/borrador-ia`)
      .send({});
    expect(res401.status).toBe(401);

    for (const badId of ['abc', '0', '-1']) {
      const res400 = await request(app)
        .post(`/api/asesoria/casos/${badId}/borrador-ia`)
        .set('Cookie', [`sid=${jwtAsesor}`])
        .set('X-CSRF-Token', csrfAsesor)
        .send({});
      expect(res400.status).toBe(400);
    }

    const resSinCsrf = await request(app)
      .post(`/api/asesoria/casos/${casoId}/borrador-ia`)
      .set('Cookie', [`sid=${jwtAsesor}`])
      .send({});
    expect(resSinCsrf.status).toBe(403);

    for (const [jwtRol, csrfRol] of [
      [jwtA, csrfA],
      [jwtAdmin, csrfAdmin],
      [jwtAuditor, csrfAuditor],
    ]) {
      const resRol = await request(app)
        .post(`/api/asesoria/casos/${casoId}/borrador-ia`)
        .set('Cookie', [`sid=${jwtRol}`])
        .set('X-CSRF-Token', csrfRol)
        .send({});
      expect(resRol.status).toBe(403);
    }

    const res404 = await request(app)
      .post('/api/asesoria/casos/999999/borrador-ia')
      .set('Cookie', [`sid=${jwtAsesor}`])
      .set('X-CSRF-Token', csrfAsesor)
      .send({});
    expect(res404.status).toBe(404);

    const resRevocar = await request(app)
      .post(`/api/asesoria/casos/${casoId}/revocar`)
      .set('Cookie', [`sid=${jwtA}`])
      .set('X-CSRF-Token', csrfA)
      .send({});
    expect(resRevocar.status).toBe(200);

    const resRevocado = await request(app)
      .post(`/api/asesoria/casos/${casoId}/borrador-ia`)
      .set('Cookie', [`sid=${jwtAsesor}`])
      .set('X-CSRF-Token', csrfAsesor)
      .send({});
    expect(resRevocado.status).toBe(403);
  });

  test('Bloque 5-A: analisis, casos y borrador IA exponen moneda_perfil sin PII y auditoria conserva HH:mm:ss', async () => {
    const jwtA = firmarTokenSesion(deudorA);
    const csrfA = generarTokenCsrf(deudorA.id);
    const jwtAsesor = firmarTokenSesion(asesor);
    const csrfAsesor = generarTokenCsrf(asesor.id);
    const jwtAuditor = firmarTokenSesion(auditor);

    const analisisUsd = await AnalisisCredito.create({
      usuario_id: deudorA.id,
      tipo_cambio_id: tipoCambio.id,
      nombre_producto: 'Vehiculo USD Perfil CRC',
      moneda: 'USD',
      precio_contado: 34000,
      prima: 0,
      cuota: 877.5,
      periodicidad: 'mensual',
      plazo_meses: 60,
      numero_cuotas: 60,
      tasa_anual_nominal: 18.5,
      tasa_efectiva_anual: 20.15,
      costo_total_real: 52650,
      intereses_totales: 18650,
      dti_porcentaje: 64.56,
      tramo_dti: 'sobreendeudamiento_critico',
      excedente_libre_residual: 21467.31,
      deficit_flujo: false,
      estado_validacion_tributaria: 'verificado',
      tipo_cambio_degradado: false,
    });

    const resListaAnalisis = await request(app)
      .get('/api/analisis')
      .set('Cookie', [`sid=${jwtA}`]);
    expect(resListaAnalisis.status).toBe(200);
    const itemUsd = resListaAnalisis.body.analisis.find((a) => a.id === analisisUsd.id);
    expect(itemUsd.moneda).toBe('USD');
    expect(itemUsd.moneda_perfil).toBe('CRC');
    expect(itemUsd.usuario).toBeUndefined();

    const resDetalleAnalisis = await request(app)
      .get(`/api/analisis/${analisisUsd.id}`)
      .set('Cookie', [`sid=${jwtA}`]);
    expect(resDetalleAnalisis.status).toBe(200);
    expect(resDetalleAnalisis.body.analisis.moneda_perfil).toBe('CRC');
    expect(resDetalleAnalisis.body.analisis.usuario).toBeUndefined();

    const resSolicitarUsd = await request(app)
      .post('/api/asesoria/solicitar')
      .set('Cookie', [`sid=${jwtA}`])
      .set('X-CSRF-Token', csrfA)
      .send({ analisis_id: analisisUsd.id, consentimiento_aceptado: true });
    expect(resSolicitarUsd.status).toBe(201);
    const casoUsdId = resSolicitarUsd.body.caso.id;

    const resCasosAsesor = await request(app)
      .get('/api/asesoria/casos')
      .set('Cookie', [`sid=${jwtAsesor}`]);
    expect(resCasosAsesor.status).toBe(200);
    const casoUsd = resCasosAsesor.body.casos.find((c) => c.id === casoUsdId);
    expect(casoUsd.analisis.moneda).toBe('USD');
    expect(casoUsd.analisis.moneda_perfil).toBe('CRC');
    expect(casoUsd.analisis.usuario).toBeUndefined();
    expect(JSON.stringify(casoUsd)).not.toContain(deudorA.email);
    expect(JSON.stringify(casoUsd)).not.toContain('Deudor A');

    const spyGroq = jest.spyOn(groqClient, 'ejecutarAgenteTexto').mockResolvedValue({
      resumen_ejecutivo:
        'Su nivel de endeudamiento es 64.56% con excedente libre residual de ₡21,467.31 y exposición cambiaria real frente a su ingreso en colones.',
      alertas_clave: ['Existe exposición cambiaria real por deuda en dólares e ingreso en colones'],
      recomendaciones_practicas: ['Evaluar opciones en colones antes de formalizar'],
    });

    const resBorrador = await request(app)
      .post(`/api/asesoria/casos/${casoUsdId}/borrador-ia`)
      .set('Cookie', [`sid=${jwtAsesor}`])
      .set('X-CSRF-Token', csrfAsesor)
      .send({});
    expect(resBorrador.status).toBe(200);
    expect(resBorrador.body.moneda_perfil).toBe('CRC');
    expect(spyGroq.mock.calls[0][0].datosEntrada).toMatchObject({
      moneda_credito: 'USD',
      moneda_perfil: 'CRC',
      exposicion_cambiaria: true,
    });
    expect(resBorrador.body.borrador_recomendacion).toContain('₡21,467.31');
    expect(JSON.stringify(resBorrador.body)).not.toContain(deudorA.email);
    spyGroq.mockRestore();

    const resConsentimientos = await request(app)
      .get('/api/auditoria/consentimientos')
      .set('Cookie', [`sid=${jwtAuditor}`]);
    expect(resConsentimientos.status).toBe(200);
    expect(resConsentimientos.body.consentimientos.length).toBeGreaterThan(0);
    expect(resConsentimientos.body.consentimientos[0].otorgado_en).toMatch(
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/
    );

    const csrfAuditor = generarTokenCsrf(auditor.id);
    const spyAgente8 = jest.spyOn(groqClient, 'ejecutarAgenteTexto').mockResolvedValueOnce({
      estado_general: 'Compliant without critical incidents',
      hallazgos: ['All technical logs remain free of personal identifiers.'],
      recomendaciones_gobernanza: ['Keep periodic review of external email delivery under Law No. 8968.'],
    });
    const resRepEn = await request(app)
      .post('/api/auditoria/reporte-cumplimiento')
      .set('Cookie', [`sid=${jwtAuditor}`])
      .set('X-CSRF-Token', csrfAuditor)
      .send({ idioma: 'en' });
    expect(resRepEn.status).toBe(200);
    expect(resRepEn.body.reporte.estado_general).toBe('Compliant without critical incidents');
    expect(spyAgente8.mock.calls[0][0].datosEntrada.idioma_codigo).toBe('en');
    spyAgente8.mockRestore();

    const spyAgente8Vacio = jest.spyOn(groqClient, 'ejecutarAgenteTexto').mockResolvedValueOnce({
      estado_general: 'Conforme sin incidentes críticos',
      hallazgos: ['Bitácora sin datos personales.'],
      recomendaciones_gobernanza: ['Mantener trazabilidad conforme a Ley N.º 8968.'],
    });
    const resRepVacio = await request(app)
      .post('/api/auditoria/reporte-cumplimiento')
      .set('Cookie', [`sid=${jwtAuditor}`])
      .set('X-CSRF-Token', csrfAuditor)
      .send({});
    expect(resRepVacio.status).toBe(200);
    expect(spyAgente8Vacio.mock.calls[0][0].datosEntrada.idioma_codigo).toBe('es');
    spyAgente8Vacio.mockRestore();

    const resRepFr = await request(app)
      .post('/api/auditoria/reporte-cumplimiento')
      .set('Cookie', [`sid=${jwtAuditor}`])
      .set('X-CSRF-Token', csrfAuditor)
      .send({ idioma: 'fr' });
    expect(resRepFr.status).toBe(400);

    const resRepExtra = await request(app)
      .post('/api/auditoria/reporte-cumplimiento')
      .set('Cookie', [`sid=${jwtAuditor}`])
      .set('X-CSRF-Token', csrfAuditor)
      .send({ idioma: 'en', extra: 1 });
    expect(resRepExtra.status).toBe(400);
  });

  test('Proteccion 409 impide degradar al ultimo administrador activo', async () => {
    const totalAdmins = await Usuario.count({ where: { rol: 'administrador' } });
    if (totalAdmins === 1) {
      const jwtAdmin = firmarTokenSesion(admin);
      const csrfAdmin = generarTokenCsrf(admin.id);
      const resDegradar = await request(app)
        .patch(`/api/admin/usuarios/${admin.id}/rol`)
        .set('Cookie', [`sid=${jwtAdmin}`])
        .set('X-CSRF-Token', csrfAdmin)
        .send({ rol: 'deudor' });
      expect(resDegradar.status).toBe(409);
    }
  });
});
