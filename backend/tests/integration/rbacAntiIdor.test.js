'use strict';

const request = require('supertest');
const app = require('../../src/app');
const { sequelize, Usuario, DeudaActual, TipoCambio, AnalisisCredito } = require('../../src/models');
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

  afterAll(async () => {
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
