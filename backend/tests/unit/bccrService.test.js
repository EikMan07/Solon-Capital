'use strict';

const envConfig = require('../../src/config/env');
const { TipoCambio } = require('../../src/models');
const bccrService = require('../../src/services/bccrService');

describe('bccrService — cabeceras nube, timeout 8s y respaldos en cascada', () => {
  const fetchOriginal = global.fetch;

  afterEach(() => {
    global.fetch = fetchOriginal;
    jest.restoreAllMocks();
  });

  test('Expone timeout de 8000 ms y cabeceras HTTP estandar con User-Agent oficial', () => {
    expect(bccrService.TIMEOUT_BCCR_MS).toBe(8000);
    expect(bccrService.CABECERAS_HTTP_EXTERNAS).toEqual({
      Accept: 'application/json',
      'User-Agent': 'SolonCapital/1.0 (+https://solon-capital.vercel.app)',
    });
  });

  test('Sincroniza desde BCCR SDDE enviando cabeceras oficiales y guarda fuente BCCR', async () => {
    jest.spyOn(envConfig, 'getEnv').mockReturnValue({ BCCR_TOKEN: 'credencial-ficticia-bccr' });
    const llamadas = [];

    global.fetch = jest.fn(async (url, opciones) => {
      llamadas.push({ url, headers: opciones.headers });
      const esCompra = String(url).includes('/317/');
      return {
        ok: true,
        status: 200,
        json: async () => ({
          estado: true,
          datos: [
            {
              series: [
                {
                  fecha: '2026-12-07',
                  valorDatoPorPeriodo: esCompra ? 438.12 : 445.26,
                },
              ],
            },
          ],
        }),
      };
    });

    const spyUpsert = jest.spyOn(TipoCambio, 'upsert').mockResolvedValue([{}, true]);
    jest.spyOn(TipoCambio, 'findOne').mockResolvedValue({
      fecha: '2026-12-07',
      compra_usd: 438.12,
      venta_usd: 445.26,
      fuente: 'BCCR',
    });

    const resultado = await bccrService.sincronizarTipoCambioDiario(new Date('2026-12-07T15:00:00Z'));

    expect(llamadas).toHaveLength(2);
    for (const call of llamadas) {
      expect(call.headers.Accept).toBe('application/json');
      expect(call.headers['User-Agent']).toBe('SolonCapital/1.0 (+https://solon-capital.vercel.app)');
      expect(call.headers.Authorization).toBe('Bearer credencial-ficticia-bccr');
    }
    expect(spyUpsert).toHaveBeenCalledWith({
      fecha: '2026-12-07',
      compra_usd: 438.12,
      venta_usd: 445.26,
      fuente: 'BCCR',
    });
    expect(resultado.fuente).toBe('BCCR');
  });

  test('Salta inmediatamente a Hacienda (HACIENDA_BCCR) cuando BCCR_TOKEN esta vacio o BCCR responde 403', async () => {
    jest.spyOn(envConfig, 'getEnv').mockReturnValue({ BCCR_TOKEN: '' });

    global.fetch = jest.fn(async (url, opciones) => {
      expect(url).toBe('https://api.hacienda.go.cr/indicadores/tc/dolar');
      expect(opciones.headers['User-Agent']).toBe('SolonCapital/1.0 (+https://solon-capital.vercel.app)');
      return {
        ok: true,
        status: 200,
        json: async () => ({
          compra: { fecha: '2026-12-07', valor: 438.12 },
          venta: { fecha: '2026-12-07', valor: 445.26 },
        }),
      };
    });

    const spyUpsert = jest.spyOn(TipoCambio, 'upsert').mockResolvedValue([{}, true]);
    jest.spyOn(TipoCambio, 'findOne').mockResolvedValue({
      fecha: '2026-12-07',
      compra_usd: 438.12,
      venta_usd: 445.26,
      fuente: 'HACIENDA_BCCR',
    });

    const resultado = await bccrService.sincronizarTipoCambioDiario(new Date('2026-12-07T15:00:00Z'));

    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(spyUpsert).toHaveBeenCalledWith({
      fecha: '2026-12-07',
      compra_usd: 438.12,
      venta_usd: 445.26,
      fuente: 'HACIENDA_BCCR',
    });
    expect(resultado.fuente).toBe('HACIENDA_BCCR');
  });

  test('Usa tercer respaldo open.er-api.com (RESPALDO_REFERENCIAL) cuando fallan BCCR y Hacienda', async () => {
    jest.spyOn(envConfig, 'getEnv').mockReturnValue({ BCCR_TOKEN: 'credencial-ficticia-bccr' });

    global.fetch = jest.fn(async (url, opciones) => {
      expect(opciones.headers['User-Agent']).toBe('SolonCapital/1.0 (+https://solon-capital.vercel.app)');
      if (String(url).includes('apim.bccr.fi.cr')) {
        return { ok: false, status: 403, json: async () => ({}) };
      }
      if (String(url).includes('api.hacienda.go.cr')) {
        const abortErr = new Error('timeout');
        abortErr.name = 'AbortError';
        throw abortErr;
      }
      if (String(url) === 'https://open.er-api.com/v6/latest/USD') {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            result: 'success',
            rates: { CRC: 500 },
          }),
        };
      }
      throw new Error(`URL inesperada: ${url}`);
    });

    const spyUpsert = jest.spyOn(TipoCambio, 'upsert').mockResolvedValue([{}, true]);
    jest.spyOn(TipoCambio, 'findOne').mockResolvedValue({
      fecha: '2026-12-07',
      compra_usd: 494,
      venta_usd: 500,
      fuente: 'RESPALDO_REFERENCIAL',
    });

    const resultado = await bccrService.sincronizarTipoCambioDiario(new Date('2026-12-07T15:00:00Z'));

    expect(spyUpsert).toHaveBeenCalledWith({
      fecha: '2026-12-07',
      compra_usd: 494,
      venta_usd: 500,
      fuente: 'RESPALDO_REFERENCIAL',
    });
    expect(resultado.fuente).toBe('RESPALDO_REFERENCIAL');
  });

  test('Retorna ultimo registro vigente <= 72 h si fallan las 3 fuentes externas sin lanzar 503', async () => {
    jest.spyOn(envConfig, 'getEnv').mockReturnValue({ BCCR_TOKEN: 'credencial-ficticia-bccr' });
    global.fetch = jest.fn(async () => {
      throw new Error('network error');
    });

    const ahora = new Date('2026-12-07T15:00:00Z');
    const registroVigente = {
      fecha: '2026-12-06',
      compra_usd: 438.12,
      venta_usd: 445.26,
      fuente: 'BCCR',
      updated_at: new Date('2026-12-06T15:00:00Z'),
    };
    const spyUpsert = jest.spyOn(TipoCambio, 'upsert');
    jest.spyOn(TipoCambio, 'findOne').mockResolvedValue(registroVigente);

    const resultado = await bccrService.sincronizarTipoCambioDiario(ahora);

    expect(resultado).toBe(registroVigente);
    expect(spyUpsert).not.toHaveBeenCalled();
  });

  test('Lanza 503 TIPO_CAMBIO_SYNC_FALLIDA si fallan las 3 fuentes y el respaldo local supera 72 h (sin filtrar secretos)', async () => {
    const secretoFicticio = 'secreto-interno-no-exponer-xyz';
    jest.spyOn(envConfig, 'getEnv').mockReturnValue({ BCCR_TOKEN: secretoFicticio });
    global.fetch = jest.fn(async () => ({ ok: false, status: 503, json: async () => ({}) }));

    const ahora = new Date('2026-12-07T15:00:00Z');
    jest.spyOn(TipoCambio, 'findOne').mockResolvedValue({
      fecha: '2026-12-01',
      compra_usd: 438.12,
      venta_usd: 445.26,
      fuente: 'BCCR',
      updated_at: new Date('2026-12-01T15:00:00Z'),
    });

    let errorCapturado = null;
    try {
      await bccrService.sincronizarTipoCambioDiario(ahora);
    } catch (err) {
      errorCapturado = err;
    }

    expect(errorCapturado).not.toBeNull();
    expect(errorCapturado.statusCode).toBe(503);
    expect(errorCapturado.code).toBe('TIPO_CAMBIO_SYNC_FALLIDA');
    expect(errorCapturado.message).not.toContain(secretoFicticio);
  });
});
