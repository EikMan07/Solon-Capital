import { describe, expect, test } from 'vitest';
import {
  calcularCuotaPorPlazo,
  calcularNumeroCuotas,
  despejarTasaAnualImplicita,
  obtenerCuotasPorAnio,
  verificarCoherenciaCuota,
} from '../utils/calculoCuotaCliente';

describe('calculoCuotaCliente.js - paridad determinista', () => {
  test('obtenerCuotasPorAnio y calcularNumeroCuotas cubren mensual, quincenal y semanal', () => {
    expect(obtenerCuotasPorAnio('mensual')).toBe(12);
    expect(obtenerCuotasPorAnio('quincenal')).toBe(24);
    expect(obtenerCuotasPorAnio('semanal')).toBe(52);
    expect(obtenerCuotasPorAnio('otro')).toBe(12);

    expect(calcularNumeroCuotas(36, 'mensual')).toBe(36);
    expect(calcularNumeroCuotas(36, 'quincenal')).toBe(72);
    expect(calcularNumeroCuotas(36, 'semanal')).toBe(156);
    expect(calcularNumeroCuotas(0, 'mensual')).toBe(0);
    expect(calcularNumeroCuotas(-3, 'mensual')).toBe(0);
  });

  test('despeja tasa implicita 41.0929% y recalcula plazos y periodicidades con exactitud', () => {
    const montoFinanciado = 449000 - 49000;
    const implicita = despejarTasaAnualImplicita({
      montoFinanciado,
      cuota: 19500,
      plazoMeses: 36,
      periodicidad: 'mensual',
    });

    expect(implicita.coherente).toBe(true);
    expect(implicita.tasaAnualNominal).toBeCloseTo(41.0929, 4);

    const p30 = calcularCuotaPorPlazo({
      montoFinanciado,
      tasaAnualNominal: implicita.tasaAnualNominal,
      plazoMeses: 30,
      periodicidad: 'mensual',
    });
    expect(p30.cuota).toBeCloseTo(21543.04, 2);

    const p10 = calcularCuotaPorPlazo({
      montoFinanciado,
      tasaAnualNominal: implicita.tasaAnualNominal,
      plazoMeses: 10,
      periodicidad: 'mensual',
    });
    expect(p10.cuota).toBeCloseTo(47913.47, 2);

    const regreso36 = calcularCuotaPorPlazo({
      montoFinanciado,
      tasaAnualNominal: implicita.tasaAnualNominal,
      plazoMeses: 36,
      periodicidad: 'mensual',
    });
    expect(regreso36.cuota).toBeCloseTo(19500.0, 2);

    const quincenal = calcularCuotaPorPlazo({
      montoFinanciado,
      tasaAnualNominal: implicita.tasaAnualNominal,
      plazoMeses: 36,
      periodicidad: 'quincenal',
    });
    expect(quincenal.cuota).toBeCloseTo(9708.25, 2);

    const semanal = calcularCuotaPorPlazo({
      montoFinanciado,
      tasaAnualNominal: implicita.tasaAnualNominal,
      plazoMeses: 36,
      periodicidad: 'semanal',
    });
    expect(semanal.cuota).toBeCloseTo(4470.33, 2);
  });

  test('protege tasa 0 con prima 0 y detecta cuota incoherente', () => {
    const sinInteres = calcularCuotaPorPlazo({
      montoFinanciado: 300000,
      tasaAnualNominal: 0,
      plazoMeses: 10,
      periodicidad: 'mensual',
    });
    expect(sinInteres).toEqual({
      cuota: 30000,
      numeroCuotas: 10,
      costoTotalCuotas: 300000,
    });

    const incoherente = verificarCoherenciaCuota({
      precioContado: 449000,
      prima: 49000,
      cuota: 19500,
      plazoMeses: 10,
      periodicidad: 'mensual',
    });
    expect(incoherente.valida).toBe(false);
    expect(incoherente.totalCuotas).toBe(195000);
    expect(incoherente.montoFinanciado).toBe(400000);

    const coherente = verificarCoherenciaCuota({
      precioContado: 449000,
      prima: 49000,
      cuota: 47913.47,
      plazoMeses: 10,
      periodicidad: 'mensual',
    });
    expect(coherente.valida).toBe(true);
  });
});
