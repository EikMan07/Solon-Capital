'use strict';

const motor = require('../../src/services/motorFinancieroService');
const { ValidationError } = require('../../src/utils/errors');

describe('motorFinancieroService - Worked Examples SDD y cobertura determinista', () => {
  test('WE-01: TIR implicita sin tasa en etiqueta (CRC)', () => {
    const precioContado = 500000;
    const prima = 50000;
    const principal = precioContado - prima;
    const cuota = 26500;
    const plazoMeses = 24;
    const periodicidad = 'mensual';

    const numeroCuotas = motor.calcularNumeroCuotas(plazoMeses, periodicidad);
    const periodosAnio = motor.obtenerPeriodosPorAnio(periodicidad);
    const { costoTotalReal, interesesTotales } = motor.calcularCostoTotal(
      precioContado,
      prima,
      cuota,
      numeroCuotas
    );
    const { tasaPeriodica, tasaAnualNominal, tasaEfectivaAnual } = motor.despejarTirImplicita(
      principal,
      cuota,
      numeroCuotas,
      periodosAnio
    );

    expect(numeroCuotas).toBe(24);
    expect(costoTotalReal).toBe(686000.0);
    expect(interesesTotales).toBe(186000.0);
    expect(Math.abs(tasaAnualNominal - 35.7)).toBeLessThanOrEqual(0.05);
    expect(Math.abs(tasaEfectivaAnual - 42.16)).toBeLessThanOrEqual(0.05);

    const vp = (cuota * (1 - Math.pow(1 + tasaPeriodica, -numeroCuotas))) / tasaPeriodica;
    expect(Math.abs(vp - principal)).toBeLessThan(1);
  });

  test('WE-02: Tasa escalonada + abono extra integro a capital', () => {
    const proyeccion = motor.proyectarTasaEscalonada(1000000, 36, 12.0, 38.0, 7);
    expect(proyeccion.cuotaPromocional).toBe(33214.31);
    expect(proyeccion.saldoEnTransicion).toBe(857185.22);
    expect(proyeccion.cuotaEscalonada).toBe(44680.37);
    expect(Math.abs(proyeccion.interesesSinAbono - 539697.0)).toBeLessThanOrEqual(1.0);

    const simulacion = motor.simularAbonoExtra(1000000, 36, 12.0, 38.0, 7, 25000);
    expect(simulacion.mesCancelacion).toBe(19);
    expect(simulacion.mesesReducidos).toBe(17);
    expect(Math.abs(simulacion.interesesConAbono - 210400.4)).toBeLessThanOrEqual(1.0);
    expect(Math.abs(simulacion.interesesAhorrados - 329296.6)).toBeLessThanOrEqual(1.0);
  });

  test('WE-03: Fronteras DTI continuas, HALF_UP, excedente negativo e ingreso = 0', () => {
    const tipoCambio = { compra_usd: 503.0, venta_usd: 511.0 };

    // (A) 25.00% saludable pero excedente libre residual negativo -> deficit_flujo = true
    const casoA = motor.calcularCapacidadPago({
      ingresoNeto: 800000,
      gastosFijos: 650000,
      monedaPerfil: 'CRC',
      deudasActuales: [{ cuota_mensual: 100000, moneda: 'CRC', activa: true }],
      nuevaCuotaMensual: 100000,
      monedaNuevaCuota: 'CRC',
      tipoCambio,
    });
    expect(casoA.dtiPorcentaje).toBe(25.0);
    expect(casoA.tramoDti).toBe('saludable');
    expect(casoA.excedenteLibreResidual).toBe(-50000.0);
    expect(casoA.deficitFlujo).toBe(true);

    // (B) 25.004% redondea HALF_UP a 25.00% (saludable)
    const redondeoBorder = motor.calcularCapacidadPago({
      ingresoNeto: 1000000,
      gastosFijos: 400000,
      monedaPerfil: 'CRC',
      deudasActuales: [],
      nuevaCuotaMensual: 250040,
      monedaNuevaCuota: 'CRC',
      tipoCambio,
    });
    expect(redondeoBorder.dtiPorcentaje).toBe(25.0);
    expect(redondeoBorder.tramoDti).toBe('saludable');
    expect(redondeoBorder.deficitFlujo).toBe(false);

    // Tramo precaucion (25.01% y 35.00%)
    expect(motor.clasificarTramoDti(25.01)).toBe('precaucion');
    expect(motor.clasificarTramoDti(35.0)).toBe('precaucion');

    // Tramo riesgo_alto (35.01% y 50.00%)
    expect(motor.clasificarTramoDti(35.01)).toBe('riesgo_alto');
    expect(motor.clasificarTramoDti(50.0)).toBe('riesgo_alto');

    // Tramo sobreendeudamiento_critico (> 50.00%)
    expect(motor.clasificarTramoDti(50.01)).toBe('sobreendeudamiento_critico');

    // (C) ingresoNeto = 0 -> ValidationError
    expect(() =>
      motor.calcularCapacidadPago({
        ingresoNeto: 0,
        gastosFijos: 0,
        monedaPerfil: 'CRC',
        deudasActuales: [],
        nuevaCuotaMensual: 10000,
        monedaNuevaCuota: 'CRC',
        tipoCambio,
      })
    ).toThrow(ValidationError);
  });

  test('WE-04: Credito 0% sin NaN, periodicidad semanal/quincenal y conversion CRC/USD', () => {
    // Credito 0% interes real
    const tirCero = motor.despejarTirImplicita(240000, 20000, 12, 12);
    expect(tirCero.tasaPeriodica).toBe(0);
    expect(tirCero.tasaAnualNominal).toBe(0);
    expect(tirCero.tasaEfectivaAnual).toBe(0);
    expect(Number.isNaN(tirCero.tasaAnualNominal)).toBe(false);

    // Periodicidades
    expect(motor.calcularNumeroCuotas(12, 'semanal')).toBe(52);
    expect(motor.calcularNumeroCuotas(12, 'quincenal')).toBe(24);
    expect(motor.normalizarCuotaMensual(10000, 'mensual')).toBe(10000);
    expect(motor.normalizarCuotaMensual(10000, 'quincenal')).toBe(20000);
    expect(motor.normalizarCuotaMensual(12000, 'semanal')).toBe(52000);

    // Conversion conservadora BCCR
    const tipoCambio = { compra_usd: 500.0, venta_usd: 510.0 };
    expect(motor.convertirMoneda(100, 'USD', 'CRC', tipoCambio)).toBe(51000);
    expect(motor.convertirMoneda(50000, 'CRC', 'USD', tipoCambio)).toBe(100);

    // Deuda USD sobre ingreso CRC usa venta_usd; deuda CRC sobre ingreso USD usa compra_usd
    const capUsdEnCrc = motor.calcularCapacidadPago({
      ingresoNeto: 1020000,
      gastosFijos: 500000,
      monedaPerfil: 'CRC',
      deudasActuales: [{ cuota_mensual: 100, moneda: 'USD', activa: true }, { cuota_mensual: 999999, moneda: 'CRC', activa: false }],
      nuevaCuotaMensual: 200,
      monedaNuevaCuota: 'USD',
      tipoCambio,
    });
    expect(capUsdEnCrc.deudasMensualesEquivalente).toBe(51000);
    expect(capUsdEnCrc.nuevaCuotaEquivalente).toBe(102000);
    expect(capUsdEnCrc.dtiPorcentaje).toBe(15.0);

    const capCrcEnUsd = motor.calcularCapacidadPago({
      ingresoNeto: 2000,
      gastosFijos: 800,
      monedaPerfil: 'USD',
      deudasActuales: [{ cuota_mensual: 250000, moneda: 'CRC', activa: true }],
      nuevaCuotaMensual: 250000,
      monedaNuevaCuota: 'CRC',
      tipoCambio,
    });
    expect(capCrcEnUsd.dtiPorcentaje).toBe(50.0);
    expect(capCrcEnUsd.tramoDti).toBe('riesgo_alto');
  });

  test('Candado anti-falsy 0 y validaciones defensivas de entradas', () => {
    const costoPrimaCero = motor.calcularCostoTotal(500000, 0, 25000, 24);
    expect(costoPrimaCero.costoTotalReal).toBe(600000.0);
    expect(costoPrimaCero.interesesTotales).toBe(100000.0);

    // Simular abono extra en credito de tasa fija 0% y tasa fija positiva
    const simFija = motor.simularAbonoExtra(240000, 12, 0, null, null, 20000);
    expect(simFija.mesCancelacion).toBe(6);
    expect(simFija.mesesReducidos).toBe(6);
    expect(simFija.interesesAhorrados).toBe(0);

    // Redondeo negativo / -0
    expect(motor.redondearHalfUp(-0, 2)).toBe(0);
    expect(motor.redondearHalfUp(-12.345, 2)).toBe(-12.35);

    // Errores esperados en parametros invalidos
    expect(() => motor.obtenerPeriodosPorAnio('diario')).toThrow(ValidationError);
    expect(() => motor.calcularNumeroCuotas(0, 'mensual')).toThrow(ValidationError);
    expect(() => motor.calcularNumeroCuotas(12, 'anual')).toThrow(ValidationError);
    expect(() => motor.normalizarCuotaMensual(-10, 'mensual')).toThrow(ValidationError);
    expect(() => motor.normalizarCuotaMensual(100, 'bimestral')).toThrow(ValidationError);
    expect(() => motor.calcularCostoTotal(100000, 100000, 5000, 20)).toThrow(ValidationError);
    expect(() => motor.despejarTirImplicita(0, 1000, 12)).toThrow(ValidationError);
    expect(() => motor.proyectarTasaEscalonada(100000, 12, 10, 20, 1)).toThrow(ValidationError);
    expect(() => motor.simularAbonoExtra(100000, 12, 10, null, null, -50)).toThrow(ValidationError);
    expect(() => motor.convertirMoneda(100, 'USD', 'CRC', null)).toThrow(ValidationError);
    expect(() => motor.convertirMoneda(100, 'EUR', 'CRC', { compra_usd: 500, venta_usd: 510 })).toThrow(ValidationError);
    expect(() =>
      motor.calcularCapacidadPago({
        ingresoNeto: 500000,
        gastosFijos: -1,
        monedaPerfil: 'CRC',
        deudasActuales: [],
        nuevaCuotaMensual: 1000,
        tipoCambio: { compra_usd: 500, venta_usd: 510 },
      })
    ).toThrow(ValidationError);
    expect(() =>
      motor.calcularCapacidadPago({
        ingresoNeto: 500000,
        gastosFijos: 100000,
        monedaPerfil: 'CRC',
        deudasActuales: [],
        nuevaCuotaMensual: -100,
        tipoCambio: { compra_usd: 500, venta_usd: 510 },
      })
    ).toThrow(ValidationError);
  });

  test('Parte 3: simularAbonoExtra con penalizacion por pago anticipado (0%, 5% y penalizacion alta) y extractor Agente 2', () => {
    const {
      extraerPorcentajePenalizacionTexto,
      construirRespaldoAuditor,
    } = require('../../src/services/ia/auditorContratosAgent');

    // 1. Caso 0% penalizacion (retrocompatible)
    const simSinMulta = motor.simularAbonoExtra(400000, 18, 41.09, null, null, 15000, 0);
    expect(simSinMulta.penalizacion_anticipada_pct).toBe(0);
    expect(simSinMulta.monto_penalizacion_estimada).toBe(0);
    expect(simSinMulta.ahorro_neto_intereses).toBe(simSinMulta.interesesAhorrados);
    expect(simSinMulta.conviene_abono_neto).toBe(true);

    // 2. Caso real 5% penalizacion (15,000 extra sobre 400,000 al 41.09%)
    const sim5Pct = motor.simularAbonoExtra(400000, 18, 41.09, null, null, 15000, 5);
    expect(sim5Pct.penalizacion_anticipada_pct).toBe(5);
    expect(sim5Pct.monto_penalizacion_estimada).toBeGreaterThan(0);
    expect(sim5Pct.ahorro_neto_intereses).toBe(
      Number((sim5Pct.interesesAhorrados - sim5Pct.monto_penalizacion_estimada).toFixed(2))
    );
    expect(sim5Pct.ahorro_neto_intereses).toBeLessThan(sim5Pct.interesesAhorrados);

    // 3. Penalizacion alta (30%) supera el ahorro bruto en tasa baja -> conviene_abono_neto: false
    const simNoConviene = motor.simularAbonoExtra(500000, 12, 8, null, null, 40000, 30);
    expect(simNoConviene.ahorro_neto_intereses).toBeLessThanOrEqual(0);
    expect(simNoConviene.conviene_abono_neto).toBe(false);

    // 4. Extractor determinista de penalizacion en clausulas (Agente 2) y casos adversarios
    expect(
      extraerPorcentajePenalizacionTexto(
        'Tasa promocional del 18% anual durante 6 meses, luego tasa corriente del 41.5% anual, IVA 13% y comision por liquidacion anticipada del 5% sobre capital.'
      )
    ).toBe(5);
    expect(extraerPorcentajePenalizacionTexto('Penalizacion por pago anticipado del 2.5%.')).toBe(2.5);
    expect(extraerPorcentajePenalizacionTexto('Aplica comision por cancelacion adelantada del 3,5%.')).toBe(3.5);
    expect(
      extraerPorcentajePenalizacionTexto('Sin penalizacion por pago anticipado aunque la tasa anual es del 32%.')
    ).toBeNull();
    expect(
      extraerPorcentajePenalizacionTexto('0% de penalizacion por cancelacion anticipada; tasa anual del 24%.')
    ).toBeNull();
    expect(extraerPorcentajePenalizacionTexto('Tasa anual del 28% con seguro obligatorio del 4%.')).toBeNull();

    const respaldoPositivo = construirRespaldoAuditor('Incluye comision por liquidacion anticipada del 5%.');
    expect(respaldoPositivo.riesgo_penalizacion_anticipada).toBe(true);
    expect(respaldoPositivo.porcentaje_penalizacion_detectado).toBe(5);

    const respaldoNegado = construirRespaldoAuditor('Sin penalizacion por pago anticipado aunque la tasa es 32%.');
    expect(respaldoNegado.riesgo_penalizacion_anticipada).toBe(false);
    expect(respaldoNegado.porcentaje_penalizacion_detectado).toBeNull();

    // 5. Penalizacion 25% y 50% en tasa baja 6% con respaldo Agente 4 advirtiendo que supera ahorro + schema estricto
    const sim25 = motor.simularAbonoExtra(400000, 18, 41.09, null, null, 15000, 25);
    expect(sim25.penalizacion_anticipada_pct).toBe(25);
    expect(sim25.monto_penalizacion_estimada).toBeGreaterThan(0);

    const sim50Excesiva = motor.simularAbonoExtra(500000, 12, 6, null, null, 40000, 50);
    expect(sim50Excesiva.penalizacion_anticipada_pct).toBe(50);
    expect(sim50Excesiva.ahorro_neto_intereses).toBeLessThan(0);
    expect(sim50Excesiva.conviene_abono_neto).toBe(false);

    const { construirRespaldoEstratega } = require('../../src/services/ia/estrategaAmortizacionAgent');
    const avisoEstratega = construirRespaldoEstratega({
      moneda: 'CRC',
      abonoExtraMensual: 40000,
      mesesReducidos: sim50Excesiva.mesesReducidos,
      interesesAhorrados: sim50Excesiva.interesesAhorrados,
      penalizacionAnticipadaPct: sim50Excesiva.penalizacion_anticipada_pct,
      montoPenalizacionEstimada: sim50Excesiva.monto_penalizacion_estimada,
      ahorroNetoIntereses: sim50Excesiva.ahorro_neto_intereses,
      convieneAbonoNeto: sim50Excesiva.conviene_abono_neto,
      deficitFlujo: false,
    });
    expect(avisoEstratega.recomendacion_principal.toLowerCase()).toContain('supera');

    const { simularAmortizacionSchema } = require('../../src/schemas/analisisSchemas');
    expect(simularAmortizacionSchema.safeParse({ abono_extra_mensual: 15000, penalizacion_anticipada_pct: -1 }).success).toBe(false);
    expect(simularAmortizacionSchema.safeParse({ abono_extra_mensual: 15000, penalizacion_anticipada_pct: 50.01 }).success).toBe(false);
    expect(simularAmortizacionSchema.safeParse({ abono_extra_mensual: 15000, penalizacion_anticipada_pct: Number.NaN }).success).toBe(false);
    expect(simularAmortizacionSchema.safeParse({ abono_extra_mensual: 15000, extra_field: true }).success).toBe(false);
  });
});
