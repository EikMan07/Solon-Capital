'use strict';

const { registroSchema, loginSchema } = require('../../src/schemas/authSchemas');
const {
  actualizarPerfilSchema,
  crearDeudaSchema,
  actualizarDeudaSchema,
  idParamSchema,
} = require('../../src/schemas/perfilSchemas');
const { calcularAnalisisSchema } = require('../../src/schemas/analisisSchemas');

describe('Zod .strict() Schemas - Validacion en borde HTTP y anti-mass-assignment', () => {
  test('registroSchema exige consentimiento_aceptado=true, 8..72 bytes UTF-8 y rechaza campos extra', () => {
    const ok = registroSchema.safeParse({
      nombre: 'Deudor Demo',
      email: 'DEUDOR@solon.test',
      password: 'ClaveSegura2026!',
      consentimiento_aceptado: true,
    });
    expect(ok.success).toBe(true);
    expect(ok.data.email).toBe('deudor@solon.test');
    expect(ok.data.version_documento).toBe('v1.0');

    // Mass assignment: intentar inyectar rol='administrador'
    const massAssignment = registroSchema.safeParse({
      nombre: 'Atacante',
      email: 'atacante@solon.test',
      password: 'ClaveSegura2026!',
      consentimiento_aceptado: true,
      rol: 'administrador',
    });
    expect(massAssignment.success).toBe(false);

    // Consentimiento false o ausente
    const sinConsentimiento = registroSchema.safeParse({
      nombre: 'Deudor Demo',
      email: 'deudor@solon.test',
      password: 'ClaveSegura2026!',
      consentimiento_aceptado: false,
    });
    expect(sinConsentimiento.success).toBe(false);

    // Password de 20 emojis = 80 bytes UTF-8 (> 72 bytes aunque length === 20)
    const passwordMultiByte = '🔐'.repeat(20);
    expect(passwordMultiByte.length).toBeLessThan(72);
    expect(Buffer.byteLength(passwordMultiByte, 'utf8')).toBe(80);
    const fallaBytes = registroSchema.safeParse({
      nombre: 'Deudor Demo',
      email: 'deudor@solon.test',
      password: passwordMultiByte,
      consentimiento_aceptado: true,
    });
    expect(fallaBytes.success).toBe(false);

    // Password muy corta (< 8 bytes)
    const fallaCorta = registroSchema.safeParse({
      nombre: 'Deudor Demo',
      email: 'deudor@solon.test',
      password: 'Abc123',
      consentimiento_aceptado: true,
    });
    expect(fallaCorta.success).toBe(false);
  });

  test('loginSchema valida limites de bytes y rechaza campos extra', () => {
    expect(
      loginSchema.safeParse({ email: 'user@solon.test', password: 'ClaveSegura2026!' }).success
    ).toBe(true);
    expect(
      loginSchema.safeParse({ email: 'user@solon.test', password: 'a'.repeat(73) }).success
    ).toBe(false);
    expect(
      loginSchema.safeParse({ email: 'user@solon.test', password: 'ClaveSegura2026!', token_version: 9 }).success
    ).toBe(false);
  });

  test('perfilSchemas y idParamSchema validan rangos y previenen mass assignment', () => {
    expect(actualizarPerfilSchema.safeParse({}).success).toBe(false);
    expect(
      actualizarPerfilSchema.safeParse({ ingreso_neto_mensual: 800000, gastos_fijos_mensuales: 0 }).success
    ).toBe(true);
    expect(actualizarPerfilSchema.safeParse({ ingreso_neto_mensual: 0 }).success).toBe(false);

    expect(
      crearDeudaSchema.safeParse({ descripcion: 'Tarjeta A', cuota_mensual: 50000, moneda: 'CRC' }).success
    ).toBe(true);
    expect(
      crearDeudaSchema.safeParse({ descripcion: 'Tarjeta A', cuota_mensual: 50000, moneda: 'CRC', usuario_id: 99 })
        .success
    ).toBe(false);

    expect(actualizarDeudaSchema.safeParse({}).success).toBe(false);
    expect(actualizarDeudaSchema.safeParse({ activa: false }).success).toBe(true);

    const paramOk = idParamSchema.safeParse({ id: '42' });
    expect(paramOk.success).toBe(true);
    expect(paramOk.data.id).toBe(42);
    expect(idParamSchema.safeParse({ id: '-5' }).success).toBe(false);
  });

  test('calcularAnalisisSchema valida prima < precio_contado, anti-falsy 0 y tasa escalonada', () => {
    // Prima = 0 y tasa = 0 validos (anti-falsy 0)
    const ceroValido = calcularAnalisisSchema.safeParse({
      nombre_producto: 'Laptop Demo',
      comercio_nombre: 'ExtremeTech CR',
      cedula_juridica: '3-101-684210',
      moneda: 'CRC',
      precio_contado: 240000,
      prima: 0,
      cuota: 20000,
      periodicidad: 'mensual',
      plazo_meses: 12,
      tasa_anual_nominal: 0,
      tiene_tasa_escalonada: false,
    });
    expect(ceroValido.success).toBe(true);
    expect(ceroValido.data.prima).toBe(0);
    expect(ceroValido.data.tasa_anual_nominal).toBe(0);

    // Prima >= precio_contado debe fallar
    const primaInvalida = calcularAnalisisSchema.safeParse({
      nombre_producto: 'Laptop Demo',
      moneda: 'CRC',
      precio_contado: 240000,
      prima: 240000,
      cuota: 20000,
      periodicidad: 'mensual',
      plazo_meses: 12,
    });
    expect(primaInvalida.success).toBe(false);

    // Tasa escalonada incoherente debe fallar
    const escalonadaIncompleta = calcularAnalisisSchema.safeParse({
      nombre_producto: 'Refrigeradora',
      moneda: 'CRC',
      precio_contado: 500000,
      prima: 50000,
      cuota: 26500,
      periodicidad: 'mensual',
      plazo_meses: 24,
      tiene_tasa_escalonada: true,
      tasa_escalonada_anual: 38,
      mes_inicio_escalonada: 24, // debe ser < plazo_meses
    });
    expect(escalonadaIncompleta.success).toBe(false);

    // Tasa escalonada valida
    const escalonadaOk = calcularAnalisisSchema.safeParse({
      nombre_producto: 'Refrigeradora',
      moneda: 'CRC',
      precio_contado: 1000000,
      prima: 0,
      cuota: 33214.31,
      periodicidad: 'mensual',
      plazo_meses: 36,
      tasa_anual_nominal: 12,
      tiene_tasa_escalonada: true,
      tasa_escalonada_anual: 38,
      mes_inicio_escalonada: 7,
    });
    expect(escalonadaOk.success).toBe(true);
  });
});
