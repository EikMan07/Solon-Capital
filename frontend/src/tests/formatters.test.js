import { describe, expect, test } from 'vitest';
import {
  formatearFecha,
  formatearFechaHora,
  formatearMoneda,
  formatearNumeroConComas,
  limpiarNumeroCrudo,
  normalizarMoneda,
  obtenerLocalePorIdioma,
  parsearNumeroFormateado,
} from '../utils/formatters';

describe('formatters.js', () => {
  test('limpiarNumeroCrudo limpia caracteres invalidos y protege ceros y decimales', () => {
    expect(limpiarNumeroCrudo('₡1,250,000.987')).toBe('1250000.98');
    expect(limpiarNumeroCrudo('000450.5')).toBe('450.5');
    expect(limpiarNumeroCrudo('.75')).toBe('0.75');
    expect(limpiarNumeroCrudo('0')).toBe('0');
    expect(limpiarNumeroCrudo('12,345.67', { permitirDecimales: false })).toBe('1234567');
    expect(limpiarNumeroCrudo(null)).toBe('');
    expect(limpiarNumeroCrudo(undefined)).toBe('');
  });

  test('formatearNumeroConComas agrupa miles, millones, billones y preserva cero y decimales', () => {
    expect(formatearNumeroConComas('1250')).toBe('1,250');
    expect(formatearNumeroConComas('2500000')).toBe('2,500,000');
    expect(formatearNumeroConComas('1234567890123.45')).toBe('1,234,567,890,123.45');
    expect(formatearNumeroConComas(0)).toBe('0');
    expect(formatearNumeroConComas('0')).toBe('0');
    expect(formatearNumeroConComas('')).toBe('');
    expect(formatearNumeroConComas(null)).toBe('');
  });

  test('parsearNumeroFormateado protege 0 contra falsy y maneja null y undefined', () => {
    expect(parsearNumeroFormateado(0)).toBe(0);
    expect(parsearNumeroFormateado('0')).toBe(0);
    expect(parsearNumeroFormateado('0.00')).toBe(0);
    expect(parsearNumeroFormateado('1,250,000.50')).toBe(1250000.5);
    expect(parsearNumeroFormateado(null)).toBeNull();
    expect(parsearNumeroFormateado(undefined)).toBeNull();
    expect(parsearNumeroFormateado('')).toBeNull();
    expect(parsearNumeroFormateado('.')).toBeNull();
    expect(parsearNumeroFormateado(Number.NaN)).toBeNull();
  });

  test('normalizarMoneda y formatearMoneda formatean CRC, USD, negativos, cero y vacios', () => {
    expect(normalizarMoneda('usd')).toBe('USD');
    expect(normalizarMoneda('CRC')).toBe('CRC');
    expect(normalizarMoneda('eur', 'USD')).toBe('USD');
    expect(normalizarMoneda(null)).toBe('CRC');

    expect(formatearMoneda(0, 'CRC')).toBe('₡0.00');
    expect(formatearMoneda(0, 'USD')).toBe('US$0.00');
    expect(formatearMoneda(19500.5, 'CRC')).toBe('₡19,500.50');
    expect(formatearMoneda(1250.75, 'USD')).toBe('US$1,250.75');
    expect(formatearMoneda(-45000.1, 'CRC')).toBe('-₡45,000.10');
    expect(formatearMoneda(null, 'CRC')).toBe('Sin definir');
    expect(formatearMoneda(undefined, 'USD')).toBe('Sin definir');
  });

  test('formatearFechaHora devuelve fecha y hora HH:mm:ss y protege nulos o fechas invalidas', () => {
    const fechaDia = new Date(2026, 11, 4, 10, 42, 18);
    const fechaMedianoche = new Date(2026, 11, 4, 0, 5, 9);

    const textoDia = formatearFechaHora(fechaDia.toISOString(), 'es-CR');
    const textoMedianoche = formatearFechaHora(fechaMedianoche.toISOString(), 'es-CR');

    expect(textoDia).toMatch(/\d{2}:\d{2}:\d{2}/);
    expect(textoDia).toContain('10:42:18');
    expect(textoMedianoche).toContain('00:05:09');
    expect(formatearFechaHora(null)).toBe('—');
    expect(formatearFechaHora(undefined)).toBe('—');
    expect(formatearFechaHora('')).toBe('—');
    expect(formatearFechaHora('fecha-no-valida')).toBe('—');
  });

  test('obtenerLocalePorIdioma mapea los 5 idiomas soportados y usa es-CR como respaldo', () => {
    expect(obtenerLocalePorIdioma('es')).toBe('es-CR');
    expect(obtenerLocalePorIdioma('en')).toBe('en-US');
    expect(obtenerLocalePorIdioma('ja')).toBe('ja-JP');
    expect(obtenerLocalePorIdioma('pt')).toBe('pt-BR');
    expect(obtenerLocalePorIdioma('de')).toBe('de-DE');
    expect(obtenerLocalePorIdioma('fr')).toBe('es-CR');
    expect(obtenerLocalePorIdioma(null)).toBe('es-CR');
  });

  test('formatearFecha y formatearFechaHora respetan el locale en los 5 idiomas', () => {
    const fechaIso = new Date(2026, 11, 4, 15, 20, 30).toISOString();

    expect(formatearFecha(fechaIso, 'es-CR').toLowerCase()).toContain('dic');
    expect(formatearFecha(fechaIso, 'en-US')).toContain('Dec');
    expect(formatearFecha(fechaIso, 'ja-JP')).toContain('12月');
    expect(formatearFecha(fechaIso, 'pt-BR').toLowerCase()).toContain('dez');
    expect(formatearFecha(fechaIso, 'de-DE')).toContain('Dez');
    expect(formatearFecha(null, 'en-US')).toBe('—');
    expect(formatearFecha('fecha-invalida', 'ja-JP')).toBe('fecha-invalida');

    expect(formatearFechaHora(fechaIso, 'en-US')).toContain('Dec');
    expect(formatearFechaHora(fechaIso, 'ja-JP')).toContain('12月');
    expect(formatearFechaHora(fechaIso, 'de-DE')).toContain('Dez');
  });

  test('formatearFecha interpreta cadenas DATEONLY YYYY-MM-DD en hora local sin desfase UTC-6', () => {
    const fechaEs = formatearFecha('2026-12-06', 'es-CR');
    const fechaEn = formatearFecha('2026-12-06', 'en-US');
    const fechaJa = formatearFecha('2026-12-06', 'ja-JP');
    const fechaPt = formatearFecha('2026-12-06', 'pt-BR');
    const fechaDe = formatearFecha('2026-12-06', 'de-DE');

    expect(fechaEs).toMatch(/0?6/);
    expect(fechaEs.toLowerCase()).toContain('dic');
    expect(fechaEn).toMatch(/Dec\s+0?6,\s+2026/);
    expect(fechaJa).toMatch(/2026.*12.*0?6/);
    expect(fechaPt).toMatch(/0?6/);
    expect(fechaPt.toLowerCase()).toContain('dez');
    expect(fechaDe).toMatch(/0?6/);

    // Date e ISO completo con Z siguen formateando limpiamente
    expect(formatearFecha('2026-12-06T15:30:00.000Z', 'en-US')).toContain('Dec');
    expect(formatearFecha(new Date(2026, 11, 6, 12, 0, 0), 'es-CR')).toMatch(/0?6/);
    expect(formatearFecha('', 'es-CR')).toBe('—');
  });
});
