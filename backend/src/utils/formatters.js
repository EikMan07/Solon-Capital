'use strict';

/**
 * Formatea un monto monetario con simbolo (₡ o US$), separadores de miles por espacio
 * y exactamente dos decimales con coma decimal (protegiendo el valor 0 contra falsy).
 */
function formatearMonto(monto, moneda = 'CRC') {
  const tieneNumero = monto !== undefined && monto !== null && monto !== '' && Number.isFinite(Number(monto));
  const valor = tieneNumero ? Number(monto) : 0;
  const esNegativo = valor < 0;
  const absoluto = Math.abs(valor);
  const [entero, decimales] = absoluto.toFixed(2).split('.');
  const enteroConMiles = entero.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const simbolo = moneda === 'USD' ? 'US$' : '₡';
  return `${esNegativo ? '-' : ''}${simbolo}${enteroConMiles},${decimales}`;
}

/**
 * Formatea un monto monetario con simbolo (₡ o US$), separadores de miles por coma
 * y exactamente dos decimales con punto decimal (protegiendo el valor 0 contra falsy).
 */
function formatearMontoConComas(monto, moneda = 'CRC') {
  const tieneNumero = monto !== undefined && monto !== null && monto !== '' && Number.isFinite(Number(monto));
  const valor = tieneNumero ? Number(monto) : 0;
  const esNegativo = valor < 0;
  const absoluto = Math.abs(valor);
  const [entero, decimales] = absoluto.toFixed(2).split('.');
  const enteroConMiles = entero.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const simbolo = moneda === 'USD' ? 'US$' : '₡';
  return `${esNegativo ? '-' : ''}${simbolo}${enteroConMiles}.${decimales}`;
}

/**
 * Formatea un porcentaje con exactamente dos decimales (protegiendo el valor 0).
 */
function formatearPorcentaje(valor) {
  const tieneNumero = valor !== undefined && valor !== null && valor !== '' && Number.isFinite(Number(valor));
  const num = tieneNumero ? Number(valor) : 0;
  return `${num.toFixed(2)}%`;
}

module.exports = {
  formatearMonto,
  formatearMontoConComas,
  formatearPorcentaje,
};
