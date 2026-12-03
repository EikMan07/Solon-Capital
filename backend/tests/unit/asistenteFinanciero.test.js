'use strict';

const {
  extraerEscenarioDeConsulta,
  calcularEscenariosConversacionales,
} = require('../../src/services/asistenteFinancieroService');
const {
  generarRespaldoConversacionalDeterminista,
} = require('../../src/services/ia/asistenteFinancieroAgent');
const { calcularCuotaAnualidad } = require('../../src/services/motorFinancieroService');

describe('Pruebas unitarias: asistenteFinancieroService y respaldo determinista', () => {
  const contextoBaseCrc = {
    moneda_principal: 'CRC',
    tiene_perfil_configurado: true,
    ingreso_neto_mensual: 950000,
    gastos_fijos_mensuales: 320000,
    total_cuotas_vigentes: 130000,
    excedente_libre_actual: 500000,
    deficit_flujo: false,
    dti_actual_pct: 13.68,
    tramo_dti_actual: 'saludable',
    capacidad_cuota_saludable_25: 107500,
    capacidad_cuota_prudente_35: 202500,
    capacidad_cuota_limite_50: 345000,
    exposicion_otra_moneda: { moneda_otra: 'USD', total_otra_moneda: 0 },
    tipo_cambio: { fecha: '2026-12-01', compra_usd: 505, venta_usd: 515, dato_por_validar: false },
  };

  describe('extraerEscenarioDeConsulta', () => {
    test('Extrae prestamo de 2,000,000 de colones para carro como vehiculo en CRC', () => {
      const res = extraerEscenarioDeConsulta(
        'quiero sacar un prestamo de 2,000,000 de colones para un carro',
        'CRC'
      );
      expect(res).toEqual({
        tipo: 'prestamo',
        monto: 2000000,
        moneda: 'CRC',
        plazoMeses: null,
        prima: 0,
        proposito: 'vehiculo',
      });
    });

    test('Extrae 1.5 millones a 48 meses con prima de 300 mil correctamente', () => {
      const res = extraerEscenarioDeConsulta('1.5 millones a 48 meses con prima de 300 mil', 'CRC');
      expect(res).toEqual({
        tipo: 'prestamo',
        monto: 1500000,
        moneda: 'CRC',
        plazoMeses: 48,
        prima: 300000,
        proposito: 'consumo',
      });
    });

    test('Extrae consulta de cuota mensual nueva', () => {
      const res = extraerEscenarioDeConsulta('cuota de 80 mil colones', 'CRC');
      expect(res).toEqual({
        tipo: 'cuota',
        cuota: 80000,
        moneda: 'CRC',
        plazoMeses: null,
        prima: 0,
        proposito: 'consumo',
      });
    });

    test('Soporta separadores de puntos CR, dolares USD y anios convertidos a meses', () => {
      const resCrc = extraerEscenarioDeConsulta('prestamo de ₡2.000.000 para estudiar en 3 años', 'CRC');
      expect(resCrc.monto).toBe(2000000);
      expect(resCrc.plazoMeses).toBe(36);
      expect(resCrc.proposito).toBe('educacion');
      expect(resCrc.moneda).toBe('CRC');

      const resUsd = extraerEscenarioDeConsulta('quiero financiar US$5,000 dolares a 24 meses', 'CRC');
      expect(resUsd.monto).toBe(5000);
      expect(resUsd.moneda).toBe('USD');
      expect(resUsd.plazoMeses).toBe(24);
    });

    test('Retorna null cuando pregunta por salario libre o leyes sin monto nuevo', () => {
      expect(extraerEscenarioDeConsulta('¿cuanto me queda libre de mi salario?', 'CRC')).toBeNull();
      expect(extraerEscenarioDeConsulta('¿Qué dice la Ley 9859 de 2026 en Costa Rica?', 'CRC')).toBeNull();
    });

    test('Casos borde adversarios: montos aislados, coma decimal, prima >= monto, plazos 0/999 y PII incrustada', () => {
      expect(extraerEscenarioDeConsulta('2,000,000', 'CRC')).toMatchObject({ tipo: 'prestamo', monto: 2000000 });
      expect(extraerEscenarioDeConsulta('2.000.000', 'CRC')).toMatchObject({ tipo: 'prestamo', monto: 2000000 });
      expect(extraerEscenarioDeConsulta('1.5 millones', 'CRC')).toMatchObject({ tipo: 'prestamo', monto: 1500000 });
      expect(extraerEscenarioDeConsulta('1,5 millones', 'CRC')).toMatchObject({ tipo: 'prestamo', monto: 1500000 });
      expect(extraerEscenarioDeConsulta('US$5,000 a 4 anos', 'CRC')).toMatchObject({
        tipo: 'prestamo',
        monto: 5000,
        moneda: 'USD',
        plazoMeses: 48,
      });
      expect(extraerEscenarioDeConsulta('cuota de 90 mil colones', 'CRC')).toMatchObject({
        tipo: 'cuota',
        cuota: 90000,
        moneda: 'CRC',
      });

      const conPii = extraerEscenarioDeConsulta(
        'Soy Juan Perez cedula 1-1234-5678 telefono 8888-1234 correo juan.prueba@correo.test. Quiero sacar un préstamo de 2,000,000 de colones para un carro',
        'CRC'
      );
      expect(conPii).toMatchObject({
        tipo: 'prestamo',
        monto: 2000000,
        moneda: 'CRC',
        proposito: 'vehiculo',
      });

      const plazoCero = extraerEscenarioDeConsulta('prestamo de 2,000,000 a 0 meses', 'CRC');
      expect(plazoCero.plazoMeses).toBeNull();
      expect(plazoCero.monto).toBe(2000000);

      const plazoExcesivo = extraerEscenarioDeConsulta('prestamo de 2,000,000 a 999 meses', 'CRC');
      expect(plazoExcesivo.plazoMeses).toBeNull();
      expect(plazoExcesivo.monto).toBe(2000000);
    });
  });

  describe('calcularEscenariosConversacionales', () => {
    test('Calcula plazos comparativos con formula francesa, nuevo DTI, excedente y alternativa con prima', () => {
      const escenario = extraerEscenarioDeConsulta(
        'Quiero sacar un prestamo de 2,000,000 de colones para un carro a 36 meses',
        'CRC'
      );
      const sim = calcularEscenariosConversacionales(contextoBaseCrc, escenario);

      expect(sim.tipo).toBe('prestamo');
      expect(sim.es_referencial).toBe(true);
      expect(sim.tasa_referencial_anual_pct).toBe(16.0);
      expect(sim.plazos).toHaveLength(3);
      expect(sim.plazos.map((p) => p.plazo_meses)).toEqual([24, 36, 60]);

      const p36 = sim.plazos.find((p) => p.plazo_meses === 36);
      expect(p36.es_plazo_solicitado).toBe(true);
      const cuotaEsperada36 = Number(calcularCuotaAnualidad(2000000, 16 / 100 / 12, 36).toFixed(2));
      expect(p36.cuota_mensual_estimada).toBeCloseTo(cuotaEsperada36, 1);
      expect(p36.nuevo_dti_pct).toBeGreaterThan(contextoBaseCrc.dti_actual_pct);
      expect(p36.nuevo_excedente_libre).toBeCloseTo(
        contextoBaseCrc.excedente_libre_actual - p36.cuota_mensual_estimada,
        1
      );

      expect(sim.alternativa_con_prima).not.toBeNull();
      expect(sim.alternativa_con_prima.prima_sugerida).toBe(400000);
      expect(sim.alternativa_con_prima.nuevo_monto_financiar).toBe(1600000);
      expect(sim.alternativa_con_prima.meses_ahorro_prima).toBe(2);
      expect(sim.alternativa_con_prima.ahorro_intereses_por_prima).toBeGreaterThan(0);
    });

    test('Convierte escenario en USD a moneda principal CRC usando tipo_cambio BCCR', () => {
      const escenarioUsd = extraerEscenarioDeConsulta('financiar US$5,000 a 24 meses para carro', 'CRC');
      const sim = calcularEscenariosConversacionales(contextoBaseCrc, escenarioUsd);

      expect(sim.moneda).toBe('CRC');
      expect(sim.moneda_consulta).toBe('USD');
      expect(sim.monto_solicitado).toBe(5000 * 515);
    });

    test('Protege 0 en gastos fijos y excedente cero o negativo en alternativa_con_prima y escenario de cuota', () => {
      const contextoCero = {
        ...contextoBaseCrc,
        gastos_fijos_mensuales: 0,
        total_cuotas_vigentes: 0,
        excedente_libre_actual: 0,
        dti_actual_pct: 0,
      };
      const escenario = extraerEscenarioDeConsulta('prestamo de 1,000,000 a 24 meses', 'CRC');
      const sim = calcularEscenariosConversacionales(contextoCero, escenario);

      expect(sim.alternativa_con_prima.ahorro_mensual_sugerido).toBe(0);
      expect(sim.alternativa_con_prima.meses_ahorro_prima).toBeNull();

      const simCuota = calcularEscenariosConversacionales(
        contextoBaseCrc,
        extraerEscenarioDeConsulta('cuota de 80 mil colones', 'CRC')
      );
      expect(simCuota.tipo).toBe('cuota');
      expect(simCuota.cuota_consultada_equivalente).toBe(80000);
      expect(simCuota.nuevo_excedente_libre).toBe(420000);
      expect(simCuota.viable_presupuesto).toBe(true);
    });

    test('Maneja prima >= monto, plazo fuera de rango 999, ingreso = 0 y excedente negativo sin NaN ni Infinity', () => {
      const contextoSinIngreso = {
        ...contextoBaseCrc,
        tiene_perfil_configurado: false,
        ingreso_neto_mensual: 0,
        gastos_fijos_mensuales: 0,
        total_cuotas_vigentes: 0,
        excedente_libre_actual: 0,
        dti_actual_pct: 0,
      };
      const escenarioPrimaMayor = extraerEscenarioDeConsulta('prestamo de 500,000 con prima de 600,000', 'CRC');
      const simPrimaMayor = calcularEscenariosConversacionales(contextoSinIngreso, escenarioPrimaMayor);
      expect(simPrimaMayor.prima_inicial).toBe(0);
      expect(simPrimaMayor.monto_a_financiar).toBe(500000);
      for (const p of simPrimaMayor.plazos) {
        expect(Number.isFinite(p.cuota_mensual_estimada)).toBe(true);
        expect(p.cuota_mensual_estimada).toBeGreaterThan(0);
        expect(Number.isFinite(p.nuevo_dti_pct)).toBe(true);
        expect(p.nuevo_dti_pct).toBe(0);
      }
      expect(simPrimaMayor.alternativa_con_prima.meses_ahorro_prima).toBeNull();

      const contextoDeficit = {
        ...contextoBaseCrc,
        excedente_libre_actual: -50000,
      };
      const simDeficitPlazo999 = calcularEscenariosConversacionales(contextoDeficit, {
        tipo: 'prestamo',
        monto: 2000000,
        moneda: 'CRC',
        plazoMeses: 999,
        prima: 0,
        proposito: 'consumo',
      });
      expect(simDeficitPlazo999.plazos.map((p) => p.plazo_meses)).toEqual([24, 36, 60]);
      expect(simDeficitPlazo999.alternativa_con_prima.meses_ahorro_prima).toBeNull();
    });
  });

  describe('generarRespaldoConversacionalDeterminista', () => {
    test('Entrega formato limpio con comas, 2 decimales, tildes correctas y cero snake_case o PII', () => {
      const escenario = extraerEscenarioDeConsulta(
        'Quiero un prestamo de 2,000,000 de colones para un carro a 36 meses',
        'CRC'
      );
      const sim = calcularEscenariosConversacionales(contextoBaseCrc, escenario);

      const salida = generarRespaldoConversacionalDeterminista({
        mensaje: 'Quiero un prestamo de 2,000,000 de colones para un carro a 36 meses',
        contexto: contextoBaseCrc,
        simulacionEscenario: sim,
      });

      expect(salida.respuesta).toContain('₡2,000,000.00');
      expect(salida.respuesta).toContain('₡500,000.00');
      expect(salida.respuesta).toContain('tasa referencial educativa');
      expect(salida.respuesta).toContain('SUGEF');
      expect(salida.respuesta).not.toMatch(/[a-z]+_[a-z]+/);
      expect(salida.respuesta).not.toContain('/');
      expect(salida.recomendaciones.length).toBeGreaterThanOrEqual(2);
      expect(typeof salida.siguiente_pregunta_sugerida).toBe('string');
    });

    test('Cubre perfil sin configurar, cuota nueva y consulta libre con exposicion cambiaria', () => {
      const sinPerfil = generarRespaldoConversacionalDeterminista({
        mensaje: 'cuanto me queda libre',
        contexto: { ...contextoBaseCrc, tiene_perfil_configurado: false, ingreso_neto_mensual: 0 },
        simulacionEscenario: null,
      });
      expect(sinPerfil.respuesta).toContain('Todavía no tiene registrado');

      const libre = generarRespaldoConversacionalDeterminista({
        mensaje: '¿Qué dice la Ley 9859 sobre mi salario libre?',
        contexto: {
          ...contextoBaseCrc,
          exposicion_otra_moneda: { moneda_otra: 'USD', total_otra_moneda: 120 },
        },
        simulacionEscenario: null,
      });
      expect(libre.respuesta).toContain('₡500,000.00');
      expect(libre.respuesta).toContain('US$120.00');
      expect(libre.respuesta).toContain('Consejero normativo');
    });
  });
});
