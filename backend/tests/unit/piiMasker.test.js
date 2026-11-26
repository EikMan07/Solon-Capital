'use strict';

const { enmascararPii, enmascararObjetoPii } = require('../../src/utils/piiMasker');

describe('piiMasker - Redaccion PII preservando cedulas juridicas CR', () => {
  test('Enmascara email, telefono CR, nombre de usuario y cedula fisica de 9 digitos', () => {
    const entrada =
      'Cliente Carlos Perez, cedula 1-1234-5678, alternativo 204560789, tel +506 8844-1122 y 22223333, correo carlos.perez@solon.test';
    const salida = enmascararPii(entrada, { nombreUsuario: 'Carlos Perez' });

    expect(salida).not.toContain('carlos.perez@solon.test');
    expect(salida).not.toContain('1-1234-5678');
    expect(salida).not.toContain('204560789');
    expect(salida).not.toContain('8844-1122');
    expect(salida).not.toContain('22223333');
    expect(salida).not.toContain('Carlos Perez');

    expect(salida).toContain('[NOMBRE]');
    expect(salida).toContain('[CEDULA_FISICA]');
    expect(salida).toContain('[TELEFONO]');
    expect(salida).toContain('[EMAIL]');
  });

  test('Preserva intactas cedulas juridicas de 10 digitos (3-XXX-XXXXXX y 3XXXXXXXXX)', () => {
    const texto =
      'Comercio Tienda Monge S.A. cedula juridica 3-101-012474 y sucursal 3102048105 atiende a Ana Mora 1-0987-0654 tel 70112233.';
    const salida = enmascararPii(texto, { nombreUsuario: 'Ana Mora' });

    expect(salida).toContain('3-101-012474');
    expect(salida).toContain('3102048105');
    expect(salida).toContain('[NOMBRE]');
    expect(salida).toContain('[CEDULA_FISICA]');
    expect(salida).toContain('[TELEFONO]');
    expect(salida).not.toContain('1-0987-0654');
    expect(salida).not.toContain('70112233');
  });

  test('Maneja valores nulos, no textuales, objetos anidados y referencias circulares', () => {
    expect(enmascararPii(null)).toBe('');
    expect(enmascararPii(undefined)).toBe('');
    expect(enmascararPii('')).toBe('');
    expect(enmascararPii(12345)).toBe('12345');

    const fecha = new Date('2026-11-26T12:00:00Z');
    const obj = {
      usuario: 'Maria Lopez',
      contacto: { correo: 'maria@solon.test', telefonos: ['6011-2233', '50640001234'] },
      comercioJuridico: '3-101-684210',
      monto: 350000,
      fecha,
      nulo: null,
    };
    obj.self = obj;

    const limpio = enmascararObjetoPii(obj, { nombreUsuario: 'Maria Lopez' });
    expect(limpio.usuario).toBe('[NOMBRE]');
    expect(limpio.contacto.correo).toBe('[EMAIL]');
    expect(limpio.contacto.telefonos).toEqual(['[TELEFONO]', '[TELEFONO]']);
    expect(limpio.comercioJuridico).toBe('3-101-684210');
    expect(limpio.monto).toBe(350000);
    expect(limpio.fecha).toBe(fecha);
    expect(limpio.nulo).toBeNull();
    expect(limpio.self).toBe('[CIRCULAR]');
  });
});
