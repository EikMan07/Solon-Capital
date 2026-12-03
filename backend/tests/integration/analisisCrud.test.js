'use strict';

const request = require('supertest');
const app = require('../../src/app');
const groqClient = require('../../src/services/ia/groqClient');
const saludFinancieraAgent = require('../../src/services/ia/saludFinancieraAgent');
const haciendaService = require('../../src/services/haciendaService');
const {
  sequelize,
  AnalisisCredito,
  BitacoraAgenteIa,
  CasoAsesoria,
  ComparacionPrecio,
  ConsentimientoLegal,
  SimulacionAmortizacion,
  TipoCambio,
  Usuario,
} = require('../../src/models');
const { firmarTokenSesion } = require('../../src/middlewares/authMiddleware');
const { generarTokenCsrf } = require('../../src/middlewares/csrf');

const HAS_LIVE_DB = process.env.SOLON_TEST_DB_CONFIGURED === 'true';
const describeDb = HAS_LIVE_DB ? describe : describe.skip;

describeDb('Integracion CRUD Analisis de Credito: PATCH y DELETE adversarios A-G', () => {
  const sufijo = Date.now();
  let deudor1;
  let deudor2;
  let asesor;
  let administrador;
  let auditor;
  let spySalud;
  let spyHacienda;

  const crearCookieYCsrf = (usuario) => ({
    jwt: firmarTokenSesion(usuario),
    csrf: generarTokenCsrf(usuario.id),
  });

  beforeAll(async () => {
    deudor1 = await Usuario.create({
      rol: 'deudor',
      nombre: 'Deudor Analisis CRUD Uno',
      email: `crud_deudor1_${sufijo}@solon.test`,
      password_hash: 'ClaveSegura2026!',
      moneda_preferida: 'CRC',
      ingreso_neto_mensual: 950000,
      gastos_fijos_mensuales: 300000,
    });

    deudor2 = await Usuario.create({
      rol: 'deudor',
      nombre: 'Deudor Analisis CRUD Dos',
      email: `crud_deudor2_${sufijo}@solon.test`,
      password_hash: 'ClaveSegura2026!',
      moneda_preferida: 'CRC',
      ingreso_neto_mensual: 900000,
      gastos_fijos_mensuales: 250000,
    });

    asesor = await Usuario.create({
      rol: 'asesor_financiero',
      nombre: 'Asesor CRUD Test',
      email: `crud_asesor_${sufijo}@solon.test`,
      password_hash: 'ClaveSegura2026!',
    });

    administrador = await Usuario.create({
      rol: 'administrador',
      nombre: 'Admin CRUD Test',
      email: `crud_admin_${sufijo}@solon.test`,
      password_hash: 'ClaveSegura2026!',
    });

    auditor = await Usuario.create({
      rol: 'auditor_gobernanza',
      nombre: 'Auditor CRUD Test',
      email: `crud_auditor_${sufijo}@solon.test`,
      password_hash: 'ClaveSegura2026!',
    });

    const existenteTc = await TipoCambio.findOne({ order: [['fecha', 'DESC']] });
    if (!existenteTc) {
      await TipoCambio.create({
        fecha: new Date().toISOString().slice(0, 10),
        compra_usd: 500.0,
        venta_usd: 510.0,
        fuente: 'BCCR',
      });
    }

    spySalud = jest.spyOn(saludFinancieraAgent, 'generarResumenSalud').mockResolvedValue({
      resumen: 'Resumen financiero actualizado de prueba sin PII.',
      degradado: false,
    });

    spyHacienda = jest.spyOn(haciendaService, 'validarComercioTributario').mockResolvedValue({
      comercio_id: null,
      comercio: null,
      estado_validacion_tributaria: 'dato_por_validar',
    });
  });

  afterAll(async () => {
    spySalud?.mockRestore();
    spyHacienda?.mockRestore();
    await BitacoraAgenteIa.destroy({ where: { usuario_id: [deudor1.id, deudor2.id] } });
    await AnalisisCredito.destroy({ where: { usuario_id: [deudor1.id, deudor2.id] } });
    await ConsentimientoLegal.destroy({ where: { usuario_id: [deudor1.id, deudor2.id] } });
    await Usuario.destroy({
      where: { id: [deudor1.id, deudor2.id, asesor.id, administrador.id, auditor.id] },
    });
    await sequelize.close();
  });

  test('PATCH /api/analisis/:id recalcula 36->10 meses, transiciona tasa escalonada (Caso A), protege ceros anti-falsy (Caso B) y maneja moneda/comercio (Caso C)', async () => {
    const auth = crearCookieYCsrf(deudor1);

    const resCrear = await request(app)
      .post('/api/analisis/calcular')
      .set('Cookie', [`sid=${auth.jwt}`])
      .set('X-CSRF-Token', auth.csrf)
      .send({
        nombre_producto: 'Smartphone Gama Alta CRUD',
        comercio_nombre: 'Comercio Prueba',
        moneda: 'CRC',
        precio_contado: 449000,
        prima: 49000,
        cuota: 19500,
        periodicidad: 'mensual',
        plazo_meses: 36,
        tiene_tasa_escalonada: false,
      });

    expect(resCrear.status).toBe(201);
    const analisisId = resCrear.body.analisis.id;

    await SimulacionAmortizacion.create({
      analisis_id: analisisId,
      abono_extra_mensual: 25000,
      meses_reducidos: 8,
      intereses_ahorrados: 85000,
      estrategia_ia: 'Simulacion previa de prueba',
    });

    await ComparacionPrecio.create({
      analisis_id: analisisId,
      comercio_nombre: 'Tienda Referencia',
      precio_contado: 449000,
      moneda: 'CRC',
      url_fuente: 'https://ejemplo.solon.test/producto',
      origen: 'busqueda_web',
      dato_por_validar: false,
    });

    // Edicion de plazo y cuota manteniendo el mismo producto y moneda
    const resEditPlazo = await request(app)
      .patch(`/api/analisis/${analisisId}`)
      .set('Cookie', [`sid=${auth.jwt}`])
      .set('X-CSRF-Token', auth.csrf)
      .send({
        nombre_producto: 'Smartphone Gama Alta CRUD',
        comercio_nombre: 'Comercio Prueba',
        moneda: 'CRC',
        precio_contado: 449000,
        prima: 49000,
        cuota: 47913.47,
        periodicidad: 'mensual',
        plazo_meses: 10,
        tasa_anual_nominal: null,
        tiene_tasa_escalonada: false,
      });

    expect(resEditPlazo.status).toBe(200);
    expect(resEditPlazo.body.simulaciones_reiniciadas).toBe(true);
    expect(resEditPlazo.body.comparaciones_reiniciadas).toBe(false);
    expect(Number(resEditPlazo.body.analisis.costo_total_real)).toBeCloseTo(528134.7, 2);
    expect(Number(resEditPlazo.body.analisis.tasa_anual_nominal)).toBeCloseTo(41.09, 1);
    expect(resEditPlazo.body.analisis.simulaciones).toHaveLength(0);
    expect(resEditPlazo.body.analisis.comparaciones).toHaveLength(1);
    expect(Number(resEditPlazo.body.analisis.comparaciones[0].ahorro_vs_credito_total)).toBeCloseTo(79134.7, 2);

    // Caso A: activar tasa escalonada (false -> true) y luego desactivar (true -> false)
    const resEscActivar = await request(app)
      .patch(`/api/analisis/${analisisId}`)
      .set('Cookie', [`sid=${auth.jwt}`])
      .set('X-CSRF-Token', auth.csrf)
      .send({
        nombre_producto: 'Smartphone Gama Alta CRUD',
        comercio_nombre: 'Comercio Prueba',
        moneda: 'CRC',
        precio_contado: 449000,
        prima: 49000,
        cuota: 47913.47,
        periodicidad: 'mensual',
        plazo_meses: 12,
        tasa_anual_nominal: 18,
        tiene_tasa_escalonada: true,
        tasa_escalonada_anual: 42,
        mes_inicio_escalonada: 7,
      });

    expect(resEscActivar.status).toBe(200);
    expect(resEscActivar.body.analisis.tiene_tasa_escalonada).toBe(true);
    expect(resEscActivar.body.analisis.proyeccion_escalonada).not.toBeNull();
    expect(Number(resEscActivar.body.analisis.proyeccion_escalonada.cuota_escalonada_mensual)).toBeGreaterThan(
      Number(resEscActivar.body.analisis.proyeccion_escalonada.cuota_promocional_mensual)
    );

    const resEscDesactivar = await request(app)
      .patch(`/api/analisis/${analisisId}`)
      .set('Cookie', [`sid=${auth.jwt}`])
      .set('X-CSRF-Token', auth.csrf)
      .send({
        nombre_producto: 'Smartphone Gama Alta CRUD',
        comercio_nombre: 'Comercio Prueba',
        moneda: 'CRC',
        precio_contado: 449000,
        prima: 49000,
        cuota: 47913.47,
        periodicidad: 'mensual',
        plazo_meses: 10,
        tasa_anual_nominal: null,
        tiene_tasa_escalonada: false,
      });

    expect(resEscDesactivar.status).toBe(200);
    expect(resEscDesactivar.body.analisis.tiene_tasa_escalonada).toBe(false);
    expect(resEscDesactivar.body.analisis.tasa_escalonada_anual).toBeNull();
    expect(resEscDesactivar.body.analisis.mes_inicio_escalonada).toBeNull();
    expect(resEscDesactivar.body.analisis.proyeccion_escalonada).toBeNull();
    expect(resEscDesactivar.body.analisis.comparaciones).toHaveLength(1);

    // Caso B: anti-falsy 0 en prima y tasa_anual_nominal
    const resCeros = await request(app)
      .patch(`/api/analisis/${analisisId}`)
      .set('Cookie', [`sid=${auth.jwt}`])
      .set('X-CSRF-Token', auth.csrf)
      .send({
        nombre_producto: 'Smartphone Gama Alta CRUD',
        comercio_nombre: 'Comercio Prueba',
        moneda: 'CRC',
        precio_contado: 400000,
        prima: 0,
        cuota: 40000,
        periodicidad: 'mensual',
        plazo_meses: 10,
        tasa_anual_nominal: 0,
        tiene_tasa_escalonada: false,
      });

    expect(resCeros.status).toBe(200);
    expect(Number(resCeros.body.analisis.prima)).toBe(0);
    expect(Number(resCeros.body.analisis.tasa_anual_nominal)).toBe(0);
    expect(resCeros.body.analisis.es_tasa_implicita).toBe(false);
    expect(Number(resCeros.body.analisis.intereses_totales)).toBe(0);
    expect(Number(resCeros.body.analisis.costo_total_real)).toBe(400000);

    // Caso C: cambio de moneda CRC -> USD + cambio/limpieza de comercio y degradacion Hacienda [DATO POR VALIDAR]
    await SimulacionAmortizacion.create({
      analisis_id: analisisId,
      abono_extra_mensual: 5000,
      meses_reducidos: 2,
      intereses_ahorrados: 1000,
    });

    const resUsd = await request(app)
      .patch(`/api/analisis/${analisisId}`)
      .set('Cookie', [`sid=${auth.jwt}`])
      .set('X-CSRF-Token', auth.csrf)
      .send({
        nombre_producto: 'Smartphone Gama Alta CRUD',
        comercio_nombre: null,
        cedula_juridica: null,
        moneda: 'USD',
        precio_contado: 900,
        prima: 100,
        cuota: 90,
        periodicidad: 'mensual',
        plazo_meses: 10,
        tasa_anual_nominal: null,
        tiene_tasa_escalonada: false,
      });

    expect(resUsd.status).toBe(200);
    expect(resUsd.body.simulaciones_reiniciadas).toBe(true);
    expect(resUsd.body.comparaciones_reiniciadas).toBe(true);
    expect(resUsd.body.analisis.comparaciones).toHaveLength(0);
    expect(resUsd.body.analisis.simulaciones).toHaveLength(0);
    expect(resUsd.body.analisis.comercio_id).toBeNull();
    expect(resUsd.body.analisis.comercio_nombre_detectado).toBeNull();
    expect(resUsd.body.analisis.estado_validacion_tributaria).toBe('dato_por_validar');
  });

  test('Caso E: resiliencia ante fallo/429 de Groq al regenerar resumen_salud_ia y cero PII en bitacora_agentes_ia', async () => {
    const auth = crearCookieYCsrf(deudor1);

    const resCrear = await request(app)
      .post('/api/analisis/calcular')
      .set('Cookie', [`sid=${auth.jwt}`])
      .set('X-CSRF-Token', auth.csrf)
      .send({
        nombre_producto: 'Lavadora Resiliencia IA',
        moneda: 'CRC',
        precio_contado: 450000,
        prima: 50000,
        cuota: 25000,
        periodicidad: 'mensual',
        plazo_meses: 24,
        tiene_tasa_escalonada: false,
      });
    const analisisId = resCrear.body.analisis.id;

    // Permite que saludFinancieraAgent real corra mientras groqClient.ejecutarAgenteTexto rechaza con 429
    spySalud.mockRestore();
    const err429 = new Error('Rate limit excedido en Groq');
    err429.status = 429;
    const spyGroq = jest.spyOn(groqClient, 'ejecutarAgenteTexto').mockRejectedValue(err429);

    try {
      const resPatch = await request(app)
        .patch(`/api/analisis/${analisisId}`)
        .set('Cookie', [`sid=${auth.jwt}`])
        .set('X-CSRF-Token', auth.csrf)
        .send({
          nombre_producto: 'Lavadora Resiliencia IA',
          moneda: 'CRC',
          precio_contado: 450000,
          prima: 50000,
          cuota: 47913.47,
          periodicidad: 'mensual',
          plazo_meses: 10,
          tiene_tasa_escalonada: false,
        });

      expect(resPatch.status).toBe(200);
      expect(resPatch.body.analisis.resumen_salud_ia).toContain('El costo total real del financiamiento');

      const bitacora = await BitacoraAgenteIa.findOne({
        where: { usuario_id: deudor1.id, codigo_agente: 'AGENTE_6_SALUD_FINANCIERA' },
        order: [['created_at', 'DESC']],
      });
      expect(bitacora).not.toBeNull();
      expect(bitacora.estado).toBe('degradado');
      expect(bitacora.resumen_sin_pii).not.toContain(deudor1.email);
      expect(bitacora.resumen_sin_pii).not.toContain(deudor1.nombre);
    } finally {
      spyGroq.mockRestore();
      spySalud = jest.spyOn(saludFinancieraAgent, 'generarResumenSalud').mockResolvedValue({
        resumen: 'Resumen financiero actualizado de prueba sin PII.',
        degradado: false,
      });
    }
  });

  test('Caso F: DELETE sin dependencias y DELETE con CasoAsesoria + ConsentimientoLegal activo + bitacora_agentes_ia', async () => {
    const auth = crearCookieYCsrf(deudor1);

    // Subcaso F1: analisis sin dependencias
    const resSinDep = await request(app)
      .post('/api/analisis/calcular')
      .set('Cookie', [`sid=${auth.jwt}`])
      .set('X-CSRF-Token', auth.csrf)
      .send({
        nombre_producto: 'Microondas Sin Dependencias',
        moneda: 'CRC',
        precio_contado: 120000,
        prima: 20000,
        cuota: 12000,
        periodicidad: 'mensual',
        plazo_meses: 10,
        tiene_tasa_escalonada: false,
      });
    const idSinDep = resSinDep.body.analisis.id;

    const resDelSinDep = await request(app)
      .delete(`/api/analisis/${idSinDep}`)
      .set('Cookie', [`sid=${auth.jwt}`])
      .set('X-CSRF-Token', auth.csrf);
    expect(resDelSinDep.status).toBe(200);
    expect(resDelSinDep.body).toEqual({ eliminado: true, id: idSinDep });

    // Subcaso F2: analisis con simulaciones, comparaciones, CasoAsesoria + ConsentimientoLegal y trazabilidad IA
    const resCrear = await request(app)
      .post('/api/analisis/calcular')
      .set('Cookie', [`sid=${auth.jwt}`])
      .set('X-CSRF-Token', auth.csrf)
      .send({
        nombre_producto: 'Motocicleta Prueba Cascada',
        moneda: 'CRC',
        precio_contado: 900000,
        prima: 100000,
        cuota: 45000,
        periodicidad: 'mensual',
        plazo_meses: 24,
        tiene_tasa_escalonada: false,
      });

    expect(resCrear.status).toBe(201);
    const analisisId = resCrear.body.analisis.id;

    await SimulacionAmortizacion.create({
      analisis_id: analisisId,
      abono_extra_mensual: 20000,
      meses_reducidos: 4,
      intereses_ahorrados: 42000,
    });

    await ComparacionPrecio.create({
      analisis_id: analisisId,
      comercio_nombre: 'Agencia Prueba',
      precio_contado: 895000,
      moneda: 'CRC',
      url_fuente: 'https://agencia.solon.test/moto',
      origen: 'busqueda_web',
      dato_por_validar: false,
    });

    const bitacoraAntes = await BitacoraAgenteIa.create({
      usuario_id: deudor1.id,
      codigo_agente: 'AGENTE_6_SALUD_FINANCIERA',
      modelo_groq: 'llama-test',
      latencia_ms: 120,
      estado: 'exito',
      resumen_sin_pii: 'Trazabilidad previa al borrado de analisis',
    });

    const consentimiento = await ConsentimientoLegal.create({
      usuario_id: deudor1.id,
      tipo: 'acompanamiento_asesor',
      version_documento: 'v1.0-test',
      otorgado: true,
      otorgado_en: new Date(),
      revocado_en: null,
    });

    await CasoAsesoria.create({
      usuario_id: deudor1.id,
      analisis_id: analisisId,
      consentimiento_id: consentimiento.id,
      estado: 'abierto',
    });

    const resDelete = await request(app)
      .delete(`/api/analisis/${analisisId}`)
      .set('Cookie', [`sid=${auth.jwt}`])
      .set('X-CSRF-Token', auth.csrf);

    expect(resDelete.status).toBe(200);
    expect(resDelete.body).toEqual({ eliminado: true, id: analisisId });

    const resGet = await request(app)
      .get(`/api/analisis/${analisisId}`)
      .set('Cookie', [`sid=${auth.jwt}`]);
    expect(resGet.status).toBe(404);

    expect(await SimulacionAmortizacion.count({ where: { analisis_id: analisisId } })).toBe(0);
    expect(await ComparacionPrecio.count({ where: { analisis_id: analisisId } })).toBe(0);
    expect(await CasoAsesoria.count({ where: { analisis_id: analisisId } })).toBe(0);

    const consentimientoPost = await ConsentimientoLegal.findByPk(consentimiento.id);
    expect(consentimientoPost).not.toBeNull();
    expect(consentimientoPost.otorgado).toBe(false);
    expect(consentimientoPost.revocado_en).not.toBeNull();

    const bitacoraPost = await BitacoraAgenteIa.findByPk(bitacoraAntes.id);
    expect(bitacoraPost).not.toBeNull();
  });

  test('Casos D y G: rechazo atomico 400 sin corromper filas previas, 401 sin sesion, RBAC 403, CSRF 403, anti-IDOR 404 y params invalidos', async () => {
    const authDeudor1 = crearCookieYCsrf(deudor1);
    const authDeudor2 = crearCookieYCsrf(deudor2);

    const resCrear = await request(app)
      .post('/api/analisis/calcular')
      .set('Cookie', [`sid=${authDeudor1.jwt}`])
      .set('X-CSRF-Token', authDeudor1.csrf)
      .send({
        nombre_producto: 'Laptop Seguridad CRUD',
        moneda: 'CRC',
        precio_contado: 600000,
        prima: 50000,
        cuota: 30000,
        periodicidad: 'mensual',
        plazo_meses: 24,
        tiene_tasa_escalonada: false,
      });
    const analisisId = resCrear.body.analisis.id;

    const simPrevia = await SimulacionAmortizacion.create({
      analisis_id: analisisId,
      abono_extra_mensual: 15000,
      meses_reducidos: 5,
      intereses_ahorrados: 32000,
    });
    const compPrevia = await ComparacionPrecio.create({
      analisis_id: analisisId,
      comercio_nombre: 'Tienda Segura',
      precio_contado: 590000,
      moneda: 'CRC',
      url_fuente: 'https://tienda.solon.test/laptop',
      origen: 'busqueda_web',
      dato_por_validar: false,
    });

    // 401 sin sesion
    const res401Patch = await request(app)
      .patch(`/api/analisis/${analisisId}`)
      .send({ nombre_producto: 'Sin sesion' });
    expect(res401Patch.status).toBe(401);

    const res401Del = await request(app).delete(`/api/analisis/${analisisId}`);
    expect(res401Del.status).toBe(401);

    // 400 con :id invalido (abc, 0, -5)
    for (const idInvalido of ['abc', '0', '-5']) {
      const resIdPatch = await request(app)
        .patch(`/api/analisis/${idInvalido}`)
        .set('Cookie', [`sid=${authDeudor1.jwt}`])
        .set('X-CSRF-Token', authDeudor1.csrf)
        .send({
          nombre_producto: 'ID Invalido',
          moneda: 'CRC',
          precio_contado: 600000,
          prima: 50000,
          cuota: 30000,
          periodicidad: 'mensual',
          plazo_meses: 24,
        });
      expect(resIdPatch.status).toBe(400);

      const resIdDel = await request(app)
        .delete(`/api/analisis/${idInvalido}`)
        .set('Cookie', [`sid=${authDeudor1.jwt}`])
        .set('X-CSRF-Token', authDeudor1.csrf);
      expect(resIdDel.status).toBe(400);
    }

    // Anti-IDOR 404 desde otro deudor
    const resIdorPatch = await request(app)
      .patch(`/api/analisis/${analisisId}`)
      .set('Cookie', [`sid=${authDeudor2.jwt}`])
      .set('X-CSRF-Token', authDeudor2.csrf)
      .send({
        nombre_producto: 'Intento ajeno',
        moneda: 'CRC',
        precio_contado: 600000,
        prima: 50000,
        cuota: 30000,
        periodicidad: 'mensual',
        plazo_meses: 24,
      });
    expect(resIdorPatch.status).toBe(404);

    const resIdorDelete = await request(app)
      .delete(`/api/analisis/${analisisId}`)
      .set('Cookie', [`sid=${authDeudor2.jwt}`])
      .set('X-CSRF-Token', authDeudor2.csrf);
    expect(resIdorDelete.status).toBe(404);

    // RBAC 403 para otros roles
    for (const usuarioRol of [asesor, administrador, auditor]) {
      const authRol = crearCookieYCsrf(usuarioRol);
      const resRolPatch = await request(app)
        .patch(`/api/analisis/${analisisId}`)
        .set('Cookie', [`sid=${authRol.jwt}`])
        .set('X-CSRF-Token', authRol.csrf)
        .send({
          nombre_producto: 'Rol no autorizado',
          moneda: 'CRC',
          precio_contado: 600000,
          prima: 50000,
          cuota: 30000,
          periodicidad: 'mensual',
          plazo_meses: 24,
        });
      expect(resRolPatch.status).toBe(403);

      const resRolDel = await request(app)
        .delete(`/api/analisis/${analisisId}`)
        .set('Cookie', [`sid=${authRol.jwt}`])
        .set('X-CSRF-Token', authRol.csrf);
      expect(resRolDel.status).toBe(403);
    }

    // CSRF 403 sin token
    const resSinCsrfPatch = await request(app)
      .patch(`/api/analisis/${analisisId}`)
      .set('Cookie', [`sid=${authDeudor1.jwt}`])
      .send({
        nombre_producto: 'Sin CSRF',
        moneda: 'CRC',
        precio_contado: 600000,
        prima: 50000,
        cuota: 30000,
        periodicidad: 'mensual',
        plazo_meses: 24,
      });
    expect(resSinCsrfPatch.status).toBe(403);

    const resSinCsrfDel = await request(app)
      .delete(`/api/analisis/${analisisId}`)
      .set('Cookie', [`sid=${authDeudor1.jwt}`]);
    expect(resSinCsrfDel.status).toBe(403);

    // Caso D: rechazo atomico 400 sin corromper BD
    const resPrimaInvalida = await request(app)
      .patch(`/api/analisis/${analisisId}`)
      .set('Cookie', [`sid=${authDeudor1.jwt}`])
      .set('X-CSRF-Token', authDeudor1.csrf)
      .send({
        nombre_producto: 'Prima invalida',
        moneda: 'CRC',
        precio_contado: 600000,
        prima: 600000,
        cuota: 30000,
        periodicidad: 'mensual',
        plazo_meses: 24,
      });
    expect(resPrimaInvalida.status).toBe(400);

    const resCuotaIncoherente = await request(app)
      .patch(`/api/analisis/${analisisId}`)
      .set('Cookie', [`sid=${authDeudor1.jwt}`])
      .set('X-CSRF-Token', authDeudor1.csrf)
      .send({
        nombre_producto: 'Cuota incoherente',
        moneda: 'CRC',
        precio_contado: 600000,
        prima: 50000,
        cuota: 19500,
        periodicidad: 'mensual',
        plazo_meses: 10,
      });
    expect(resCuotaIncoherente.status).toBe(400);

    const resCampoExtra = await request(app)
      .patch(`/api/analisis/${analisisId}`)
      .set('Cookie', [`sid=${authDeudor1.jwt}`])
      .set('X-CSRF-Token', authDeudor1.csrf)
      .send({
        nombre_producto: 'Campo extra',
        moneda: 'CRC',
        precio_contado: 600000,
        prima: 50000,
        cuota: 30000,
        periodicidad: 'mensual',
        plazo_meses: 24,
        campo_no_permitido: 'inyeccion',
      });
    expect(resCampoExtra.status).toBe(400);

    const analisisIntacto = await AnalisisCredito.findByPk(analisisId);
    expect(analisisIntacto.nombre_producto).toBe('Laptop Seguridad CRUD');
    expect(Number(analisisIntacto.plazo_meses)).toBe(24);
    expect(await SimulacionAmortizacion.findByPk(simPrevia.id)).not.toBeNull();
    expect(await ComparacionPrecio.findByPk(compPrevia.id)).not.toBeNull();
  });
});
