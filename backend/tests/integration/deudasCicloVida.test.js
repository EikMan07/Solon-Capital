'use strict';

const request = require('supertest');
const app = require('../../src/app');
const { sequelize, Usuario, DeudaActual, TipoCambio } = require('../../src/models');
const { firmarTokenSesion } = require('../../src/middlewares/authMiddleware');
const { generarTokenCsrf } = require('../../src/middlewares/csrf');

const HAS_LIVE_DB = process.env.SOLON_TEST_DB_CONFIGURED === 'true';
const describeDb = HAS_LIVE_DB ? describe : describe.skip;

if (!HAS_LIVE_DB) {
  console.warn('[deudasCicloVida.test.js] DATABASE_URL_TEST no definido; omitiendo pruebas de ciclo de vida de deudas.');
}

describeDb('Integracion ciclo de vida de deudas, pagos mensuales, archivado automatico y exclusion DTI', () => {
  const sufijo = Date.now();
  let deudorA;
  let deudorB;
  let jwtA;
  let csrfA;
  let jwtB;
  let csrfB;

  beforeAll(async () => {
    [deudorA, deudorB] = await Promise.all([
      Usuario.create({
        rol: 'deudor',
        nombre: 'Deudor Ciclo Vida A',
        email: `ciclo_a_${sufijo}@solon.test`,
        password_hash: 'ClaveSegura2026!',
        moneda_preferida: 'CRC',
        ingreso_neto_mensual: 1000000,
        gastos_fijos_mensuales: 200000,
      }),
      Usuario.create({
        rol: 'deudor',
        nombre: 'Deudor Ciclo Vida B',
        email: `ciclo_b_${sufijo}@solon.test`,
        password_hash: 'ClaveSegura2026!',
        moneda_preferida: 'CRC',
        ingreso_neto_mensual: 900000,
        gastos_fijos_mensuales: 200000,
      }),
    ]);

    const tc = await TipoCambio.findOne({ order: [['fecha', 'DESC']] });
    if (!tc) {
      await TipoCambio.create({ fecha: '2026-12-02', compra_usd: 503.1, venta_usd: 510.85, fuente: 'BCCR' });
    }

    jwtA = firmarTokenSesion(deudorA);
    csrfA = generarTokenCsrf(deudorA.id);
    jwtB = firmarTokenSesion(deudorB);
    csrfB = generarTokenCsrf(deudorB.id);
  });

  afterAll(async () => {
    await Usuario.destroy({ where: { id: [deudorA.id, deudorB.id] } });
    await sequelize.close();
  });

  test('Alta derivada, pagos progresivos, archivado automatico a 0, 400 si ya archivada, 404 anti-IDOR y exclusion del DTI', async () => {
    // 1. Alta con cuota_mensual y meses_restantes sin saldo -> deriva saldo_pendiente y plazo_total_meses
    const resAlta = await request(app)
      .post('/api/deudas')
      .set('Cookie', [`sid=${jwtA}`])
      .set('X-CSRF-Token', csrfA)
      .send({
        descripcion: 'Prestamo equipo oficina',
        cuota_mensual: 120000,
        moneda: 'CRC',
        meses_restantes: 3,
      });

    expect(resAlta.status).toBe(201);
    const deuda = resAlta.body.deuda;
    expect(deuda.saldo_pendiente).toBe(360000);
    expect(deuda.plazo_total_meses).toBe(3);
    expect(deuda.meses_restantes).toBe(3);
    expect(deuda.pagos_registrados).toBe(0);
    expect(deuda.archivada).toBe(false);
    expect(deuda.activa).toBe(true);
    expect(deuda.progreso_porcentaje).toBe(0);
    expect(typeof deuda.fecha_estimada_liquidacion).toBe('string');

    // 2. Pago 1 sin body -> aplica cuota mensual
    const resPago1 = await request(app)
      .post(`/api/deudas/${deuda.id}/registrar-pago`)
      .set('Cookie', [`sid=${jwtA}`])
      .set('X-CSRF-Token', csrfA)
      .send({});

    expect(resPago1.status).toBe(200);
    expect(resPago1.body.monto_aplicado).toBe(120000);
    expect(resPago1.body.archivada_automaticamente).toBe(false);
    expect(resPago1.body.deuda.saldo_pendiente).toBe(240000);
    expect(resPago1.body.deuda.meses_restantes).toBe(2);
    expect(resPago1.body.deuda.pagos_registrados).toBe(1);
    expect(resPago1.body.deuda.archivada).toBe(false);
    expect(resPago1.body.deuda.activa).toBe(true);
    expect(resPago1.body.deuda.progreso_porcentaje).toBe(33.3);

    // 3. Anti-IDOR: otro usuario intenta registrar pago en deuda ajena -> 404
    const resIdor = await request(app)
      .post(`/api/deudas/${deuda.id}/registrar-pago`)
      .set('Cookie', [`sid=${jwtB}`])
      .set('X-CSRF-Token', csrfB)
      .send({});
    expect(resIdor.status).toBe(404);

    // 4. Pago 2 por saldo completo restante -> archiva automaticamente
    const resPago2 = await request(app)
      .post(`/api/deudas/${deuda.id}/registrar-pago`)
      .set('Cookie', [`sid=${jwtA}`])
      .set('X-CSRF-Token', csrfA)
      .send({ monto_pago: 240000 });

    expect(resPago2.status).toBe(200);
    expect(resPago2.body.archivada_automaticamente).toBe(true);
    expect(resPago2.body.deuda.saldo_pendiente).toBe(0);
    expect(resPago2.body.deuda.meses_restantes).toBe(0);
    expect(resPago2.body.deuda.pagos_registrados).toBe(2);
    expect(resPago2.body.deuda.archivada).toBe(true);
    expect(resPago2.body.deuda.activa).toBe(false);
    expect(resPago2.body.deuda.archivada_en).not.toBeNull();
    expect(resPago2.body.deuda.progreso_porcentaje).toBe(100);
    expect(resPago2.body.deuda.fecha_estimada_liquidacion).toBeNull();

    // 5. Pago 3 sobre deuda ya archivada -> 400
    const resPago3 = await request(app)
      .post(`/api/deudas/${deuda.id}/registrar-pago`)
      .set('Cookie', [`sid=${jwtA}`])
      .set('X-CSRF-Token', csrfA)
      .send({});
    expect(resPago3.status).toBe(400);

    // 6. Calculo DTI excluye la deuda archivada (150,000 / 1,000,000 = 15.00%, NO 27.00%)
    const resAnalisis = await request(app)
      .post('/api/analisis/calcular')
      .set('Cookie', [`sid=${jwtA}`])
      .set('X-CSRF-Token', csrfA)
      .send({
        nombre_producto: 'Monitor profesional 27',
        moneda: 'CRC',
        precio_contado: 1500000,
        prima: 0,
        cuota: 150000,
        periodicidad: 'mensual',
        plazo_meses: 12,
        tiene_tasa_escalonada: false,
      });

    expect(resAnalisis.status).toBe(201);
    expect(Number(resAnalisis.body.analisis.dti_porcentaje)).toBe(15);
    expect(resAnalisis.body.analisis.tramo_dti).toBe('saludable');
  });

  test('Retrocompatibilidad sin saldo/meses, archivado manual por PATCH y alta con saldo 0', async () => {
    const resLegacy = await request(app)
      .post('/api/deudas')
      .set('Cookie', [`sid=${jwtB}`])
      .set('X-CSRF-Token', csrfB)
      .send({
        descripcion: 'Deuda tradicional retrocompatible',
        cuota_mensual: 85,
        moneda: 'USD',
      });

    expect(resLegacy.status).toBe(201);
    expect(resLegacy.body.deuda.moneda).toBe('USD');
    expect(resLegacy.body.deuda.saldo_inicial).toBeNull();
    expect(resLegacy.body.deuda.saldo_pendiente).toBeNull();
    expect(resLegacy.body.deuda.meses_restantes).toBeNull();
    expect(resLegacy.body.deuda.progreso_porcentaje).toBeNull();

    const resArchivar = await request(app)
      .patch(`/api/deudas/${resLegacy.body.deuda.id}`)
      .set('Cookie', [`sid=${jwtB}`])
      .set('X-CSRF-Token', csrfB)
      .send({ archivada: true });

    expect(resArchivar.status).toBe(200);
    expect(resArchivar.body.deuda.archivada).toBe(true);
    expect(resArchivar.body.deuda.activa).toBe(false);

    // No permite activar directamente una deuda archivada sin desarchivarla
    const resActivarMal = await request(app)
      .put(`/api/deudas/${resLegacy.body.deuda.id}`)
      .set('Cookie', [`sid=${jwtB}`])
      .set('X-CSRF-Token', csrfB)
      .send({ activa: true });
    expect(resActivarMal.status).toBe(400);

    // Alta con saldo_pendiente 0 se archiva automaticamente respetando 0 anti-falsy
    const resCero = await request(app)
      .post('/api/deudas')
      .set('Cookie', [`sid=${jwtB}`])
      .set('X-CSRF-Token', csrfB)
      .send({
        descripcion: 'Deuda saldada al registrar',
        cuota_mensual: 50000,
        moneda: 'CRC',
        saldo_pendiente: 0,
      });

    expect(resCero.status).toBe(201);
    expect(resCero.body.deuda.saldo_inicial).toBe(0);
    expect(resCero.body.deuda.saldo_pendiente).toBe(0);
    expect(resCero.body.deuda.archivada).toBe(true);
    expect(resCero.body.deuda.activa).toBe(false);
    expect(resCero.body.deuda.progreso_porcentaje).toBe(100);

    const guardada = await DeudaActual.findByPk(resCero.body.deuda.id);
    expect(guardada.archivada).toBe(true);
    expect(guardada.activa).toBe(false);
  });

  test('Casos borde: abono parcial, sobrepago, deuda sin saldo/plazo, deuda pausada, tope 600 meses, desarchivado invalido, RBAC/CSRF y borrado Ley 8968', async () => {
    const emailTemp = `ciclo_edge_${sufijo}@solon.test`;
    const claveTemp = 'ClaveEdge2026!';

    const [deudorEdge, asesorEdge] = await Promise.all([
      Usuario.create({
        rol: 'deudor',
        nombre: 'Deudor Edge Case',
        email: emailTemp,
        password_hash: claveTemp,
        moneda_preferida: 'CRC',
        ingreso_neto_mensual: 950000,
        gastos_fijos_mensuales: 300000,
      }),
      Usuario.create({
        rol: 'asesor_financiero',
        nombre: 'Asesor No Autorizado Deudas',
        email: `asesor_edge_${sufijo}@solon.test`,
        password_hash: claveTemp,
        moneda_preferida: 'CRC',
      }),
    ]);

    const jwtEdge = firmarTokenSesion(deudorEdge);
    const csrfEdge = generarTokenCsrf(deudorEdge.id);
    const jwtAsesor = firmarTokenSesion(asesorEdge);
    const csrfAsesor = generarTokenCsrf(asesorEdge.id);

    try {
      // 1. Pago parcial + sobrepago con autoarchivado
      const resA = await request(app)
        .post('/api/deudas')
        .set('Cookie', [`sid=${jwtEdge}`])
        .set('X-CSRF-Token', csrfEdge)
        .send({
          descripcion: 'Linea de credito edge',
          cuota_mensual: 120000,
          moneda: 'CRC',
          meses_restantes: 3,
        });
      expect(resA.status).toBe(201);
      const idA = resA.body.deuda.id;

      // RBAC 403 desde rol asesor_financiero y CSRF 403 sin header
      const resRbac = await request(app)
        .post(`/api/deudas/${idA}/registrar-pago`)
        .set('Cookie', [`sid=${jwtAsesor}`])
        .set('X-CSRF-Token', csrfAsesor)
        .send({});
      expect(resRbac.status).toBe(403);

      const resSinCsrf = await request(app)
        .post(`/api/deudas/${idA}/registrar-pago`)
        .set('Cookie', [`sid=${jwtEdge}`])
        .send({});
      expect(resSinCsrf.status).toBe(403);

      // Pago parcial < cuota (60,000 sobre 360,000 con cuota 120,000) -> saldo 300,000 y meses_restantes sigue 3
      const resParcial = await request(app)
        .post(`/api/deudas/${idA}/registrar-pago`)
        .set('Cookie', [`sid=${jwtEdge}`])
        .set('X-CSRF-Token', csrfEdge)
        .send({ monto_pago: 60000 });
      expect(resParcial.status).toBe(200);
      expect(resParcial.body.deuda.saldo_pendiente).toBe(300000);
      expect(resParcial.body.deuda.meses_restantes).toBe(3);
      expect(resParcial.body.deuda.pagos_registrados).toBe(1);
      expect(resParcial.body.deuda.archivada).toBe(false);

      // Sobrepago > saldo (350,000 sobre 300,000) -> acota a 0 y archiva
      const resSobrepago = await request(app)
        .post(`/api/deudas/${idA}/registrar-pago`)
        .set('Cookie', [`sid=${jwtEdge}`])
        .set('X-CSRF-Token', csrfEdge)
        .send({ monto_pago: 350000 });
      expect(resSobrepago.status).toBe(200);
      expect(resSobrepago.body.deuda.saldo_pendiente).toBe(0);
      expect(resSobrepago.body.deuda.meses_restantes).toBe(0);
      expect(resSobrepago.body.deuda.archivada).toBe(true);
      expect(resSobrepago.body.deuda.activa).toBe(false);
      expect(resSobrepago.body.archivada_automaticamente).toBe(true);

      // PATCH desarchivado con saldo 0 -> 400
      const resDesarchivarCero = await request(app)
        .patch(`/api/deudas/${idA}`)
        .set('Cookie', [`sid=${jwtEdge}`])
        .set('X-CSRF-Token', csrfEdge)
        .send({ archivada: false });
      expect(resDesarchivarCero.status).toBe(400);

      // 2. Deuda sin saldo/plazo incrementa pagos_registrados y sigue vigente
      const resSinSaldo = await request(app)
        .post('/api/deudas')
        .set('Cookie', [`sid=${jwtEdge}`])
        .set('X-CSRF-Token', csrfEdge)
        .send({
          descripcion: 'Cuota sin saldo inicial',
          cuota_mensual: 45000,
          moneda: 'CRC',
        });
      expect(resSinSaldo.status).toBe(201);

      const resPagoSinSaldo = await request(app)
        .post(`/api/deudas/${resSinSaldo.body.deuda.id}/registrar-pago`)
        .set('Cookie', [`sid=${jwtEdge}`])
        .set('X-CSRF-Token', csrfEdge)
        .send({});
      expect(resPagoSinSaldo.status).toBe(200);
      expect(resPagoSinSaldo.body.deuda.pagos_registrados).toBe(1);
      expect(resPagoSinSaldo.body.deuda.archivada).toBe(false);
      expect(resPagoSinSaldo.body.deuda.activa).toBe(true);

      // 3. Pago sobre deuda pausada mantiene activa=false mientras no llegue a 0
      const resPausada = await request(app)
        .post('/api/deudas')
        .set('Cookie', [`sid=${jwtEdge}`])
        .set('X-CSRF-Token', csrfEdge)
        .send({
          descripcion: 'Deuda pausada temporal',
          cuota_mensual: 50000,
          moneda: 'CRC',
          saldo_pendiente: 150000,
          activa: false,
        });
      expect(resPausada.status).toBe(201);

      const resPagoPausada = await request(app)
        .post(`/api/deudas/${resPausada.body.deuda.id}/registrar-pago`)
        .set('Cookie', [`sid=${jwtEdge}`])
        .set('X-CSRF-Token', csrfEdge)
        .send({});
      expect(resPagoPausada.status).toBe(200);
      expect(resPagoPausada.body.deuda.saldo_pendiente).toBe(100000);
      expect(resPagoPausada.body.deuda.meses_restantes).toBe(2);
      expect(resPagoPausada.body.deuda.activa).toBe(false);
      expect(resPagoPausada.body.deuda.archivada).toBe(false);

      // 4. Alta con saldo / cuota > 600 meses acota a 600 sin error 500
      const resTope600 = await request(app)
        .post('/api/deudas')
        .set('Cookie', [`sid=${jwtEdge}`])
        .set('X-CSRF-Token', csrfEdge)
        .send({
          descripcion: 'Credito largo plazo acotado',
          cuota_mensual: 100,
          moneda: 'CRC',
          saldo_pendiente: 100000,
        });
      expect(resTope600.status).toBe(201);
      expect(resTope600.body.deuda.meses_restantes).toBe(600);
      expect(resTope600.body.deuda.plazo_total_meses).toBe(600);

      // 5. PATCH poniendo saldo_pendiente=0 auto-archiva y lleva meses_restantes a 0
      const resPatchCero = await request(app)
        .patch(`/api/deudas/${resTope600.body.deuda.id}`)
        .set('Cookie', [`sid=${jwtEdge}`])
        .set('X-CSRF-Token', csrfEdge)
        .send({ saldo_pendiente: 0 });
      expect(resPatchCero.status).toBe(200);
      expect(resPatchCero.body.deuda.archivada).toBe(true);
      expect(resPatchCero.body.deuda.activa).toBe(false);
      expect(resPatchCero.body.deuda.meses_restantes).toBe(0);

      // 6. Borrado en cascada Ley N. 8968 elimina tanto deudas activas como archivadas
      const resBaja = await request(app)
        .delete('/api/cuenta')
        .set('Cookie', [`sid=${jwtEdge}`])
        .set('X-CSRF-Token', csrfEdge)
        .send({ password: claveTemp });
      expect(resBaja.status).toBe(200);

      const deudasRestantes = await DeudaActual.count({ where: { usuario_id: deudorEdge.id } });
      const usuarioRestante = await Usuario.findByPk(deudorEdge.id);
      expect(deudasRestantes).toBe(0);
      expect(usuarioRestante).toBeNull();
    } finally {
      await Usuario.destroy({ where: { id: [deudorEdge.id, asesorEdge.id] } });
    }
  });

  test('Avance real por saldo_inicial: pago parcial de 60,000 sobre 240,000 (2 meses) avanza a 25% y liquidacion llega a 100%', async () => {
    const resAlta = await request(app)
      .post('/api/deudas')
      .set('Cookie', [`sid=${jwtA}`])
      .set('X-CSRF-Token', csrfA)
      .send({
        descripcion: 'Credito corto prueba saldo inicial',
        cuota_mensual: 120000,
        moneda: 'CRC',
        meses_restantes: 2,
      });

    expect(resAlta.status).toBe(201);
    expect(resAlta.body.deuda.saldo_inicial).toBe(240000);
    expect(resAlta.body.deuda.saldo_pendiente).toBe(240000);
    expect(resAlta.body.deuda.progreso_porcentaje).toBe(0);

    const resParcial = await request(app)
      .post(`/api/deudas/${resAlta.body.deuda.id}/registrar-pago`)
      .set('Cookie', [`sid=${jwtA}`])
      .set('X-CSRF-Token', csrfA)
      .send({ monto_pago: 60000 });

    expect(resParcial.status).toBe(200);
    expect(resParcial.body.deuda.saldo_inicial).toBe(240000);
    expect(resParcial.body.deuda.saldo_pendiente).toBe(180000);
    expect(resParcial.body.deuda.meses_restantes).toBe(2);
    expect(resParcial.body.deuda.pagos_registrados).toBe(1);
    expect(resParcial.body.deuda.progreso_porcentaje).toBeGreaterThan(0);
    expect(resParcial.body.deuda.progreso_porcentaje).toBe(25);

    const resParcial2 = await request(app)
      .post(`/api/deudas/${resAlta.body.deuda.id}/registrar-pago`)
      .set('Cookie', [`sid=${jwtA}`])
      .set('X-CSRF-Token', csrfA)
      .send({ monto_pago: 60000 });

    expect(resParcial2.status).toBe(200);
    expect(resParcial2.body.deuda.saldo_inicial).toBe(240000);
    expect(resParcial2.body.deuda.saldo_pendiente).toBe(120000);
    expect(resParcial2.body.deuda.pagos_registrados).toBe(2);
    expect(resParcial2.body.deuda.progreso_porcentaje).toBe(50);

    const resLiquidacion = await request(app)
      .post(`/api/deudas/${resAlta.body.deuda.id}/registrar-pago`)
      .set('Cookie', [`sid=${jwtA}`])
      .set('X-CSRF-Token', csrfA)
      .send({ monto_pago: 120000 });

    expect(resLiquidacion.status).toBe(200);
    expect(resLiquidacion.body.deuda.saldo_pendiente).toBe(0);
    expect(resLiquidacion.body.deuda.meses_restantes).toBe(0);
    expect(resLiquidacion.body.deuda.progreso_porcentaje).toBe(100);
    expect(resLiquidacion.body.deuda.archivada).toBe(true);
    expect(resLiquidacion.body.deuda.activa).toBe(false);
  });

  test('Casos borde de saldo_inicial: respaldo por meses, inicializacion al primer pago en fila heredada y ajuste por PATCH al alza', async () => {
    const deudaSoloMeses = await DeudaActual.create({
      usuario_id: deudorA.id,
      descripcion: 'Deuda heredada solo con meses',
      cuota_mensual: 40000,
      moneda: 'CRC',
      activa: true,
      plazo_total_meses: 4,
      meses_restantes: 2,
      saldo_inicial: null,
      saldo_pendiente: null,
      pagos_registrados: 2,
      archivada: false,
    });

    const deudaHeredadaConSaldo = await DeudaActual.create({
      usuario_id: deudorA.id,
      descripcion: 'Deuda heredada sin saldo_inicial',
      cuota_mensual: 50000,
      moneda: 'CRC',
      activa: true,
      plazo_total_meses: 4,
      meses_restantes: 4,
      saldo_inicial: null,
      saldo_pendiente: 200000,
      pagos_registrados: 0,
      archivada: false,
    });

    const resListado = await request(app)
      .get('/api/deudas')
      .set('Cookie', [`sid=${jwtA}`]);
    expect(resListado.status).toBe(200);
    const encontradaSoloMeses = resListado.body.deudas.find((d) => d.id === deudaSoloMeses.id);
    expect(encontradaSoloMeses).toBeDefined();
    expect(encontradaSoloMeses.saldo_inicial).toBeNull();
    expect(encontradaSoloMeses.progreso_porcentaje).toBe(50);

    const resPagoHeredada = await request(app)
      .post(`/api/deudas/${deudaHeredadaConSaldo.id}/registrar-pago`)
      .set('Cookie', [`sid=${jwtA}`])
      .set('X-CSRF-Token', csrfA)
      .send({ monto_pago: 50000 });
    expect(resPagoHeredada.status).toBe(200);
    expect(resPagoHeredada.body.deuda.saldo_inicial).toBe(200000);
    expect(resPagoHeredada.body.deuda.saldo_pendiente).toBe(150000);
    expect(resPagoHeredada.body.deuda.progreso_porcentaje).toBe(25);

    const resPatchAlza = await request(app)
      .patch(`/api/deudas/${deudaHeredadaConSaldo.id}`)
      .set('Cookie', [`sid=${jwtA}`])
      .set('X-CSRF-Token', csrfA)
      .send({ saldo_pendiente: 300000 });
    expect(resPatchAlza.status).toBe(200);
    expect(resPatchAlza.body.deuda.saldo_inicial).toBe(300000);
    expect(resPatchAlza.body.deuda.saldo_pendiente).toBe(300000);
    expect(resPatchAlza.body.deuda.progreso_porcentaje).toBe(0);

    const resPatchPrimeraVez = await request(app)
      .patch(`/api/deudas/${deudaSoloMeses.id}`)
      .set('Cookie', [`sid=${jwtA}`])
      .set('X-CSRF-Token', csrfA)
      .send({ saldo_pendiente: 180000 });
    expect(resPatchPrimeraVez.status).toBe(200);
    expect(resPatchPrimeraVez.body.deuda.saldo_inicial).toBe(180000);
    expect(resPatchPrimeraVez.body.deuda.saldo_pendiente).toBe(180000);
    expect(resPatchPrimeraVez.body.deuda.progreso_porcentaje).toBe(0);
  });
});
