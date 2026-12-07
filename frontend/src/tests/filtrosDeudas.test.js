import { describe, expect, test } from 'vitest';
import {
  FILTROS_DEUDAS_INICIALES,
  filtrarYOrdenarDeudas,
  hayFiltrosDeudasActivos,
  normalizarTextoBusqueda,
} from '../utils/filtrosDeudas';

describe('filtrosDeudas.js', () => {
  const listaDeudas = Object.freeze([
    Object.freeze({
      id: 1,
      descripcion: 'Crédito Vehículo Ágil',
      moneda: 'CRC',
      activa: true,
      cuota_mensual: 120000,
      saldo_pendiente: 0,
      progreso_porcentaje: 100,
      meses_restantes: 0,
    }),
    Object.freeze({
      id: 2,
      descripcion: 'Tarjeta Internacional',
      moneda: 'USD',
      activa: false,
      cuota_mensual: 180,
      saldo_pendiente: null,
      progreso_porcentaje: 0,
      meses_restantes: 18,
    }),
    Object.freeze({
      id: 3,
      descripcion: 'Préstamo Personal Educación',
      moneda: 'CRC',
      activa: true,
      cuota_mensual: 95000,
      saldo_pendiente: 850000,
      progreso_porcentaje: 50,
      meses_restantes: 9,
    }),
  ]);

  test('normalizarTextoBusqueda y hayFiltrosDeudasActivos manejan acentos y valores iniciales', () => {
    expect(normalizarTextoBusqueda('  Crédito   Vehículo Ágil  ')).toBe('credito vehiculo agil');
    expect(hayFiltrosDeudasActivos(FILTROS_DEUDAS_INICIALES)).toBe(false);
    expect(hayFiltrosDeudasActivos({ ...FILTROS_DEUDAS_INICIALES, busqueda: 'tarj' })).toBe(true);
    expect(hayFiltrosDeudasActivos({ ...FILTROS_DEUDAS_INICIALES, estado: 'activas' })).toBe(true);
    expect(hayFiltrosDeudasActivos({ ...FILTROS_DEUDAS_INICIALES, moneda: 'USD' })).toBe(true);
    expect(hayFiltrosDeudasActivos({ ...FILTROS_DEUDAS_INICIALES, orden: 'mayor_saldo' })).toBe(true);
  });

  test('filtra por busqueda sin tildes, estado y moneda sin mutar el arreglo original', () => {
    const porBusqueda = filtrarYOrdenarDeudas(listaDeudas, {
      ...FILTROS_DEUDAS_INICIALES,
      busqueda: 'vehiculo agil',
    });
    expect(porBusqueda.map((d) => d.id)).toEqual([1]);

    const activasUsd = filtrarYOrdenarDeudas(listaDeudas, {
      ...FILTROS_DEUDAS_INICIALES,
      estado: 'pausadas',
      moneda: 'USD',
    });
    expect(activasUsd.map((d) => d.id)).toEqual([2]);

    const activasCrc = filtrarYOrdenarDeudas(listaDeudas, {
      ...FILTROS_DEUDAS_INICIALES,
      estado: 'activas',
      moneda: 'CRC',
    });
    expect(activasCrc.map((d) => d.id)).toEqual([1, 3]);
  });

  test('ordena mayor_saldo protegiendo 0 frente a null y mas_cerca_liquidar protegiendo 0', () => {
    const porSaldo = filtrarYOrdenarDeudas(listaDeudas, {
      ...FILTROS_DEUDAS_INICIALES,
      orden: 'mayor_saldo',
    });
    expect(porSaldo.map((d) => d.id)).toEqual([3, 1, 2]);

    const porLiquidar = filtrarYOrdenarDeudas(listaDeudas, {
      ...FILTROS_DEUDAS_INICIALES,
      orden: 'mas_cerca_liquidar',
    });
    expect(porLiquidar.map((d) => d.id)).toEqual([1, 3, 2]);
  });
});
