'use strict';

const express = require('express');
const request = require('supertest');
const errorHandler = require('../../src/middlewares/errorHandler');
const { uploadImagen, validarMagicBytesImagen } = require('../../src/middlewares/uploadMiddleware');
const app = require('../../src/app');
const { sequelize, Usuario, TipoCambio } = require('../../src/models');
const { firmarTokenSesion } = require('../../src/middlewares/authMiddleware');
const { generarTokenCsrf } = require('../../src/middlewares/csrf');

const HAS_LIVE_DB = process.env.SOLON_TEST_DB_CONFIGURED === 'true';
const describeDb = HAS_LIVE_DB ? describe : describe.skip;

describe('Integracion Upload Magic Bytes / Limite 1.5 MB (sin dependencia BD)', () => {
  const miniApp = express();
  miniApp.post('/test-upload', uploadImagen, validarMagicBytesImagen, (req, res) => {
    res.status(200).json({ mime: req.imagenMimeDetectado });
  });
  miniApp.use(errorHandler);

  test('Rechaza archivo disfrazado con 400 y archivo > 1.5 MB con 413', async () => {
    const archivoFalso = Buffer.from('NOT_A_REAL_JPEG_CONTENT_TEST');
    const resFalso = await request(miniApp)
      .post('/test-upload')
      .attach('imagen', archivoFalso, { filename: 'etiqueta.jpg', contentType: 'image/jpeg' });
    expect(resFalso.status).toBe(400);
    expect(resFalso.body.error.codigo).toBe('IMAGEN_FORMATO_INVALIDO');

    const bufferGigante = Buffer.alloc(1.6 * 1024 * 1024, 0xff);
    const resGrande = await request(miniApp)
      .post('/test-upload')
      .attach('imagen', bufferGigante, { filename: 'gigante.jpg', contentType: 'image/jpeg' });
    expect(resGrande.status).toBe(413);
    expect(resGrande.body.error.codigo).toBe('ARCHIVO_DEMASIADO_GRANDE');
  });
});

if (!HAS_LIVE_DB) {
  console.warn('[analisisDegradacion.test.js] DATABASE_URL_TEST no definido; omitiendo pruebas de degradacion contra PostgreSQL vivo.');
}

describeDb('Integracion Analisis, Degradacion BCCR/Hacienda/Groq y RAG 2 pasos + fail-closed (PostgreSQL vivo)', () => {
  const sufijo = Date.now();
  let deudor;
  let tipoCambioViejo;

  beforeAll(async () => {
    deudor = await Usuario.create({
      rol: 'deudor',
      nombre: 'Deudor Degradacion',
      email: `degrad_${sufijo}@solon.test`,
      password_hash: 'ClaveSegura2026!',
      moneda_preferida: 'CRC',
      ingreso_neto_mensual: 950000,
      gastos_fijos_mensuales: 300000,
    });

    tipoCambioViejo = await TipoCambio.create({
      fecha: '2020-01-15',
      compra_usd: 500.0,
      venta_usd: 510.0,
      fuente: 'BCCR',
      updated_at: new Date('2020-01-15T12:00:00Z'),
    });
  });

  afterAll(async () => {
    await Usuario.destroy({ where: { id: deudor.id } });
    await TipoCambio.destroy({ where: { id: tipoCambioViejo.id } });
    await sequelize.close();
  });

  test('Consulta RAG con 0 coincidencias responde en modo fail-closed sin inventar', async () => {
    const jwtUser = firmarTokenSesion(deudor);
    const csrfUser = generarTokenCsrf(deudor.id);

    const resRag = await request(app)
      .post('/api/rag/consultar')
      .set('Cookie', [`sid=${jwtUser}`])
      .set('X-CSRF-Token', csrfUser)
      .send({ pregunta: 'Normativa ficticia xyzqwerty987654 no existente' });

    expect(resRag.status).toBe(200);
    expect(resRag.body.fail_closed).toBe(true);
    expect(resRag.body.citas).toEqual([]);
  });

  test('Calcular credito con Hacienda sin cedula marca dato_por_validar', async () => {
    const jwtUser = firmarTokenSesion(deudor);
    const csrfUser = generarTokenCsrf(deudor.id);

    const resCalc = await request(app)
      .post('/api/analisis/calcular')
      .set('Cookie', [`sid=${jwtUser}`])
      .set('X-CSRF-Token', csrfUser)
      .send({
        nombre_producto: 'Producto Sin Cedula Int',
        moneda: 'CRC',
        precio_contado: 500000,
        prima: 50000,
        cuota: 26500,
        periodicidad: 'mensual',
        plazo_meses: 24,
      });

    expect(resCalc.status).toBe(201);
    expect(resCalc.body.analisis.estado_validacion_tributaria).toBe('dato_por_validar');
  });
});
