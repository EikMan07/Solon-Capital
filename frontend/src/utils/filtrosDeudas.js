import { normalizarMoneda } from './formatters.js';

export const FILTROS_DEUDAS_INICIALES = Object.freeze({
  busqueda: '',
  estado: 'todas',
  moneda: 'todas',
  orden: 'recientes',
});

/**
 * Normaliza un texto para comparacion insensible a mayusculas y acentos.
 */
export function normalizarTextoBusqueda(valor) {
  return String(valor ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

function numeroFinitoONull(valor) {
  if (valor === null || valor === undefined || valor === '') {
    return null;
  }
  const numero = Number(valor);
  return Number.isFinite(numero) ? numero : null;
}

function compararMenoresPrimeroNullable(a, b) {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a - b;
}

function compararMayoresPrimeroNullable(a, b) {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return b - a;
}

function compararCercaniaLiquidacion(a, b) {
  const progA = numeroFinitoONull(a?.progreso_porcentaje);
  const progB = numeroFinitoONull(b?.progreso_porcentaje);
  const mesesA = numeroFinitoONull(a?.meses_restantes);
  const mesesB = numeroFinitoONull(b?.meses_restantes);

  if (progA !== null && progB !== null) {
    if (progB !== progA) {
      return progB - progA;
    }
    return compararMenoresPrimeroNullable(mesesA, mesesB);
  }
  if (progA !== null) return -1;
  if (progB !== null) return 1;

  return compararMenoresPrimeroNullable(mesesA, mesesB);
}

/**
 * Indica si existe algun filtro, busqueda u ordenamiento distinto del inicial.
 */
export function hayFiltrosDeudasActivos(filtros = FILTROS_DEUDAS_INICIALES) {
  const actuales = filtros || FILTROS_DEUDAS_INICIALES;
  return (
    normalizarTextoBusqueda(actuales.busqueda).length > 0 ||
    (actuales.estado ?? 'todas') !== 'todas' ||
    (actuales.moneda ?? 'todas') !== 'todas' ||
    (actuales.orden ?? 'recientes') !== 'recientes'
  );
}

/**
 * Filtra y ordena de forma inmutable una lista de obligaciones financieras.
 */
export function filtrarYOrdenarDeudas(deudas, filtros = FILTROS_DEUDAS_INICIALES) {
  if (!Array.isArray(deudas)) {
    return [];
  }

  const actuales = filtros || FILTROS_DEUDAS_INICIALES;
  const termino = normalizarTextoBusqueda(actuales.busqueda);
  const estado = actuales.estado ?? 'todas';
  const monedaFiltro =
    actuales.moneda && actuales.moneda !== 'todas'
      ? normalizarMoneda(actuales.moneda)
      : 'todas';
  const orden = actuales.orden ?? 'recientes';

  const filtradas = deudas.filter((deuda) => {
    if (!deuda || typeof deuda !== 'object') {
      return false;
    }
    if (termino.length > 0) {
      const desc = normalizarTextoBusqueda(deuda.descripcion);
      if (!desc.includes(termino)) {
        return false;
      }
    }
    if (estado === 'activas' && deuda.activa !== true) {
      return false;
    }
    if (estado === 'pausadas' && deuda.activa !== false) {
      return false;
    }
    if (monedaFiltro !== 'todas' && normalizarMoneda(deuda.moneda) !== monedaFiltro) {
      return false;
    }
    return true;
  });

  if (orden === 'recientes') {
    return [...filtradas];
  }

  const copia = [...filtradas];
  if (orden === 'mayor_cuota') {
    return copia.sort((a, b) =>
      compararMayoresPrimeroNullable(
        numeroFinitoONull(a?.cuota_mensual),
        numeroFinitoONull(b?.cuota_mensual)
      )
    );
  }
  if (orden === 'menor_cuota') {
    return copia.sort((a, b) =>
      compararMenoresPrimeroNullable(
        numeroFinitoONull(a?.cuota_mensual),
        numeroFinitoONull(b?.cuota_mensual)
      )
    );
  }
  if (orden === 'mayor_saldo') {
    return copia.sort((a, b) =>
      compararMayoresPrimeroNullable(
        numeroFinitoONull(a?.saldo_pendiente),
        numeroFinitoONull(b?.saldo_pendiente)
      )
    );
  }
  if (orden === 'mas_cerca_liquidar') {
    return copia.sort(compararCercaniaLiquidacion);
  }

  return copia;
}
