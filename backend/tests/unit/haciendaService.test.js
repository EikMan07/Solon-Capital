'use strict';

const { Op } = require('sequelize');
const { ComercioConocido } = require('../../src/models');
const haciendaService = require('../../src/services/haciendaService');

describe('haciendaService — validacion tributaria CR, cache TTL 7 dias y degradacion controlada', () => {
  const fetchOriginal = global.fetch;

  afterEach(() => {
    global.fetch = fetchOriginal;
    jest.restoreAllMocks();
  });

  test('Funciones puras: compactarCedulaJuridica, formatearCedulaJuridica y mapearEstadoTributario', () => {
    expect(haciendaService.compactarCedulaJuridica('3-101-123456')).toBe('3101123456');
    expect(haciendaService.compactarCedulaJuridica('3101123456')).toBe('3101123456');
    expect(haciendaService.compactarCedulaJuridica('1-1234-5678')).toBeNull();
    expect(haciendaService.compactarCedulaJuridica('')).toBeNull();
    expect(haciendaService.compactarCedulaJuridica(null)).toBeNull();

    expect(haciendaService.formatearCedulaJuridica('3101123456')).toBe('3-101-123456');
    expect(haciendaService.formatearCedulaJuridica('1-1234-5678')).toBeNull();

    expect(haciendaService.mapearEstadoTributario('Inscrito')).toBe('verificado');
    expect(haciendaService.mapearEstadoTributario('Activo')).toBe('verificado');
    expect(haciendaService.mapearEstadoTributario('Inactivo')).toBe('inactivo');
    expect(haciendaService.mapearEstadoTributario('Cancelado')).toBe('inactivo');
    expect(haciendaService.mapearEstadoTributario('Suspendido')).toBe('inactivo');
    expect(haciendaService.mapearEstadoTributario('Moroso')).toBe('inactivo');
    expect(haciendaService.mapearEstadoTributario('Desinscrito')).toBe('inactivo');
    expect(haciendaService.mapearEstadoTributario('En tramite')).toBe('dato_por_validar');
    expect(haciendaService.mapearEstadoTributario(null)).toBe('dato_por_validar');
  });

  test('Consulta HTTP 200 en Hacienda (/fe/ae), parsea estado/actividad y crea registro en comercios_conocidos', async () => {
    jest.spyOn(ComercioConocido, 'findOne').mockResolvedValue(null);
    const comercioCreado = {
      id: 42,
      nombre_comercial: 'Electrodomesticos del Este',
      razon_social: 'ELECTRODOMESTICOS DEL ESTE S.A.',
      identificacion_tributaria: '3-101-123456',
      estado_tributario: 'Inscrito',
      actividad_economica: 'Venta al por menor de electrodomesticos',
    };
    const spyCreate = jest.spyOn(ComercioConocido, 'create').mockResolvedValue(comercioCreado);

    global.fetch = jest.fn(async (url, opciones) => {
      expect(url).toBe('https://api.hacienda.go.cr/fe/ae?identificacion=3101123456');
      expect(opciones.method).toBe('GET');
      expect(opciones.headers).toEqual({ Accept: 'application/json' });
      expect(opciones.signal).toBeDefined();
      return {
        ok: true,
        status: 200,
        json: async () => ({
          nombre: 'ELECTRODOMESTICOS DEL ESTE S.A.',
          situacion: { estado: 'Inscrito' },
          actividades: [{ descripcion: 'Venta al por menor de electrodomesticos' }],
        }),
      };
    });

    const resultado = await haciendaService.validarComercioTributario({
      cedulaJuridica: '3-101-123456',
      comercioNombre: 'Electrodomesticos del Este',
    });

    expect(ComercioConocido.findOne).toHaveBeenCalledWith({
      where: {
        identificacion_tributaria: {
          [Op.in]: ['3-101-123456', '3101123456'],
        },
      },
    });
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(spyCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        nombre_comercial: 'Electrodomesticos del Este',
        razon_social: 'ELECTRODOMESTICOS DEL ESTE S.A.',
        identificacion_tributaria: '3-101-123456',
        estado_tributario: 'Inscrito',
        actividad_economica: 'Venta al por menor de electrodomesticos',
        ultima_consulta_hacienda: expect.any(Date),
      })
    );
    expect(resultado).toEqual({
      comercio_id: 42,
      estado_validacion_tributaria: 'verificado',
      comercio: comercioCreado,
    });
  });

  test('Reutiliza cache vigente dentro de TTL (<= 7 dias) por cedula o nombre sin llamar a fetch', async () => {
    const haceDosDias = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
    const cachePorCedula = {
      id: 10,
      identificacion_tributaria: '3-101-654321',
      estado_tributario: 'Inscrito',
      ultima_consulta_hacienda: haceDosDias,
    };

    jest.spyOn(ComercioConocido, 'findOne').mockResolvedValueOnce(cachePorCedula);
    global.fetch = jest.fn();

    const resCedula = await haciendaService.validarComercioTributario({
      cedulaJuridica: '3101654321',
    });
    expect(global.fetch).not.toHaveBeenCalled();
    expect(resCedula).toEqual({
      comercio_id: 10,
      estado_validacion_tributaria: 'verificado',
      comercio: cachePorCedula,
    });

    const cachePorNombre = {
      id: 11,
      nombre_comercial: 'Importadora Central CR',
      identificacion_tributaria: '3-102-777888',
      estado_tributario: 'Desinscrito',
      ultima_consulta_hacienda: haceDosDias,
    };
    jest.spyOn(ComercioConocido, 'findOne').mockResolvedValueOnce(cachePorNombre);

    const resNombre = await haciendaService.validarComercioTributario({
      comercioNombre: '  Importadora Central  ',
    });
    expect(global.fetch).not.toHaveBeenCalled();
    expect(resNombre).toEqual({
      comercio_id: 11,
      estado_validacion_tributaria: 'inactivo',
      comercio: cachePorNombre,
    });
  });

  test('Expiracion de cache (> 7 dias) fuerza nueva consulta en Hacienda y actualiza registro existente', async () => {
    const haceOchoDias = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000);
    const registroExpirado = {
      id: 25,
      nombre_comercial: 'Almacen Prueba CR',
      razon_social: 'ALMACEN VIEJO S.A.',
      identificacion_tributaria: '3-101-998877',
      estado_tributario: 'Inscrito',
      actividad_economica: 'Comercio general',
      ultima_consulta_hacienda: haceOchoDias,
      save: jest.fn().mockResolvedValue(undefined),
    };

    jest.spyOn(ComercioConocido, 'findOne').mockResolvedValue(registroExpirado);
    global.fetch = jest.fn(async (url) => {
      expect(url).toBe('https://api.hacienda.go.cr/fe/ae?identificacion=3101998877');
      return {
        ok: true,
        status: 200,
        json: async () => ({
          nombre: 'ALMACEN RENOVADO S.A.',
          estado: 'Cancelado',
          actividades: [],
        }),
      };
    });

    const res = await haciendaService.validarComercioTributario({
      comercioNombre: 'Almacen Prueba CR',
    });

    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(registroExpirado.save).toHaveBeenCalledTimes(1);
    expect(registroExpirado.razon_social).toBe('ALMACEN RENOVADO S.A.');
    expect(registroExpirado.estado_tributario).toBe('Cancelado');
    expect(registroExpirado.actividad_economica).toBeNull();
    expect(registroExpirado.ultima_consulta_hacienda).toBeInstanceOf(Date);
    expect(res).toEqual({
      comercio_id: 25,
      estado_validacion_tributaria: 'inactivo',
      comercio: registroExpirado,
    });
  });

  test('Degrada a dato_por_validar ante 404, 500, timeout AbortError, JSON incompleto o cedula invalida', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.spyOn(ComercioConocido, 'findOne').mockResolvedValue(null);

    // 1. Cedula juridica invalida (fisica) o ausente sin cache -> no invoca fetch
    global.fetch = jest.fn();
    const resInvalida = await haciendaService.validarComercioTributario({
      cedulaJuridica: '1-1234-5678',
      comercioNombre: 'A',
    });
    expect(resInvalida).toEqual({
      comercio_id: null,
      estado_validacion_tributaria: 'dato_por_validar',
      comercio: null,
    });
    expect(global.fetch).not.toHaveBeenCalled();

    // 2. HTTP 404 (comercio no encontrado) y HTTP 500
    for (const status of [404, 500]) {
      global.fetch = jest.fn(async () => ({
        ok: false,
        status,
        json: async () => ({}),
      }));
      const resHttp = await haciendaService.validarComercioTributario({
        cedulaJuridica: '3-101-111222',
      });
      expect(resHttp).toEqual({
        comercio_id: null,
        estado_validacion_tributaria: 'dato_por_validar',
        comercio: null,
      });
    }

    // 3. HTTP 200 sin estado tributario interpretable
    global.fetch = jest.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ nombre: 'Comercio Sin Estado' }),
    }));
    const resSinEstado = await haciendaService.validarComercioTributario({
      cedulaJuridica: '3-101-111223',
    });
    expect(resSinEstado.estado_validacion_tributaria).toBe('dato_por_validar');

    // 4. Timeout AbortError enmascarado en log sin filtrar PII
    const abortErr = new Error('The operation was aborted for correo@solon.test y 1-1234-5678');
    abortErr.name = 'AbortError';
    global.fetch = jest.fn(async () => {
      throw abortErr;
    });

    const registroExpirado = {
      id: 99,
      identificacion_tributaria: '3-101-333444',
      ultima_consulta_hacienda: null,
    };
    ComercioConocido.findOne.mockResolvedValueOnce(registroExpirado);

    const resTimeout = await haciendaService.validarComercioTributario({
      cedulaJuridica: '3-101-333444',
    });
    expect(resTimeout).toEqual({
      comercio_id: 99,
      estado_validacion_tributaria: 'dato_por_validar',
      comercio: registroExpirado,
    });
    expect(warnSpy).toHaveBeenCalledTimes(1);
    const logs = JSON.stringify(warnSpy.mock.calls);
    expect(logs).not.toContain('correo@solon.test');
    expect(logs).not.toContain('1-1234-5678');
  });
});
