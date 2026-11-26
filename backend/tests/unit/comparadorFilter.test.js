'use strict';

const {
  esUrlPublicaHttpsValida,
  extraerUrlsDeExecutedTools,
  filtrarResultadosVerificados,
  esRegistroCatalogoDesactualizado,
  compararPreciosComercios,
} = require('../../src/services/ia/comparadorComerciosAgent');

describe('comparadorComerciosAgent - Anti-SSRF, interseccion executed_tools y respaldo SQL', () => {
  test('esUrlPublicaHttpsValida acepta HTTPS publicos y rechaza HTTP, localhost e IPs privadas', () => {
    expect(esUrlPublicaHttpsValida('https://www.tiendamonge.com/linea-blanca/refri')).toBe(true);
    expect(esUrlPublicaHttpsValida('https://extremetechcr.com/tienda/laptops')).toBe(true);

    // Entradas invalidas y esquemas inseguros
    expect(esUrlPublicaHttpsValida(null)).toBe(false);
    expect(esUrlPublicaHttpsValida('')).toBe(false);
    expect(esUrlPublicaHttpsValida('no-es-url')).toBe(false);
    expect(esUrlPublicaHttpsValida('http://www.tiendamonge.com/refri')).toBe(false);
    expect(esUrlPublicaHttpsValida('https://usuario:clave@www.tiendamonge.com/a')).toBe(false);

    // Localhost y dominios internos
    expect(esUrlPublicaHttpsValida('https://localhost/api')).toBe(false);
    expect(esUrlPublicaHttpsValida('https://app.localhost/api')).toBe(false);
    expect(esUrlPublicaHttpsValida('https://servicio.local/api')).toBe(false);
    expect(esUrlPublicaHttpsValida('https://db.internal/api')).toBe(false);
    expect(esUrlPublicaHttpsValida('https://intranet/api')).toBe(false);

    // Rangos IPv4 privados / metadata / reservados e IPv6
    expect(esUrlPublicaHttpsValida('https://127.0.0.1/admin')).toBe(false);
    expect(esUrlPublicaHttpsValida('https://10.0.0.1/admin')).toBe(false);
    expect(esUrlPublicaHttpsValida('https://192.168.1.5/admin')).toBe(false);
    expect(esUrlPublicaHttpsValida('https://172.16.0.1/admin')).toBe(false);
    expect(esUrlPublicaHttpsValida('https://169.254.169.254/latest/meta-data/')).toBe(false);
    expect(esUrlPublicaHttpsValida('https://100.64.0.1/admin')).toBe(false);
    expect(esUrlPublicaHttpsValida('https://0.0.0.0/admin')).toBe(false);
    expect(esUrlPublicaHttpsValida('https://224.0.0.1/admin')).toBe(false);
    expect(esUrlPublicaHttpsValida('https://999.1.1.1/admin')).toBe(false);
    expect(esUrlPublicaHttpsValida('https://8.8.8.8/dns')).toBe(true);
    expect(esUrlPublicaHttpsValida('https://[::1]/admin')).toBe(false);
  });

  test('extraerUrlsDeExecutedTools recolecta URLs HTTPS publicas sin duplicados ni SSRF', () => {
    expect(extraerUrlsDeExecutedTools(null).size).toBe(0);

    const nodoCircular = { nota: 'Referencia https://www.gollo.com/celulares.' };
    nodoCircular.self = nodoCircular;

    const executedTools = [
      {
        type: 'search',
        output: 'Resultado en https://www.tiendamonge.com/tv y local https://127.0.0.1/x e http://inseguro.com/y',
        results: [nodoCircular, { url: 'https://cr.siman.com/tv' }, 42],
      },
    ];

    const urls = extraerUrlsDeExecutedTools(executedTools);
    expect(urls.has('https://www.tiendamonge.com/tv')).toBe(true);
    expect(urls.has('https://www.gollo.com/celulares')).toBe(true);
    expect(urls.has('https://cr.siman.com/tv')).toBe(true);
    expect(urls.has('https://127.0.0.1/x')).toBe(false);
    expect(urls.has('http://inseguro.com/y')).toBe(false);
  });

  test('filtrarResultadosVerificados descarta URLs inventadas y valida formato/duplicados', () => {
    expect(filtrarResultadosVerificados(null, new Set())).toEqual([]);

    const urlsPermitidas = ['https://www.tiendamonge.com/a', 'https://www.gollo.com/b'];
    const itemsModelo = [
      {
        comercio_nombre: 'Monge',
        precio_contado: 389900,
        moneda: 'CRC',
        url_fuente: 'https://www.tiendamonge.com/a',
      },
      {
        comercio_nombre: 'Monge Duplicado',
        precio_contado: 385000,
        moneda: 'CRC',
        url_fuente: 'https://www.tiendamonge.com/a',
      },
      {
        comercio_nombre: 'Tienda Inventada Alucinada',
        precio_contado: 199000,
        moneda: 'CRC',
        url_fuente: 'https://tienda-inventada-no-en-tools.cr/oferta',
      },
      {
        comercio_nombre: 'Gollo Precio Cero',
        precio_contado: 0,
        moneda: 'CRC',
        url_fuente: 'https://www.gollo.com/b',
      },
      null,
      {
        comercio_nombre: 'Gollo',
        precio_contado: 399000,
        moneda: 'CRC',
        url_fuente: 'https://www.gollo.com/b',
      },
    ];

    const filtrados = filtrarResultadosVerificados(itemsModelo, urlsPermitidas);
    expect(filtrados).toHaveLength(2);
    expect(filtrados[0].origen).toBe('busqueda_web');
    expect(filtrados[0].catalogo_id).toBeNull();
    expect(filtrados[0].dato_por_validar).toBe(false);
    expect(filtrados.map((x) => x.url_fuente)).toEqual([
      'https://www.tiendamonge.com/a',
      'https://www.gollo.com/b',
    ]);
  });

  test('filtrarResultadosVerificados limita a maximo 5 resultados', () => {
    const urls = Array.from({ length: 6 }, (_, i) => `https://tienda${i}.co.cr/prod`);
    const items = urls.map((u, i) => ({
      comercio_nombre: `Comercio ${i}`,
      precio_contado: 100000 + i,
      moneda: 'CRC',
      url_fuente: u,
    }));
    expect(filtrarResultadosVerificados(items, new Set(urls))).toHaveLength(5);
  });

  test('esRegistroCatalogoDesactualizado marca true cuando supera 30 dias', () => {
    const ref = new Date('2026-11-26T12:00:00Z');
    const hace15Dias = new Date('2026-11-11T12:00:00Z');
    const hace30Dias = new Date('2026-10-27T12:00:00Z');
    const hace31Dias = new Date('2026-10-26T11:00:00Z');

    expect(esRegistroCatalogoDesactualizado(null, ref)).toBe(true);
    expect(esRegistroCatalogoDesactualizado('fecha-invalida', ref)).toBe(true);
    expect(esRegistroCatalogoDesactualizado(hace15Dias, ref)).toBe(false);
    expect(esRegistroCatalogoDesactualizado(hace30Dias, ref)).toBe(false);
    expect(esRegistroCatalogoDesactualizado(hace31Dias, ref)).toBe(true);
  });

  test('compararPreciosComercios usa busqueda verificada o degrada a catalogo_precios_referenciales', async () => {
    const mockCatalogo = {
      findAll: jest.fn().mockResolvedValue([
        {
          id: 7,
          precio_contado: '315000.00',
          moneda: 'CRC',
          url_fuente: 'https://extremetechcr.com/tienda/laptops',
          verificado_en: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000),
          comercio: { nombre_comercial: 'ExtremeTech CR' },
        },
        {
          id: 8,
          precio_contado: '324000.00',
          moneda: 'CRC',
          url_fuente: 'https://www.intelec.co.cr/computadoras/portatiles',
          verificado_en: new Date(),
          comercio: { nombre_comercial: 'Intelec Costa Rica' },
        },
      ]),
    };

    // Caso 1: busqueda web verificada
    const mockBusquedaOk = jest.fn().mockResolvedValue({
      datos: {
        resultados: [
          {
            comercio_nombre: 'ExtremeTech CR',
            precio_contado: 315000,
            moneda: 'CRC',
            url_fuente: 'https://extremetechcr.com/tienda/laptops',
          },
          {
            comercio_nombre: 'Falsa Alucinada',
            precio_contado: 150000,
            moneda: 'CRC',
            url_fuente: 'https://inventada.com/x',
          },
        ],
      },
      executedTools: [{ url: 'https://extremetechcr.com/tienda/laptops' }],
    });

    const resWeb = await compararPreciosComercios({
      usuarioId: 1,
      nombreProducto: 'Laptop Lenovo IdeaPad',
      moneda: 'CRC',
      modelos: {
        ejecutarAgenteBusqueda: mockBusquedaOk,
        CatalogoPrecioReferencial: mockCatalogo,
      },
    });
    expect(resWeb.fuente).toBe('busqueda_web');
    expect(resWeb.degradado).toBe(false);
    expect(resWeb.resultados).toHaveLength(1);
    expect(mockCatalogo.findAll).not.toHaveBeenCalled();

    // Caso 2: Groq falla (HTTP 429 / error) -> respaldo catalogo_sql con dato_por_validar segun antiguedad > 30 dias
    const mockBusqueda429 = jest.fn().mockRejectedValue(Object.assign(new Error('429'), { status: 429 }));
    const resSql = await compararPreciosComercios({
      usuarioId: 1,
      nombreProducto: 'Laptop Lenovo',
      categoria: 'Computo',
      moneda: 'CRC',
      modelos: {
        ejecutarAgenteBusqueda: mockBusqueda429,
        CatalogoPrecioReferencial: mockCatalogo,
      },
    });
    expect(resSql.fuente).toBe('catalogo_sql');
    expect(resSql.degradado).toBe(true);
    expect(resSql.resultados).toHaveLength(2);
    expect(resSql.resultados[0].dato_por_validar).toBe(true);
    expect(resSql.resultados[1].dato_por_validar).toBe(false);
  });
});
