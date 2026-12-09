'use strict';

const express = require('express');
const request = require('supertest');
const errorHandler = require('../../src/middlewares/errorHandler');
const { uploadImagen, validarMagicBytesImagen } = require('../../src/middlewares/uploadMiddleware');
const app = require('../../src/app');
const groqClient = require('../../src/services/ia/groqClient');
const comparadorComerciosAgent = require('../../src/services/ia/comparadorComerciosAgent');
const { sequelize, Usuario, TipoCambio, ComparacionPrecio } = require('../../src/models');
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
    expect(resCalc.body.analisis.proyeccion_escalonada).toBeNull();
  });

  test('RAG activa fail-closed en pregunta fuera de dominio (Japon), recupera fichas en Ley de Usura y expone proyeccion_escalonada', async () => {
    const jwtUser = firmarTokenSesion(deudor);
    const csrfUser = generarTokenCsrf(deudor.id);

    const spyGroq = jest.spyOn(groqClient, 'ejecutarAgenteTexto').mockResolvedValue({
      respuesta_markdown: 'La Ley N.º 9859 obliga al BCCR a fijar topes máximos de interés para prevenir la usura.',
      citas: [{ codigo: 'RAG-007', titulo: 'Ley N.º 9859 (Ley de Usura)' }],
    });

    try {
      const resJapon = await request(app)
        .post('/api/rag/consultar')
        .set('Cookie', [`sid=${jwtUser}`])
        .set('X-CSRF-Token', csrfUser)
        .send({ pregunta: '¿Cuáles son los impuestos vigentes para comprar acciones tecnológicas en la bolsa de Japón?' });

      expect(resJapon.status).toBe(200);
      expect(resJapon.body.fail_closed).toBe(true);
      expect(resJapon.body.citas).toEqual([]);
      expect(spyGroq).not.toHaveBeenCalled();

      const resUsura = await request(app)
        .post('/api/rag/consultar')
        .set('Cookie', [`sid=${jwtUser}`])
        .set('X-CSRF-Token', csrfUser)
        .send({
          pregunta: '¿Qué establece la Ley de Usura en Costa Rica sobre tasas máximas y cómo puedo proteger mis derechos al financiar una compra?',
        });

      expect(resUsura.status).toBe(200);
      expect(resUsura.body.fail_closed).toBe(false);
      expect(Array.isArray(resUsura.body.citas)).toBe(true);
      expect(resUsura.body.citas.length).toBeGreaterThan(0);
    } finally {
      spyGroq.mockRestore();
    }

    const resEscalonada = await request(app)
      .post('/api/analisis/calcular')
      .set('Cookie', [`sid=${jwtUser}`])
      .set('X-CSRF-Token', csrfUser)
      .send({
        nombre_producto: 'Motocicleta Tasa Escalonada',
        moneda: 'CRC',
        precio_contado: 1800000,
        prima: 0,
        cuota: 90000,
        periodicidad: 'mensual',
        plazo_meses: 24,
        tasa_anual_nominal: 18,
        tiene_tasa_escalonada: true,
        tasa_escalonada_anual: 38,
        mes_inicio_escalonada: 7,
      });

    expect(resEscalonada.status).toBe(201);
    expect(resEscalonada.body.analisis.proyeccion_escalonada).toEqual({
      cuota_promocional_mensual: expect.any(Number),
      cuota_escalonada_mensual: expect.any(Number),
      saldo_en_transicion: expect.any(Number),
      mes_inicio_escalonada: 7,
    });
    expect(resEscalonada.body.analisis.proyeccion_escalonada.cuota_escalonada_mensual).toBeGreaterThan(
      resEscalonada.body.analisis.proyeccion_escalonada.cuota_promocional_mensual
    );
  });

  test('Parte 3: Simulador persiste penalizacion_anticipada_pct=5, GET calcula ahorro_neto_intereses en vuelo y comparaciones ordenan modelo_exacto antes que similar', async () => {
    const jwtUser = firmarTokenSesion(deudor);
    const csrfUser = generarTokenCsrf(deudor.id);

    const resCalc = await request(app)
      .post('/api/analisis/calcular')
      .set('Cookie', [`sid=${jwtUser}`])
      .set('X-CSRF-Token', csrfUser)
      .send({
        nombre_producto: 'Refrigeradora Samsung Inverter 14 pies RT38DG6224S9AP',
        moneda: 'CRC',
        precio_contado: 449000,
        prima: 49000,
        cuota: 30000,
        periodicidad: 'mensual',
        plazo_meses: 18,
        tasa_anual_nominal: 41.09,
        tiene_tasa_escalonada: false,
      });

    expect(resCalc.status).toBe(201);
    const analisisId = resCalc.body.analisis.id;

    // 1. Simular abono extraordinario con penalizacion_anticipada_pct = 5
    const spyEstratega = jest.spyOn(groqClient, 'ejecutarAgenteTexto').mockRejectedValue(new Error('Simular degradacion controlada'));
    let resSim;
    try {
      resSim = await request(app)
        .post(`/api/analisis/${analisisId}/simular-amortizacion`)
        .set('Cookie', [`sid=${jwtUser}`])
        .set('X-CSRF-Token', csrfUser)
        .send({
          abono_extra_mensual: 15000,
          penalizacion_anticipada_pct: 5,
        });
    } finally {
      spyEstratega.mockRestore();
    }

    expect(resSim.status).toBe(201);
    expect(resSim.body.simulacion.penalizacion_anticipada_pct).toBe(5);
    expect(resSim.body.simulacion.monto_penalizacion_estimada).toBeGreaterThan(0);
    expect(resSim.body.simulacion.ahorro_neto_intereses).toBe(
      Number(
        (resSim.body.simulacion.intereses_ahorrados - resSim.body.simulacion.monto_penalizacion_estimada).toFixed(2)
      )
    );
    expect(typeof resSim.body.simulacion.conviene_abono_neto).toBe('boolean');

    // 2. Persistir 1 similar mas barata y 1 modelo_exacto mas cara y verificar GET ordenado + ahorro en vuelo
    await ComparacionPrecio.bulkCreate([
      {
        analisis_id: analisisId,
        comercio_nombre: 'Gollo',
        producto_encontrado: 'Refrigeradora Samsung RT42 15 pies',
        precio_contado: 380000,
        moneda: 'CRC',
        url_fuente: 'https://www.gollo.com/refri-rt42',
        origen: 'busqueda_web',
        dato_por_validar: false,
        nivel_coincidencia: 'similar',
        motivo_clasificacion: 'Opción comparable dentro de la misma categoría',
      },
      {
        analisis_id: analisisId,
        comercio_nombre: 'M Express',
        producto_encontrado: 'Refrigeradora Samsung RT38DG6224S9AP 14 pies',
        precio_contado: 400000,
        moneda: 'CRC',
        url_fuente: 'https://mexpress.co.cr/refri-rt38',
        origen: 'busqueda_web',
        dato_por_validar: false,
        nivel_coincidencia: 'modelo_exacto',
        motivo_clasificacion: 'Coincidencia exacta de código de modelo',
      },
    ]);

    const resGet = await request(app)
      .get(`/api/analisis/${analisisId}`)
      .set('Cookie', [`sid=${jwtUser}`]);

    expect(resGet.status).toBe(200);
    expect(resGet.body.analisis.simulaciones).toHaveLength(1);
    expect(resGet.body.analisis.simulaciones[0].penalizacion_anticipada_pct).toBe(5);
    expect(resGet.body.analisis.simulaciones[0].ahorro_neto_intereses).toBe(
      resSim.body.simulacion.ahorro_neto_intereses
    );

    expect(resGet.body.analisis.comparaciones.map((c) => [c.comercio_nombre, c.nivel_coincidencia])).toEqual([
      ['M Express', 'modelo_exacto'],
      ['Gollo', 'similar'],
    ]);
    expect(resGet.body.analisis.comparaciones[0].ahorro_vs_contado).toBe(49000);
    expect(resGet.body.analisis.comparaciones[0].ahorro_vs_credito_total).toBe(189000);

    // 3. Validacion 400 en penalizacion_anticipada_pct fuera de rango (-1 y 55)
    const resNeg = await request(app)
      .post(`/api/analisis/${analisisId}/simular-amortizacion`)
      .set('Cookie', [`sid=${jwtUser}`])
      .set('X-CSRF-Token', csrfUser)
      .send({ abono_extra_mensual: 15000, penalizacion_anticipada_pct: -1 });
    expect(resNeg.status).toBe(400);

    const resSobre = await request(app)
      .post(`/api/analisis/${analisisId}/simular-amortizacion`)
      .set('Cookie', [`sid=${jwtUser}`])
      .set('X-CSRF-Token', csrfUser)
      .send({ abono_extra_mensual: 15000, penalizacion_anticipada_pct: 55 });
    expect(resSobre.status).toBe(400);

    // 4. Conversion cambiaria BCCR en comparaciones USD sobre analisis CRC (no resta 449000 - 800 crudo)
    await ComparacionPrecio.create({
      analisis_id: analisisId,
      comercio_nombre: 'Tienda USD',
      producto_encontrado: 'Refrigeradora Samsung RT38D 14 pies',
      precio_contado: 800,
      moneda: 'USD',
      url_fuente: 'https://www.unimart.com/refri-usd',
      origen: 'busqueda_web',
      dato_por_validar: false,
      nivel_coincidencia: 'modelo_exacto',
      motivo_clasificacion: 'Coincidencia directa de serie de modelo',
    });

    const resGetUsd = await request(app)
      .get(`/api/analisis/${analisisId}`)
      .set('Cookie', [`sid=${jwtUser}`]);
    const compUsd = resGetUsd.body.analisis.comparaciones.find((c) => c.moneda === 'USD');
    expect(compUsd).toBeTruthy();
    expect(compUsd.ahorro_vs_contado).toBeLessThan(100000);

    // 5. Proteccion anti-borrado en comparar-precios ante fallo/0 resultados posteriores
    comparadorComerciosAgent.limpiarCacheComparador();
    const totalPrevio = await ComparacionPrecio.count({ where: { analisis_id: analisisId } });
    expect(totalPrevio).toBeGreaterThanOrEqual(1);

    const spyComparador = jest.spyOn(comparadorComerciosAgent, 'compararPreciosComercios');
    try {
      spyComparador.mockResolvedValueOnce({
        resultados: [],
        fuente: 'sin_resultados',
        degradado: true,
        desde_cache_reciente: false,
        total_verificados: 0,
        enlaces_descartados: 1,
        resumen_coincidencia: {
          exactos: 0,
          similares: 0,
          descartados_categoria: 2,
          descartados_enlace: 1,
          tiene_codigo_modelo: true,
        },
        busqueda_profunda: true,
      });

      const resConservado = await request(app)
        .post(`/api/analisis/${analisisId}/comparar-precios`)
        .set('Cookie', [`sid=${jwtUser}`])
        .set('X-CSRF-Token', csrfUser)
        .send({});
      expect(resConservado.status).toBe(200);
      expect(resConservado.body.conservado_anterior).toBe(true);
      expect(resConservado.body.degradado).toBe(false);
      expect(resConservado.body.comparaciones.length).toBe(totalPrevio);
      expect(resConservado.body.resumen_coincidencia.descartados_categoria).toBe(2);

      const totalDespuesConservacion = await ComparacionPrecio.count({ where: { analisis_id: analisisId } });
      expect(totalDespuesConservacion).toBe(totalPrevio);

      // Reemplazo atomico normal cuando si llegan nuevos enlaces verificados
      spyComparador.mockResolvedValueOnce({
        resultados: [
          {
            comercio_nombre: 'Unimart Costa Rica',
            producto_encontrado: 'Refrigeradora Samsung RT38D 14 pies',
            precio_contado: 419000,
            moneda: 'CRC',
            url_fuente: 'https://www.unimart.com/products/refri-samsung-rt38d',
            origen: 'busqueda_web',
            dato_por_validar: false,
            nivel_coincidencia: 'modelo_exacto',
            motivo_clasificacion: 'Coincidencia directa de serie de modelo',
          },
        ],
        fuente: 'busqueda_web',
        degradado: false,
        desde_cache_reciente: false,
        total_verificados: 1,
        enlaces_descartados: 0,
        resumen_coincidencia: {
          exactos: 1,
          similares: 0,
          descartados_categoria: 0,
          descartados_enlace: 0,
          tiene_codigo_modelo: true,
        },
        busqueda_profunda: true,
      });

      const resReemplazo = await request(app)
        .post(`/api/analisis/${analisisId}/comparar-precios`)
        .set('Cookie', [`sid=${jwtUser}`])
        .set('X-CSRF-Token', csrfUser)
        .send({});
      expect(resReemplazo.status).toBe(200);
      expect(resReemplazo.body.conservado_anterior).toBe(false);
      expect(resReemplazo.body.comparaciones).toHaveLength(1);
      expect(resReemplazo.body.comparaciones[0].url_fuente).toBe(
        'https://www.unimart.com/products/refri-samsung-rt38d'
      );

      // 6. Ordenamiento multimoneda (CRC/USD) por precio equivalente real BCCR dentro de cada nivel
      spyComparador.mockResolvedValueOnce({
        resultados: [
          {
            comercio_nombre: 'Tienda D USD Alta',
            producto_encontrado: 'Refrigeradora Samsung RT38D 14 pies',
            precio_contado: 99.99,
            moneda: 'USD',
            url_fuente: 'https://www.tiendad.cr/products/refri-d',
            origen: 'busqueda_web',
            dato_por_validar: false,
            nivel_coincidencia: 'modelo_exacto',
            motivo_clasificacion: 'Coincidencia directa de serie de modelo',
          },
          {
            comercio_nombre: 'Tienda C CRC Media',
            producto_encontrado: 'Refrigeradora Samsung RT38D 14 pies',
            precio_contado: 43000,
            moneda: 'CRC',
            url_fuente: 'https://www.tiendac.cr/products/refri-c',
            origen: 'busqueda_web',
            dato_por_validar: false,
            nivel_coincidencia: 'modelo_exacto',
            motivo_clasificacion: 'Coincidencia directa de serie de modelo',
          },
          {
            comercio_nombre: 'Tienda Similar Barata',
            producto_encontrado: 'Refrigeradora Samsung 14 pies Similar',
            precio_contado: 20,
            moneda: 'USD',
            url_fuente: 'https://www.tiendasimilar.cr/products/refri-sim',
            origen: 'busqueda_web',
            dato_por_validar: false,
            nivel_coincidencia: 'similar',
            motivo_clasificacion: 'Misma marca y capacidad',
          },
          {
            comercio_nombre: 'Tienda B CRC Baja',
            producto_encontrado: 'Refrigeradora Samsung RT38D 14 pies',
            precio_contado: 42500,
            moneda: 'CRC',
            url_fuente: 'https://www.tiendab.cr/products/refri-b',
            origen: 'busqueda_web',
            dato_por_validar: false,
            nivel_coincidencia: 'modelo_exacto',
            motivo_clasificacion: 'Coincidencia directa de serie de modelo',
          },
          {
            comercio_nombre: 'Tienda A USD Baja',
            producto_encontrado: 'Refrigeradora Samsung RT38D 14 pies',
            precio_contado: 42,
            moneda: 'USD',
            url_fuente: 'https://www.tiendaa.cr/products/refri-a',
            origen: 'busqueda_web',
            dato_por_validar: false,
            nivel_coincidencia: 'modelo_exacto',
            motivo_clasificacion: 'Coincidencia directa de serie de modelo',
          },
        ],
        fuente: 'busqueda_web',
        degradado: false,
        desde_cache_reciente: false,
        total_verificados: 5,
        enlaces_descartados: 0,
        resumen_coincidencia: {
          exactos: 4,
          similares: 1,
          descartados_categoria: 0,
          descartados_enlace: 0,
          tiene_codigo_modelo: true,
        },
        busqueda_profunda: true,
      });

      const ordenEsperado = [
        'Tienda A USD Baja',
        'Tienda B CRC Baja',
        'Tienda C CRC Media',
        'Tienda D USD Alta',
        'Tienda Similar Barata',
      ];

      const resPostMultimoneda = await request(app)
        .post(`/api/analisis/${analisisId}/comparar-precios`)
        .set('Cookie', [`sid=${jwtUser}`])
        .set('X-CSRF-Token', csrfUser)
        .send({});
      expect(resPostMultimoneda.status).toBe(200);
      expect(resPostMultimoneda.body.comparaciones.map((c) => c.comercio_nombre)).toEqual(ordenEsperado);
      const exactosPost = resPostMultimoneda.body.comparaciones.filter(
        (c) => c.nivel_coincidencia === 'modelo_exacto'
      );
      expect(exactosPost[0].ahorro_vs_contado).toBeGreaterThan(exactosPost[1].ahorro_vs_contado);
      expect(exactosPost[1].ahorro_vs_contado).toBeGreaterThan(exactosPost[2].ahorro_vs_contado);
      expect(exactosPost[2].ahorro_vs_contado).toBeGreaterThan(exactosPost[3].ahorro_vs_contado);

      const resGetMultimoneda = await request(app)
        .get(`/api/analisis/${analisisId}`)
        .set('Cookie', [`sid=${jwtUser}`]);
      expect(resGetMultimoneda.status).toBe(200);
      expect(resGetMultimoneda.body.analisis.comparaciones.map((c) => c.comercio_nombre)).toEqual(
        ordenEsperado
      );

      // Tambien conserva el orden multimoneda equivalente cuando se preserva el lote anterior
      spyComparador.mockResolvedValueOnce({
        resultados: [],
        fuente: 'sin_resultados',
        degradado: true,
        desde_cache_reciente: false,
        total_verificados: 0,
        enlaces_descartados: 0,
        resumen_coincidencia: {
          exactos: 0,
          similares: 0,
          descartados_categoria: 0,
          descartados_enlace: 0,
          tiene_codigo_modelo: true,
        },
        busqueda_profunda: true,
      });
      const resConservadoMultimoneda = await request(app)
        .post(`/api/analisis/${analisisId}/comparar-precios`)
        .set('Cookie', [`sid=${jwtUser}`])
        .set('X-CSRF-Token', csrfUser)
        .send({});
      expect(resConservadoMultimoneda.status).toBe(200);
      expect(resConservadoMultimoneda.body.conservado_anterior).toBe(true);
      expect(resConservadoMultimoneda.body.comparaciones.map((c) => c.comercio_nombre)).toEqual(
        ordenEsperado
      );
    } finally {
      spyComparador.mockRestore();
    }
  });
});
