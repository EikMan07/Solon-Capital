'use strict';

const {
  esIpPrivadaOReservada,
  esUrlPublicaHttpsValida,
  esUrlPublicaSegura,
  esDominioConocidoCr,
  esDominioNoComercialOExtranjero,
  esComercioDigitalCostaRica,
  normalizarTextoComparacion,
  normalizarUrlCanonica,
  normalizarUrlComparacion,
  detectarSoft404,
  esUrlListadoGenerico,
  detectarHtmlListadoGenerico,
  extraerTituloHtml,
  limpiarTituloProductoPrincipal,
  detectarCategoriaProducto,
  esAccesorioORepuesto,
  extraerPerfilProducto,
  productoTieneCodigoModelo,
  esUrlProductoParametricaOpaca,
  esRedirectorGoogleGenerico,
  extraerPrecioRichSnippetSerper,
  decodificarUrlBuscador,
  buscarConSerperCostaRica,
  buscarEnWebDirectaCostaRica,
  TIMEOUT_SERPER_MS,
  mapearConConcurrencia,
  segmentarHostnameComercioCr,
  resolverNombreComercioLimpio,
  convertirPrecioACrc,
  tiempoRestanteMs,
  CONCURRENCIA_VERIFICACION,
  PRESUPUESTO_TOTAL_BUSQUEDA_MS,
  PRESUPUESTO_CAPA2_MS,
  LIMITE_RESULTADOS_CORTE_TEMPRANO,
  TIMEOUT_BUSQUEDA_DIRECTA_MS,
  TIMEOUT_VERIFICACION_URL_MS,
  TIMEOUT_REINTENTO_URL_FRIO_MS,
  TIMEOUT_MIN_VERIFICACION_SIN_RESULTADOS_MS,
  sanitizarConsultaProducto,
  construirConsultasBusquedaCr,
  expandirConsultasSinonimoCr,
  detectarDisciplinaArtesMarciales,
  detectarProductoAgotado,
  esAccesorioArtesMarciales,
  esAccesorioVehiculo,
  extraerPrecioEtiquetadoVehiculo,
  esFichaVehiculoIndividualCr,
  inferirMarcaVehiculoCr,
  detectarModeloVehiculoCr,
  parsearNumeroPrecio,
  extraerPrecioContextualVehiculo,
  ordenarComparacionesPorPrecioEquivalente,
  extraerPrecioContadoSinCuotas,
  extraerDatosProductoDesdeHtml,
  extraerMetadatosHtml,
  extraerPrecioDeTexto,
  verificarEvidenciaRealEnPagina,
  construirEstrategiasBusqueda,
  evaluarCoincidenciaProducto,
  verificarUrlEnVivo,
  extraerEntradasDeExecutedTools,
  extraerUrlsDeExecutedTools,
  extraerCandidatosRescateDeExecutedTools,
  filtrarResultadosVerificados,
  deduplicarPorComercioYUrl,
  esRegistroCatalogoDesactualizado,
  CACHE_COMPARADOR_TTL_MS,
  CACHE_COMPARADOR_MAX_ENTRADAS,
  construirClaveCacheComparador,
  limpiarCacheComparador,
  compararPreciosComercios,
} = require('../../src/services/ia/comparadorComerciosAgent');
const groqClient = require('../../src/services/ia/groqClient');
const {
  formatearResumenEstructurado,
  limpiarElementoLista,
} = require('../../src/services/ia/saludFinancieraAgent');
const { BitacoraAgenteIa } = require('../../src/models');

function crearStreamHtml(htmlTexto) {
  const bytes = Buffer.from(htmlTexto, 'utf8');
  let leido = false;
  return {
    getReader() {
      return {
        async read() {
          if (leido) return { done: true, value: undefined };
          leido = true;
          return { done: false, value: bytes };
        },
        async cancel() {},
      };
    },
    async cancel() {},
  };
}

describe('comparadorComerciosAgent - Anti-SSRF, anti-404/soft-404, multi-consulta y Agente 6', () => {
  beforeEach(() => {
    limpiarCacheComparador();
    jest.spyOn(BitacoraAgenteIa, 'create').mockResolvedValue({});
  });

  afterEach(() => {
    limpiarCacheComparador();
    jest.restoreAllMocks();
  });

  test('esUrlPublicaHttpsValida y esIpPrivadaOReservada validan HTTPS publicos y bloquean IPs locales/privadas e IPv6', () => {
    expect(esUrlPublicaHttpsValida('https://www.unimart.com/collections/refrigeradoras')).toBe(true);
    expect(esUrlPublicaHttpsValida('https://extremetechcr.com/tienda/laptops')).toBe(true);
    expect(esUrlPublicaHttpsValida(null)).toBe(false);
    expect(esUrlPublicaHttpsValida('')).toBe(false);
    expect(esUrlPublicaHttpsValida('no-es-url')).toBe(false);
    expect(esUrlPublicaHttpsValida('http://www.unimart.com/refri')).toBe(false);
    expect(esUrlPublicaSegura('http://www.unimart.com/refri')).toBe(true);
    expect(esUrlPublicaHttpsValida('https://usuario:clave@www.unimart.com/a')).toBe(false);

    expect(esUrlPublicaHttpsValida('https://localhost/api')).toBe(false);
    expect(esUrlPublicaHttpsValida('https://app.localhost/api')).toBe(false);
    expect(esUrlPublicaHttpsValida('https://servicio.local/api')).toBe(false);
    expect(esUrlPublicaHttpsValida('https://db.internal/api')).toBe(false);
    expect(esUrlPublicaHttpsValida('https://intranet/api')).toBe(false);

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

    expect(esIpPrivadaOReservada('')).toBe(true);
    expect(esIpPrivadaOReservada('::1')).toBe(true);
    expect(esIpPrivadaOReservada('fe80::1')).toBe(true);
    expect(esIpPrivadaOReservada('fc00::1')).toBe(true);
    expect(esIpPrivadaOReservada('::ffff:127.0.0.1')).toBe(true);
    expect(esIpPrivadaOReservada('2606:4700:4700::1111')).toBe(false);
    expect(esIpPrivadaOReservada('not-an-ip')).toBe(true);

    expect(esDominioConocidoCr('https://www.walmart.co.cr/electronica')).toBe(true);
    expect(esDominioConocidoCr('https://tienda-desconocida.example/a')).toBe(false);
    expect(esDominioConocidoCr('invalida')).toBe(false);
  });

  test('detectarSoft404 y normalizarUrlCanonica identifican paginas inexistentes y limpian rastreo', () => {
    expect(detectarSoft404('')).toBe(false);
    expect(detectarSoft404('<html><body><h1>Refrigeradora Inverter 14 pies CRC 399,000</h1></body></html>')).toBe(false);
    expect(detectarSoft404('<h1>La página que buscas no ha sido encontrada</h1>')).toBe(true);
    expect(detectarSoft404('<div>Whoops, our bad... 404 Not Found</div>')).toBe(true);
    expect(detectarSoft404('<title>Error 404 - Producto no disponible</title>')).toBe(true);

    expect(
      normalizarUrlCanonica('https://www.unimart.com/collections/refrigeradoras/?utm_source=x&fbclid=1&precio=1#top')
    ).toBe('https://www.unimart.com/collections/refrigeradoras?precio=1');
  });

  test('verificarUrlEnVivo valida HTTP 200 y rechaza 404, 410, 500, soft-404, SSRF DNS/redirect y timeouts', async () => {
    const dnsPublico = jest.fn().mockResolvedValue([{ address: '104.16.10.20', family: 4 }]);
    const dnsPrivado = jest.fn().mockResolvedValue([{ address: '127.0.0.1', family: 4 }]);
    const dnsMeta = jest.fn().mockResolvedValue([{ address: '169.254.169.254', family: 4 }]);
    const dnsError = jest.fn().mockRejectedValue(new Error('ENOTFOUND'));

    // 1. 200 OK via ReadableStream acotado
    const fetchOk = jest.fn().mockResolvedValue({
      status: 200,
      body: crearStreamHtml('<html><title>Refrigeradora 14 pies</title><body>Disponible</body></html>'),
    });
    const resOk = await verificarUrlEnVivo('https://www.unimart.com/products/refrigeradora-samsung-rt38', {
      fetchImpl: fetchOk,
      lookupImpl: dnsPublico,
    });
    expect(resOk).toMatchObject({
      valida: true,
      status: 200,
      urlFinal: 'https://www.unimart.com/products/refrigeradora-samsung-rt38',
      motivo: 'ok',
      tituloHtml: 'Refrigeradora 14 pies',
      esCascaronSpaVacio: false,
      evidenciaHtmlExtraida: true,
    });

    // 2. 200 OK con respaldo .text() y URL IP directa publica
    const fetchText = jest.fn().mockResolvedValue({
      status: 200,
      text: async () => '<html><body>Producto disponible</body></html>',
    });
    const resIp = await verificarUrlEnVivo('https://8.8.8.8/prod', {
      fetchImpl: fetchText,
      lookupImpl: dnsPublico,
    });
    expect(resIp.valida).toBe(true);

    const resSinCuerpo = await verificarUrlEnVivo('https://www.unimart.com/vacio', {
      fetchImpl: jest.fn().mockResolvedValue({ status: 200 }),
      lookupImpl: dnsPublico,
    });
    expect(resSinCuerpo.valida).toBe(true);

    // 3. 404, 410, 500 rechazados
    for (const code of [404, 410, 500]) {
      const fetchErr = jest.fn().mockResolvedValue({ status: code, body: { cancel: jest.fn() } });
      const resCode = await verificarUrlEnVivo('https://www.unimart.com/no-existe', {
        fetchImpl: fetchErr,
        lookupImpl: dnsPublico,
      });
      expect(resCode.valida).toBe(false);
      expect(resCode.motivo).toBe(`http_${code}`);
    }

    // 4. Soft-404 rechazado aunque status sea 200
    const fetchSoft = jest.fn().mockResolvedValue({
      status: 200,
      body: crearStreamHtml('<html><body>Whoops, our bad... Page not found</body></html>'),
    });
    const resSoft = await verificarUrlEnVivo('https://almacen.coopelesca.com/refri', {
      fetchImpl: fetchSoft,
      lookupImpl: dnsPublico,
    });
    expect(resSoft.valida).toBe(false);
    expect(resSoft.motivo).toBe('soft_404');

    // 5. Anti-SSRF directo, DNS privado y error DNS
    expect((await verificarUrlEnVivo('https://127.0.0.1/x', { fetchImpl: fetchOk, lookupImpl: dnsPublico })).motivo).toBe('ssrf_url_invalida');
    expect((await verificarUrlEnVivo('https://rebind.ejemplo.com/x', { fetchImpl: fetchOk, lookupImpl: dnsPrivado })).motivo).toBe('ssrf_ip_privada');
    expect((await verificarUrlEnVivo('https://meta.ejemplo.com/x', { fetchImpl: fetchOk, lookupImpl: dnsMeta })).motivo).toBe('ssrf_ip_privada');
    expect((await verificarUrlEnVivo('https://noexiste.ejemplo.com/x', { fetchImpl: fetchOk, lookupImpl: dnsError })).motivo).toBe('dns_error');

    // 6. Redireccion 302 hacia localhost rechazada por SSRF; redireccion legitima aceptada
    const fetchRedirectSsrf = jest.fn().mockResolvedValue({
      status: 302,
      headers: new Map([['location', 'http://localhost:8080/admin']]),
      body: { cancel: jest.fn() },
    });
    const resRedirSsrf = await verificarUrlEnVivo('https://www.walmart.co.cr/redir', {
      fetchImpl: fetchRedirectSsrf,
      lookupImpl: dnsPublico,
    });
    expect(resRedirSsrf.valida).toBe(false);
    expect(resRedirSsrf.motivo).toBe('ssrf_url_invalida');

    const fetchRedirectOk = jest
      .fn()
      .mockResolvedValueOnce({
        status: 301,
        headers: new Map([['location', '/products/refrigeradora-samsung-rt38dg6224']]),
        body: { cancel: jest.fn() },
      })
      .mockResolvedValueOnce({
        status: 200,
        text: async () => '<html><body>Producto vigente</body></html>',
      });
    const resRedirOk = await verificarUrlEnVivo('https://www.unimart.com/refri-rt38', {
      fetchImpl: fetchRedirectOk,
      lookupImpl: dnsPublico,
    });
    expect(resRedirOk.valida).toBe(true);
    expect(resRedirOk.urlFinal).toBe('https://www.unimart.com/products/refrigeradora-samsung-rt38dg6224');

    // 7. HTTP sin TLS rechazado tras 200 OK y error de red/timeout manejado
    const resHttp = await verificarUrlEnVivo('http://www.unimart.com/prod', {
      fetchImpl: fetchText,
      lookupImpl: dnsPublico,
    });
    expect(resHttp.valida).toBe(false);
    expect(resHttp.motivo).toBe('protocolo_no_https');

    const fetchTimeout = jest.fn().mockRejectedValue(new Error('Aborted'));
    expect((await verificarUrlEnVivo('https://www.unimart.com/slow', { fetchImpl: fetchTimeout, lookupImpl: dnsPublico })).motivo).toBe('red_o_timeout');

    // 8. 403 WAF solo aceptado si permitirWaf403=true y dominio conocido CR
    const fetch403 = jest.fn().mockResolvedValue({ status: 403, body: { cancel: jest.fn() } });
    expect((await verificarUrlEnVivo('https://extremetechcr.com/producto/laptop-lenovo-ideapad', { fetchImpl: fetch403, lookupImpl: dnsPublico, permitirWaf403: true })).valida).toBe(true);
    expect((await verificarUrlEnVivo('https://extremetechcr.com/producto/laptop-lenovo-ideapad', { fetchImpl: fetch403, lookupImpl: dnsPublico, permitirWaf403: false })).valida).toBe(false);
    expect((await verificarUrlEnVivo('https://desconocido.com/x', { fetchImpl: fetch403, lookupImpl: dnsPublico, permitirWaf403: true })).valida).toBe(false);

    // 9. Redireccion sin location o superando maxSaltos rechazada
    const fetchMaxRedir = jest.fn().mockResolvedValue({
      status: 302,
      headers: new Map([['location', 'https://www.unimart.com/loop']]),
      body: { cancel: jest.fn() },
    });
    expect((await verificarUrlEnVivo('https://www.unimart.com/loop', { fetchImpl: fetchMaxRedir, lookupImpl: dnsPublico, maxSaltos: 1 })).motivo).toBe('redireccion_invalida');
  });

  test('extraerUrlsDeExecutedTools y filtrarResultadosVerificados conservan unicamente URLs literales publicas', () => {
    expect(extraerUrlsDeExecutedTools(null).size).toBe(0);
    expect(filtrarResultadosVerificados(null, new Set())).toEqual([]);

    const nodoCircular = { nota: 'Referencia https://www.gollo.com/celulares.' };
    nodoCircular.self = nodoCircular;
    const urls = extraerUrlsDeExecutedTools([
      {
        output: 'https://www.tiendamonge.com/tv y https://127.0.0.1/x e http://inseguro.com/y',
        results: [nodoCircular, { url: 'https://cr.siman.com/tv' }, 42],
      },
    ]);
    expect(urls.has('https://www.tiendamonge.com/tv')).toBe(true);
    expect(urls.has('https://www.gollo.com/celulares')).toBe(true);
    expect(urls.has('https://127.0.0.1/x')).toBe(false);

    const filtrados = filtrarResultadosVerificados(
      [
        { comercio_nombre: 'Walmart', precio_contado: 389900, moneda: 'CRC', url_fuente: 'https://www.walmart.co.cr/a' },
        { comercio_nombre: 'Alucinada', precio_contado: 150000, moneda: 'CRC', url_fuente: 'https://inventada.com/x' },
        { comercio_nombre: 'Cero', precio_contado: 0, moneda: 'CRC', url_fuente: 'https://www.gollo.com/b' },
        null,
      ],
      ['https://www.walmart.co.cr/a', 'https://www.gollo.com/b'],
      2
    );
    expect(filtrados).toHaveLength(1);

    const dedup = deduplicarPorComercioYUrl([
      { comercio_nombre: 'Unimart', precio_contado: 420000, moneda: 'CRC', url_fuente: 'https://www.unimart.com/a?utm_source=x' },
      { comercio_nombre: 'Unimart', precio_contado: 390000, moneda: 'CRC', url_fuente: 'https://www.unimart.com/a' },
      { comercio_nombre: 'Samsung CR', precio_contado: 448900, moneda: 'CRC', url_fuente: 'https://shop.samsung.com/cr/a' },
    ]);
    expect(dedup.map((d) => d.precio_contado)).toEqual([390000, 448900]);
  });

  test('esRegistroCatalogoDesactualizado marca true cuando supera 30 dias', () => {
    const ref = new Date('2026-11-26T12:00:00Z');
    expect(esRegistroCatalogoDesactualizado(null, ref)).toBe(true);
    expect(esRegistroCatalogoDesactualizado('fecha-invalida', ref)).toBe(true);
    expect(esRegistroCatalogoDesactualizado(new Date('2026-11-11T12:00:00Z'), ref)).toBe(false);
    expect(esRegistroCatalogoDesactualizado(new Date('2026-10-26T11:00:00Z'), ref)).toBe(true);
  });

  test('compararPreciosComercios consolida 3 consultas paralelas, descarta 404/soft-404, ordena y complementa con SQL verificado', async () => {
    const mockCatalogo = {
      findAll: jest.fn().mockResolvedValue([
        {
          id: 1,
          precio_contado: '389900.00',
          moneda: 'CRC',
          url_fuente: 'https://www.unimart.com/products/midea-refrigeradora-20-pies',
          verificado_en: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000),
          comercio: { nombre_comercial: 'Unimart Costa Rica' },
        },
        {
          id: 2,
          precio_contado: '399000.00',
          moneda: 'CRC',
          url_fuente: 'https://www.walmart.co.cr/refrigeradora-oster-14-pies/p',
          verificado_en: new Date(),
          comercio: { nombre_comercial: 'Walmart Costa Rica' },
        },
        {
          id: 3,
          precio_contado: '448900.00',
          moneda: 'CRC',
          url_fuente: 'https://shop.samsung.com/latin/cac/cr/rt6300d-freezer-superior-con-ai-energy-mode-387-l.html',
          verificado_en: new Date(),
          comercio: { nombre_comercial: 'Samsung Costa Rica' },
        },
      ]),
    };

    const verificarMock = jest.fn(async (url) => {
      if (url.includes('404') || url.includes('coopelesca')) {
        return { valida: false, status: 404, urlFinal: url, motivo: 'http_404' };
      }
      return { valida: true, status: 200, urlFinal: url, motivo: 'ok' };
    });

    // Caso 1: Consulta consolidada anti-429 con 1 enlace roto 404 + 1 web valido -> complementa desde SQL hasta >= 3 resultados ordenados sin duplicar dominio
    const mockBusquedaMulti = jest.fn().mockResolvedValueOnce({
      ok: true,
      datos: {
        resultados: [
          {
            comercio_nombre: 'Coopelesca',
            precio_contado: 279900,
            moneda: 'CRC',
            url_fuente: 'https://almacen.coopelesca.com/refri-404',
          },
          {
            comercio_nombre: 'Samsung Costa Rica',
            precio_contado: 448900,
            moneda: 'CRC',
            url_fuente: 'https://shop.samsung.com/latin/cac/cr/rt6300d-freezer-superior-con-ai-energy-mode-387-l.html',
          },
        ],
      },
      executedTools: [
        { url: 'https://almacen.coopelesca.com/refri-404' },
        { url: 'https://shop.samsung.com/latin/cac/cr/rt6300d-freezer-superior-con-ai-energy-mode-387-l.html' },
      ],
    });

    const resConsolidado = await compararPreciosComercios({
      usuarioId: 1,
      nombreProducto: 'Refrigeradora Inverter 14 pies',
      moneda: 'CRC',
      verificarUrlImpl: verificarMock,
      modelos: {
        ejecutarAgenteBusqueda: mockBusquedaMulti,
        CatalogoPrecioReferencial: mockCatalogo,
      },
    });

    expect(mockBusquedaMulti).toHaveBeenCalledTimes(1);
    expect(mockBusquedaMulti.mock.calls[0][0].temperature).toBe(0.1);
    expect(resConsolidado.busqueda_profunda).toBe(true);
    expect(resConsolidado.fuente).toBe('busqueda_web_y_catalogo');
    expect(resConsolidado.degradado).toBe(false);
    expect(resConsolidado.enlaces_descartados).toBe(1);
    expect(resConsolidado.resultados.map((r) => r.comercio_nombre)).toEqual([
      'Unimart Costa Rica',
      'Walmart Costa Rica',
      'Samsung Costa Rica',
    ]);
    expect(resConsolidado.resultados[0].precio_contado).toBe(389900);
    expect(resConsolidado.resultados[0].dato_por_validar).toBe(true);

    // Caso 2: 3 comercios web distintos verificados -> no consulta catalogo SQL
    mockCatalogo.findAll.mockClear();
    const mockBusquedaCompleta = jest.fn().mockResolvedValueOnce({
      ok: true,
      datos: {
        resultados: [
          { comercio_nombre: 'Gollo', precio_contado: 395000, moneda: 'CRC', url_fuente: 'https://www.gollo.com/refri' },
          { comercio_nombre: 'Siman', precio_contado: 410000, moneda: 'CRC', url_fuente: 'https://cr.siman.com/refri' },
          { comercio_nombre: 'Unimart', precio_contado: 389000, moneda: 'CRC', url_fuente: 'https://www.unimart.com/refri' },
        ],
      },
      executedTools: [
        { url: 'https://www.gollo.com/refri' },
        { url: 'https://cr.siman.com/refri' },
        { url: 'https://www.unimart.com/refri' },
      ],
    });

    const resWeb3 = await compararPreciosComercios({
      usuarioId: 1,
      nombreProducto: 'Refrigeradora',
      moneda: 'CRC',
      verificarUrlImpl: verificarMock,
      modelos: {
        ejecutarAgenteBusqueda: mockBusquedaCompleta,
        CatalogoPrecioReferencial: mockCatalogo,
      },
    });
    expect(resWeb3.fuente).toBe('busqueda_web');
    expect(resWeb3.resultados.map((r) => r.precio_contado)).toEqual([389000, 395000, 410000]);
    expect(mockCatalogo.findAll).not.toHaveBeenCalled();

    // Caso 3: Todas las busquedas fallan -> degrada a catalogo_sql verificado
    limpiarCacheComparador();
    const mockBusqueda429 = jest.fn().mockRejectedValue(Object.assign(new Error('429'), { status: 429 }));
    const resSql = await compararPreciosComercios({
      usuarioId: 1,
      nombreProducto: 'Refrigeradora',
      categoria: 'Linea Blanca',
      moneda: 'CRC',
      verificarUrlImpl: verificarMock,
      modelos: {
        ejecutarAgenteBusqueda: mockBusqueda429,
        CatalogoPrecioReferencial: mockCatalogo,
      },
    });
    expect(resSql.fuente).toBe('catalogo_sql');
    expect(resSql.degradado).toBe(true);
    expect(resSql.resultados).toHaveLength(3);

    // Cobertura adicional de bordes: IPv4 fuera de rango, exceso de redirecciones y limite en filtro
    expect(esIpPrivadaOReservada('999.1.1.1')).toBe(true);
    expect(esIpPrivadaOReservada('')).toBe(true);
    expect(
      filtrarResultadosVerificados(
        [
          { comercio_nombre: 'Unimart', precio_contado: 200000, moneda: 'CRC', url_fuente: 'https://www.unimart.com/a' },
          { comercio_nombre: 'Gollo', precio_contado: 210000, moneda: 'CRC', url_fuente: 'https://www.gollo.com/b' },
          { comercio_nombre: 'Siman', precio_contado: 220000, moneda: 'CRC', url_fuente: 'https://cr.siman.com/c' },
        ],
        new Set(['https://www.unimart.com/a', 'https://www.gollo.com/b', 'https://cr.siman.com/c']),
        2
      )
    ).toHaveLength(2);

    const fetchExcesoRedir = jest.fn().mockResolvedValue({
      status: 302,
      headers: { get: () => 'https://www.unimart.com/next' },
      body: { cancel: jest.fn().mockResolvedValue(undefined) },
    });
    const resMaxRedir = await verificarUrlEnVivo('https://www.unimart.com/start', {
      fetchImpl: fetchExcesoRedir,
      lookupImpl: async () => [{ address: '104.21.10.2', family: 4 }],
    });
    expect(resMaxRedir).toEqual({
      valida: false,
      status: 302,
      urlFinal: 'https://www.unimart.com/next',
      motivo: 'redireccion_invalida',
    });
  });

  test('saludFinancieraAgent limpia signos repetidos en siguientes_pasos y alertas_clave', () => {
    expect(limpiarElementoLista('Mantén tu nivel saludable.; ')).toBe('Mantén tu nivel saludable');
    const resumen = formatearResumenEstructurado(
      {
        resumen_ejecutivo: 'Tu cuota se encuentra dentro de parámetros manejables.',
        alertas_clave: ['Evita atrasos en cuotas.,', 'Revisa el costo total.'],
        recomendaciones_practicas: ['Mantén tu DTI saludable.;', 'Evita nuevos créditos futuros..'],
      },
      { tipo_cambio_degradado: false, estado_validacion_tributaria: 'verificado' }
    );

    expect(resumen).toContain('Alertas clave: Evita atrasos en cuotas; Revisa el costo total.');
    expect(resumen).toContain('Siguientes pasos sugeridos: Mantén tu nivel de endeudamiento saludable; Evita nuevos créditos futuros.');
    expect(resumen).not.toMatch(/\bDTI\b/);
    expect(resumen).not.toContain('.;');
    expect(resumen).not.toContain('..');
  });

  test('extraerTituloHtml, extraerPerfilProducto y evaluarCoincidenciaProducto bloquean categorias cruzadas y priorizan modelo exacto sobre similar', async () => {
    expect(extraerTituloHtml('<html><body>Sin titulo</body></html>')).toBe('');
    expect(
      extraerTituloHtml('<html><head><title>  Samsung &amp; Co &quot;RT38DG6224S9AP&quot; &#39;14 pies&#39; </title></head></html>')
    ).toBe('Samsung & Co "RT38DG6224S9AP" \'14 pies\'');

    const perfilRefri = extraerPerfilProducto('Refrigeradora Samsung Inverter 14 pies RT38DG6224S9AP');
    expect(perfilRefri.categoria).toBe('refrigeradora');
    expect(perfilRefri.marca).toBe('samsung');
    expect(perfilRefri.codigosModelo).toContain('rt38dg6224s9ap');
    expect(perfilRefri.prefijosModelo).toEqual(expect.arrayContaining(['rt38d', 'rt38']));
    expect(perfilRefri.atributosClave).toEqual(expect.arrayContaining(['14 pies', 'inverter']));

    const perfilSinCodigo = extraerPerfilProducto('Refrigeradora Samsung 14 pies No Frost');
    expect(perfilSinCodigo.codigosModelo).toEqual([]);
    expect(
      evaluarCoincidenciaProducto(
        perfilSinCodigo,
        { producto_encontrado: 'Refrigeradora Samsung 14 pies Plateada', url_fuente: 'https://www.gollo.com/refri-samsung' },
        ''
      ).nivel_coincidencia
    ).toBe('modelo_exacto');

    const rechazoCelular = evaluarCoincidenciaProducto(
      perfilRefri,
      { producto_encontrado: 'Celular Samsung Galaxy A55 256GB', url_fuente: 'https://www.gollo.com/celular-samsung-a55' },
      'Smartphone Samsung Galaxy A55'
    );
    expect(rechazoCelular).toEqual({
      aceptado: false,
      nivel_coincidencia: null,
      motivo_clasificacion: 'categoria_cruzada',
    });

    const rechazoTv = evaluarCoincidenciaProducto(
      perfilRefri,
      { producto_encontrado: 'Smart TV Samsung 55 pulgadas', url_fuente: 'https://www.unimart.com/tv-samsung' },
      ''
    );
    expect(rechazoTv.aceptado).toBe(false);

    expect(
      evaluarCoincidenciaProducto(
        perfilRefri,
        { producto_encontrado: 'Refrigeradora Samsung RT38DG6224S9AP 14 pies', url_fuente: 'https://mexpress.co.cr/rt38' },
        ''
      ).nivel_coincidencia
    ).toBe('modelo_exacto');
    expect(
      evaluarCoincidenciaProducto(
        perfilRefri,
        { producto_encontrado: 'Refrigeradora Samsung RT38D Twin Cooling', url_fuente: 'https://www.unimart.com/rt38d' },
        ''
      ).nivel_coincidencia
    ).toBe('modelo_exacto');
    expect(
      evaluarCoincidenciaProducto(
        perfilRefri,
        { producto_encontrado: 'Refrigeradora Samsung RT42DG 15 pies', url_fuente: 'https://www.gollo.com/rt42' },
        ''
      ).nivel_coincidencia
    ).toBe('similar');

    const mockCatalogo = { findAll: jest.fn().mockResolvedValue([]) };
    const verificarOk = jest.fn(async (url) => ({
      valida: true,
      status: 200,
      urlFinal: url,
      motivo: 'ok',
      tituloHtml: '',
    }));
    const mockBusq = jest
      .fn()
      .mockResolvedValueOnce({
        datos: {
          resultados: [
            {
              comercio_nombre: 'Tienda Celulares',
              producto_encontrado: 'Smartphone Samsung Galaxy S24 Ultra',
              precio_contado: 350000,
              moneda: 'CRC',
              url_fuente: 'https://www.intelec.co.cr/galaxy-s24',
            },
            {
              comercio_nombre: 'Gollo',
              producto_encontrado: 'Refrigeradora Samsung RT42 Inverter',
              precio_contado: 370000,
              moneda: 'CRC',
              url_fuente: 'https://www.gollo.com/refrigeradora-rt42',
            },
            {
              comercio_nombre: 'M Express',
              producto_encontrado: 'Refrigeradora Samsung RT38DG6224S9AP',
              precio_contado: 400000,
              moneda: 'CRC',
              url_fuente: 'https://mexpress.co.cr/refrigeradora-rt38dg6224s9ap',
            },
          ],
        },
        executedTools: [
          {
            urls: [
              'https://www.intelec.co.cr/galaxy-s24',
              'https://www.gollo.com/refrigeradora-rt42',
              'https://mexpress.co.cr/refrigeradora-rt38dg6224s9ap',
            ],
          },
        ],
      })
      .mockResolvedValue({ datos: { resultados: [] }, executedTools: [] });

    const resOrden = await compararPreciosComercios({
      usuarioId: 1,
      nombreProducto: 'Refrigeradora Samsung Inverter 14 pies RT38DG6224S9AP',
      moneda: 'CRC',
      verificarUrlImpl: verificarOk,
      modelos: {
        ejecutarAgenteBusqueda: mockBusq,
        CatalogoPrecioReferencial: mockCatalogo,
      },
    });

    expect(resOrden.resumen_coincidencia).toEqual({
      exactos: 1,
      similares: 1,
      descartados_categoria: 1,
      descartados_enlace: 0,
      tiene_codigo_modelo: true,
    });
    expect(resOrden.resultados.map((r) => [r.comercio_nombre, r.nivel_coincidencia])).toEqual([
      ['M Express', 'modelo_exacto'],
      ['Gollo', 'similar'],
    ]);

    // Cobertura adicional de ramas: entidad numerica en titulo, producto generico sin categoria, orden exacto>similar al deduplicar
    expect(extraerTituloHtml('<title>Televisor &#53;&#53; pulgadas &lt;4K&gt;</title>')).toBe('Televisor 55 pulgadas <4K>');
    const perfilGenerico = extraerPerfilProducto('Silla ejecutiva ergonomica');
    expect(perfilGenerico.categoria).toBeNull();
    expect(
      evaluarCoincidenciaProducto(perfilGenerico, { url_fuente: 'no-url', producto_encontrado: 'Oferta tienda' }, '')
    ).toEqual({
      aceptado: false,
      nivel_coincidencia: null,
      motivo_clasificacion: 'producto_no_relacionado',
    });
    expect(
      evaluarCoincidenciaProducto(
        perfilGenerico,
        { url_fuente: 'https://www.tiendacr.com/silla-ejecutiva', producto_encontrado: 'Silla ejecutiva negra' },
        ''
      )
    ).toEqual({
      aceptado: true,
      nivel_coincidencia: 'similar',
      motivo_clasificacion: 'Opción comparable verificada en comercio',
    });

    const dedupExactoSobreSimilar = deduplicarPorComercioYUrl([
      {
        comercio_nombre: 'Gollo',
        precio_contado: 350000,
        moneda: 'CRC',
        url_fuente: 'https://www.gollo.com/refri?utm_source=test',
        nivel_coincidencia: 'similar',
      },
      {
        comercio_nombre: 'Gollo',
        precio_contado: 390000,
        moneda: 'CRC',
        url_fuente: 'https://www.gollo.com/refri',
        nivel_coincidencia: 'modelo_exacto',
      },
      {
        comercio_nombre: 'Gollo',
        precio_contado: 360000,
        moneda: 'CRC',
        url_fuente: 'https://www.gollo.com/otro',
        nivel_coincidencia: 'similar',
      },
      {
        comercio_nombre: 'Unimart',
        precio_contado: 340000,
        moneda: 'CRC',
        url_fuente: 'https://www.unimart.com/sim',
        nivel_coincidencia: 'similar',
      },
      {
        comercio_nombre: 'M Express',
        precio_contado: 410000,
        moneda: 'CRC',
        url_fuente: 'https://mexpress.co.cr/exact',
        nivel_coincidencia: 'modelo_exacto',
      },
    ]);
    expect(dedupExactoSobreSimilar[0].nivel_coincidencia).toBe('modelo_exacto');
    expect(dedupExactoSobreSimilar[0].comercio_nombre).toBe('Gollo');

    // Cobertura adversaria completa Parte 3: categorias cruzadas (web y catalogo SQL) y RT38 vs RT40/RT42/Oster/Mabe
    expect(
      evaluarCoincidenciaProducto(
        perfilRefri,
        { producto_encontrado: 'Lavadora Samsung 18 kg Inverter', url_fuente: 'https://www.gollo.com/lavadora-samsung' },
        ''
      ).aceptado
    ).toBe(false);
    expect(
      evaluarCoincidenciaProducto(
        perfilRefri,
        { producto_encontrado: 'Audifonos Samsung Buds', url_fuente: 'https://www.unimart.com/samsung-buds' },
        ''
      ).aceptado
    ).toBe(false);
    expect(
      evaluarCoincidenciaProducto(
        perfilRefri,
        { producto_encontrado: 'Refrigeradora Samsung RT40', url_fuente: 'https://www.gollo.com/rt40' },
        ''
      ).nivel_coincidencia
    ).toBe('similar');
    expect(
      evaluarCoincidenciaProducto(
        perfilRefri,
        { producto_encontrado: 'Refrigeradora Oster 14 pies Inverter', url_fuente: 'https://www.unimart.com/oster-14' },
        ''
      ).nivel_coincidencia
    ).toBe('similar');
    expect(
      evaluarCoincidenciaProducto(
        perfilRefri,
        { producto_encontrado: 'Refrigeradora Mabe 14 pies', url_fuente: 'https://www.walmart.co.cr/mabe-14' },
        ''
      ).nivel_coincidencia
    ).toBe('similar');

    // Catalogo SQL tambien filtra categorias cruzadas y conserva producto_encontrado
    const mockCatalogoCruzado = {
      findAll: jest.fn().mockResolvedValue([
        {
          id: 10,
          nombre_producto: 'Samsung Galaxy Buds Pro',
          precio_contado: '95000.00',
          moneda: 'CRC',
          url_fuente: 'https://www.unimart.com/samsung-buds',
          verificado_en: new Date(),
          comercio: { nombre_comercial: 'Unimart' },
        },
        {
          id: 11,
          nombre_producto: 'Refrigeradora Samsung RT38DG6224S9AP 14 pies',
          precio_contado: '410000.00',
          moneda: 'CRC',
          url_fuente: 'https://mexpress.co.cr/refri-rt38',
          verificado_en: new Date(),
          comercio: { nombre_comercial: 'M Express' },
        },
      ]),
    };
    const resSqlFiltrado = await compararPreciosComercios({
      usuarioId: 1,
      nombreProducto: 'Refrigeradora Samsung Inverter 14 pies RT38DG6224S9AP',
      moneda: 'CRC',
      verificarUrlImpl: verificarOk,
      modelos: {
        ejecutarAgenteBusqueda: jest.fn().mockRejectedValue(new Error('Sin red')),
        CatalogoPrecioReferencial: mockCatalogoCruzado,
      },
    });
    expect(resSqlFiltrado.resultados).toHaveLength(1);
    expect(resSqlFiltrado.resultados[0].nivel_coincidencia).toBe('modelo_exacto');
    expect(resSqlFiltrado.resultados[0].producto_encontrado).toBe('Refrigeradora Samsung RT38DG6224S9AP 14 pies');
    expect(resSqlFiltrado.resumen_coincidencia.descartados_categoria).toBe(1);
    expect(extraerTituloHtml(`<title>${'X'.repeat(220)}</title>`).length).toBe(180);
  });

  test('esUrlListadoGenerico y detectarHtmlListadoGenerico bloquean categorias, buscadores y redirecciones hacia catalogos', async () => {
    // 1. Rechazo de categorias, buscadores internos y portada
    expect(esUrlListadoGenerico('https://shop.samsung.com/latin/cac/cr/electrodomesticos/refrigeradoras.html')).toBe(true);
    expect(esUrlListadoGenerico('https://www.tiendamonge.com/linea-blanca/refrigeradoras')).toBe(true);
    expect(esUrlListadoGenerico('https://www.walmart.co.cr/search?q=refrigeradora')).toBe(true);
    expect(esUrlListadoGenerico('https://www.walmart.co.cr/refrigeradoras?_q=refrigeradoras&map=ft')).toBe(true);
    expect(esUrlListadoGenerico('https://www.unimart.com/collections/refrigeradoras')).toBe(true);
    expect(esUrlListadoGenerico('https://tienda.cr/categoria/pantallas')).toBe(true);
    expect(esUrlListadoGenerico('https://tienda.cr/c/electrodomesticos')).toBe(true);
    expect(esUrlListadoGenerico('https://www.intelec.co.cr/?s=laptop&post_type=product')).toBe(true);
    expect(esUrlListadoGenerico('https://shop.samsung.com/')).toBe(true);
    expect(esUrlListadoGenerico('')).toBe(false);
    expect(esUrlListadoGenerico('https://tienda.cr/%E0%A4%A/producto-test')).toBe(false);

    // 2. Cero falsos positivos en PDPs reales
    expect(
      esUrlListadoGenerico('https://shop.samsung.com/latin/cac/cr/refrigerador-top-mount-freezer-rt42dg6734s9ap.html')
    ).toBe(false);
    expect(
      esUrlListadoGenerico('https://shop.samsung.com/latin/cac/cr/rt6300d-freezer-superior-con-ai-energy-mode-387-l.html')
    ).toBe(false);
    expect(
      esUrlListadoGenerico('https://www.walmart.co.cr/refrigeradora-oster-14-pies/p')
    ).toBe(false);
    expect(
      esUrlListadoGenerico('https://gabastorecr.com/product/refrigeradora-automatica-mabe-14-pies/')
    ).toBe(false);
    expect(
      esUrlListadoGenerico('https://mexpress.co.cr/producto/refrigeradora-samsung-rt38dg6224s9ap/')
    ).toBe(false);
    expect(esUrlListadoGenerico('https://www.unimart.com/products/samsung-tv-55')).toBe(false);

    // 3. Deteccion HTML de grillas vs fichas PDP
    expect(detectarHtmlListadoGenerico('')).toBe(false);
    expect(detectarHtmlListadoGenerico('<html><body>Producto en stock CRC 399,500</body></html>')).toBe(false);
    expect(
      detectarHtmlListadoGenerico(
        '<html><body><h1>Refrigeradoras</h1><span>38 artículos</span><div>Ordenar por</div><button>Opciones de compra</button></body></html>'
      )
    ).toBe(true);
    expect(
      detectarHtmlListadoGenerico(
        '<html><body><div>120 resultados</div><aside>Filtrar por marca</aside></body></html>'
      )
    ).toBe(true);
    expect(
      detectarHtmlListadoGenerico(
        '<html><head><meta property="og:type" content="product" /></head><body>38 artículos Ordenar por</body></html>'
      )
    ).toBe(false);
    expect(
      detectarHtmlListadoGenerico(
        '<html><head><script type="application/ld+json">{"@type":"Product"}</script></head><body>38 artículos Filtrar por</body></html>'
      )
    ).toBe(false);

    // 4. verificarUrlEnVivo: rechazo pre-red, redireccion a categoria y HTML listado generico
    const dnsPublico = jest.fn().mockResolvedValue([{ address: '104.16.10.20', family: 4 }]);
    const fetchNoLlamado = jest.fn();
    const resPre = await verificarUrlEnVivo(
      'https://shop.samsung.com/latin/cac/cr/electrodomesticos/refrigeradoras.html',
      { fetchImpl: fetchNoLlamado, lookupImpl: dnsPublico }
    );
    expect(resPre).toEqual({
      valida: false,
      status: null,
      urlFinal: 'https://shop.samsung.com/latin/cac/cr/electrodomesticos/refrigeradoras.html',
      motivo: 'url_listado_generico',
    });
    expect(fetchNoLlamado).not.toHaveBeenCalled();

    const fetchRedirCategoria = jest.fn().mockResolvedValueOnce({
      status: 301,
      headers: new Map([['location', '/latin/cac/cr/electrodomesticos/refrigeradoras.html']]),
      body: { cancel: jest.fn() },
    });
    const resRedirCat = await verificarUrlEnVivo(
      'https://shop.samsung.com/latin/cac/cr/refrigerador-descontinuado-rt35.html',
      { fetchImpl: fetchRedirCategoria, lookupImpl: dnsPublico }
    );
    expect(resRedirCat).toEqual({
      valida: false,
      status: null,
      urlFinal: 'https://shop.samsung.com/latin/cac/cr/electrodomesticos/refrigeradoras.html',
      motivo: 'url_listado_generico',
    });

    const fetchHtmlGrid = jest.fn().mockResolvedValue({
      status: 200,
      body: crearStreamHtml(
        '<html><body><h1>Refrigeradoras</h1><p>38 artículos disponibles</p><label>Ordenar por</label><button>Opciones de compra</button></body></html>'
      ),
    });
    const resHtmlGrid = await verificarUrlEnVivo(
      'https://tienda-ejemplo.cr/productos-hogar-especifico',
      { fetchImpl: fetchHtmlGrid, lookupImpl: dnsPublico }
    );
    expect(resHtmlGrid).toEqual({
      valida: false,
      status: 200,
      urlFinal: 'https://tienda-ejemplo.cr/productos-hogar-especifico',
      motivo: 'html_listado_generico',
    });

    // 5. comparador rechaza categoria en catalogo SQL y redireccion a listado en verificarUrlImpl
    const mockCatalogoConCategoria = {
      findAll: jest.fn().mockResolvedValue([
        {
          id: 101,
          nombre_producto: 'Refrigeradora Inverter 14 Pies',
          precio_contado: '448900.00',
          moneda: 'CRC',
          url_fuente: 'https://shop.samsung.com/latin/cac/cr/electrodomesticos/refrigeradoras.html',
          verificado_en: new Date(),
          comercio: { nombre_comercial: 'Samsung Costa Rica' },
        },
        {
          id: 102,
          nombre_producto: 'Refrigeradora Samsung Top Mount Inverter RT38DG6224S9AP',
          precio_contado: '449900.00',
          moneda: 'CRC',
          url_fuente: 'https://shop.samsung.com/latin/cac/cr/rt6300d-freezer-superior-con-ai-energy-mode-387-l.html',
          verificado_en: new Date(),
          comercio: { nombre_comercial: 'Samsung Costa Rica' },
        },
      ]),
    };

    const verificarSqlMock = jest.fn(async (url) => ({
      valida: true,
      status: 200,
      urlFinal: url,
      motivo: 'ok',
    }));

    const resWebYCatalogo = await compararPreciosComercios({
      usuarioId: 1,
      nombreProducto: 'Refrigeradora Samsung RT38DG6224S9AP 14 pies',
      moneda: 'CRC',
      verificarUrlImpl: verificarSqlMock,
      modelos: {
        ejecutarAgenteBusqueda: jest
          .fn()
          .mockResolvedValueOnce({
            datos: {
              resultados: [
                {
                  comercio_nombre: 'Gollo',
                  producto_encontrado: 'Refrigeradora Samsung RT38',
                  precio_contado: 420000,
                  moneda: 'CRC',
                  url_fuente: 'https://www.gollo.com/refrigeradora-samsung-rt38',
                },
              ],
            },
            executedTools: [{ url: 'https://www.gollo.com/refrigeradora-samsung-rt38' }],
          })
          .mockResolvedValue({ datos: { resultados: [] }, executedTools: [] }),
        CatalogoPrecioReferencial: mockCatalogoConCategoria,
      },
    });

    // Asegurar que la fila de categoria (/electrodomesticos/refrigeradoras.html) fue descartada sin llamar a verificarSqlMock
    expect(
      verificarSqlMock.mock.calls.some(([u]) => String(u).includes('/electrodomesticos/refrigeradoras.html'))
    ).toBe(false);
    expect(resWebYCatalogo.resultados.map((r) => r.url_fuente)).toEqual([
      'https://www.gollo.com/refrigeradora-samsung-rt38',
      'https://shop.samsung.com/latin/cac/cr/rt6300d-freezer-superior-con-ai-energy-mode-387-l.html',
    ]);
    expect(resWebYCatalogo.enlaces_descartados).toBe(1);

    // Tambien descarta si verificarUrlImpl devuelve urlFinal de listado generico tras verificar un item
    const resRedirListado = await compararPreciosComercios({
      usuarioId: 1,
      nombreProducto: 'Refrigeradora Samsung RT38DG6224S9AP',
      moneda: 'CRC',
      verificarUrlImpl: jest.fn(async () => ({
        valida: true,
        status: 200,
        urlFinal: 'https://tienda.cr/categoria/refrigeradoras',
        motivo: 'ok',
      })),
      modelos: {
        ejecutarAgenteBusqueda: jest
          .fn()
          .mockResolvedValueOnce({
            datos: {
              resultados: [
                {
                  comercio_nombre: 'Tienda',
                  producto_encontrado: 'Refrigeradora Samsung RT38DG6224S9AP',
                  precio_contado: 415000,
                  moneda: 'CRC',
                  url_fuente: 'https://tienda.cr/prod-viejo',
                },
              ],
            },
            executedTools: [{ url: 'https://tienda.cr/prod-viejo' }],
          })
          .mockResolvedValue({ datos: { resultados: [] }, executedTools: [] }),
        CatalogoPrecioReferencial: { findAll: jest.fn().mockResolvedValue([]) },
      },
    });
    expect(resRedirListado.resultados).toEqual([]);
    expect(resRedirListado.enlaces_descartados).toBe(1);
  });

  test('blindaje fail-closed por categoria y taxonomia CR rechazan Pantalla Samsung 55, accesorios y marca sin categoria', async () => {
    // 1. Taxonomia CR: televisor (pantalla/Crystal UHD/UN55), refrigeradora con pantalla tactil y accesorios
    expect(
      detectarCategoriaProducto('Pantalla Samsung 55 Pulgadas Crystal UHD 4K Smart UN55U8000HPXPA')
    ).toBe('televisor');
    expect(
      detectarCategoriaProducto('Refrigeradora Oster OS NFMI1502ESDI 14 Pies Inverter con pantalla tactil')
    ).toBe('refrigeradora');
    expect(detectarCategoriaProducto('Producto generico sin categoria')).toBeNull();
    expect(esAccesorioORepuesto('Filtro de agua para Refrigeradora Samsung')).toBe(true);
    expect(esAccesorioORepuesto('Refrigeradora Samsung RT38DG6224S9AP 14 pies')).toBe(false);

    const perfilRefri = extraerPerfilProducto('Refrigeradora Samsung RT38DG6224S9AP 14 pies');
    expect(perfilRefri.categoria).toBe('refrigeradora');
    expect(perfilRefri.esAccesorio).toBe(false);

    // 2. Caso real exacto: rechaza Pantalla Samsung 55 UN55U8000HPXPA como categoria_cruzada
    const rechazoPantallaReal = evaluarCoincidenciaProducto(
      perfilRefri,
      {
        producto_encontrado: 'Pantalla Samsung 55 Pulgadas Crystal UHD 4K Smart UN55U8000HPXPA',
        categoria_catalogo: 'Televisores',
        url_fuente:
          'https://www.unimart.com/products/samsung-pantalla-55-crystal-uhd-4k-smart-crystal-u8000h-2026-un55u8000hpxpa',
      },
      '▷ Samsung Pantalla 55" Crystal UHD 4K Smart U8000H 2026, UN55U8000HPXPA © Unimart.com'
    );
    expect(rechazoPantallaReal).toEqual({
      aceptado: false,
      nivel_coincidencia: null,
      motivo_clasificacion: 'categoria_cruzada',
    });

    // 3. Fail-closed: misma marca sin categoria identificable -> categoria_no_verificada (salvo codigo exacto)
    const rechazoSoloMarca = evaluarCoincidenciaProducto(
      perfilRefri,
      {
        producto_encontrado: 'Samsung Oferta Especial 2026',
        url_fuente: 'https://www.unimart.com/products/samsung-oferta-2026',
      },
      ''
    );
    expect(rechazoSoloMarca).toEqual({
      aceptado: false,
      nivel_coincidencia: null,
      motivo_clasificacion: 'categoria_no_verificada',
    });

    const aceptaCodigoSinTextoCategoria = evaluarCoincidenciaProducto(
      perfilRefri,
      {
        producto_encontrado: 'Samsung RT38DG6224S9AP Oferta',
        url_fuente: 'https://mexpress.co.cr/producto/samsung-rt38dg6224s9ap',
      },
      ''
    );
    expect(aceptaCodigoSinTextoCategoria).toEqual({
      aceptado: true,
      nivel_coincidencia: 'modelo_exacto',
      motivo_clasificacion: 'Coincidencia exacta de código de modelo',
    });

    // 4. Accesorios y repuestos rechazados aunque nombren Refrigeradora o el codigo de modelo
    const rechazoFiltro = evaluarCoincidenciaProducto(
      perfilRefri,
      {
        producto_encontrado: 'Filtro de agua para Refrigeradora Samsung RT38DG6224S9AP',
        url_fuente: 'https://www.unimart.com/products/filtro-agua-refrigeradora-samsung',
      },
      ''
    );
    expect(rechazoFiltro).toEqual({
      aceptado: false,
      nivel_coincidencia: null,
      motivo_clasificacion: 'accesorio_o_repuesto',
    });

    // 5. Aceptacion sin falsos positivos: refrigeradora Oster con pantalla tactil y modelo exacto
    expect(
      evaluarCoincidenciaProducto(
        perfilRefri,
        {
          producto_encontrado: 'Refrigeradora Oster OS NFMI1502ESDI 14 Pies Inverter con pantalla tactil',
          url_fuente: 'https://www.walmart.co.cr/refrigeradora-oster-pantalla-tactil/p',
        },
        ''
      ).nivel_coincidencia
    ).toBe('similar');
    expect(
      evaluarCoincidenciaProducto(
        perfilRefri,
        {
          producto_encontrado: 'Refrigeradora SAMSUNG RT38DG6224S9AP 14 Pies',
          url_fuente: 'https://mexpress.co.cr/producto/refrigeradora-samsung-rt38dg6224s9ap',
        },
        ''
      ).nivel_coincidencia
    ).toBe('modelo_exacto');

    // 6. Sentido inverso: buscando Pantalla Samsung 55 acepta televisores y rechaza refrigeradora
    const perfilTv = extraerPerfilProducto('Pantalla Samsung 55 Pulgadas Crystal UHD 4K');
    expect(perfilTv.categoria).toBe('televisor');
    expect(
      evaluarCoincidenciaProducto(
        perfilTv,
        {
          producto_encontrado: 'Pantalla Samsung 55 Pulgadas Crystal UHD 4K Smart UN55U8000HPXPA',
          url_fuente:
            'https://www.unimart.com/products/samsung-pantalla-55-4k-uhd-smart-crystal-u8000h-2026-un55u8000hpxpa',
        },
        ''
      ).nivel_coincidencia
    ).toBe('modelo_exacto');
    expect(
      evaluarCoincidenciaProducto(
        perfilTv,
        {
          producto_encontrado: 'Refrigeradora Samsung 14 Pies',
          url_fuente: 'https://shop.samsung.com/latin/cac/cr/rt6300d-freezer-superior-con-ai-energy-mode-387-l.html',
        },
        ''
      )
    ).toEqual({
      aceptado: false,
      nivel_coincidencia: null,
      motivo_clasificacion: 'categoria_cruzada',
    });

    // 7. Integracion web + SQL: Pantalla Samsung barata en Unimart no oculta Refrigeradora Midea de Unimart,
    // y filas SQL sin categoria verificable ni codigo exacto se descartan antes de llamar red
    const mockCatalogoUnimartMix = {
      findAll: jest.fn().mockResolvedValue([
        {
          id: 201,
          nombre_producto: 'Pantalla Samsung 55 Pulgadas Crystal UHD 4K Smart UN55U8000HPXPA',
          categoria: 'Televisores',
          precio_contado: '271400.00',
          moneda: 'CRC',
          url_fuente:
            'https://www.unimart.com/products/samsung-pantalla-55-crystal-uhd-4k-smart-crystal-u8000h-2026-un55u8000hpxpa',
          verificado_en: new Date(),
          comercio: { nombre_comercial: 'Unimart Costa Rica' },
        },
        {
          id: 202,
          nombre_producto: 'Samsung Combo Especial 2026',
          categoria: 'Promociones',
          precio_contado: '199000.00',
          moneda: 'CRC',
          url_fuente: 'https://cr.siman.com/samsung-combo-especial-2026',
          verificado_en: new Date(),
          comercio: { nombre_comercial: 'Siman Costa Rica' },
        },
        {
          id: 203,
          nombre_producto: 'Refrigeradora Midea Side by Side Inverter 20 Pies MDRS710FGM28W',
          categoria: 'Linea Blanca',
          precio_contado: '489400.00',
          moneda: 'CRC',
          url_fuente:
            'https://www.unimart.com/products/midea-refrigeradora-side-by-side-inverter-20-pies-con-dispensador-mdrs710fgm28w',
          verificado_en: new Date(),
          comercio: { nombre_comercial: 'Unimart Costa Rica' },
        },
      ]),
    };

    const verificarLiveMock = jest.fn(async (url) => ({
      valida: true,
      status: 200,
      urlFinal: url,
      motivo: 'ok',
      tituloHtml: url.includes('gollo-oferta') ? 'Gollo Promocion Temporada' : '',
    }));

    const resBlindado = await compararPreciosComercios({
      usuarioId: 1,
      nombreProducto: 'Refrigeradora Samsung RT38DG6224S9AP 14 pies',
      moneda: 'CRC',
      verificarUrlImpl: verificarLiveMock,
      modelos: {
        ejecutarAgenteBusqueda: jest
          .fn()
          .mockResolvedValueOnce({
            datos: {
              resultados: [
                {
                  comercio_nombre: 'Unimart Costa Rica',
                  producto_encontrado: 'Pantalla Samsung 55 Pulgadas Crystal UHD 4K Smart UN55U8000HPXPA',
                  precio_contado: 271400,
                  moneda: 'CRC',
                  url_fuente:
                    'https://www.unimart.com/products/samsung-pantalla-55-crystal-uhd-4k-smart-crystal-u8000h-2026-un55u8000hpxpa',
                },
                {
                  comercio_nombre: 'Gollo',
                  producto_encontrado: 'Oferta Samsung Especial',
                  precio_contado: 310000,
                  moneda: 'CRC',
                  url_fuente: 'https://www.gollo.com/gollo-oferta-especial',
                },
                {
                  comercio_nombre: 'Tienda Filtro',
                  producto_encontrado: 'Filtro de agua para Refrigeradora Samsung',
                  precio_contado: 25000,
                  moneda: 'CRC',
                  url_fuente: 'https://www.tiendamonge.com/filtro-agua-samsung',
                },
                {
                  comercio_nombre: 'M Express',
                  producto_encontrado: 'Refrigeradora SAMSUNG RT38DG6224S9AP 14 Pies',
                  precio_contado: 399500,
                  moneda: 'CRC',
                  url_fuente: 'https://www.tiendamexpress.com/refrigeradora-samsung-rt38dg6224s9ap-14-pies',
                },
              ],
            },
            executedTools: [
              {
                urls: [
                  'https://www.unimart.com/products/samsung-pantalla-55-crystal-uhd-4k-smart-crystal-u8000h-2026-un55u8000hpxpa',
                  'https://www.gollo.com/gollo-oferta-especial',
                  'https://www.tiendamonge.com/filtro-agua-samsung',
                  'https://www.tiendamexpress.com/refrigeradora-samsung-rt38dg6224s9ap-14-pies',
                ],
              },
            ],
          })
          .mockResolvedValue({ datos: { resultados: [] }, executedTools: [] }),
        CatalogoPrecioReferencial: mockCatalogoUnimartMix,
      },
    });

    expect(
      verificarLiveMock.mock.calls.some(([u]) => String(u).includes('samsung-pantalla-55'))
    ).toBe(false);
    expect(
      verificarLiveMock.mock.calls.some(([u]) => String(u).includes('siman.com/samsung-combo'))
    ).toBe(false);
    expect(resBlindado.resultados.map((r) => [r.comercio_nombre, r.nivel_coincidencia])).toEqual([
      ['M Express', 'modelo_exacto'],
      ['Unimart Costa Rica', 'similar'],
    ]);
    expect(resBlindado.resultados[1].producto_encontrado).toContain('Refrigeradora Midea');
    expect(resBlindado.resumen_coincidencia.descartados_categoria).toBe(5);
  });

  test('blindaje multi-categoria fail-closed para GTA 6, PlayStation 5 Slim, Hilux, DeWalt y Yamaha sin cruces ni respaldo SQL ajeno', async () => {
    const perfilGta = extraerPerfilProducto('GTA 6 PS5');
    expect(perfilGta.categoria).toBe('videojuego');
    expect(perfilGta.categorias).toEqual(['videojuego']);

    const perfilPs5 = extraerPerfilProducto('PlayStation 5 Slim');
    expect(perfilPs5.categoria).toBe('consola');

    const perfilHilux = extraerPerfilProducto('Toyota Hilux 2026');
    expect(perfilHilux.categoria).toBe('vehiculo');

    const perfilTaladro = extraerPerfilProducto('Taladro inalambrico DeWalt 20V');
    expect(perfilTaladro.categoria).toBe('herramienta');

    const perfilGuitarra = extraerPerfilProducto('Guitarra acustica Yamaha C40');
    expect(perfilGuitarra.categoria).toBe('instrumento_musical');

    // Estrategias abiertas de amplio espectro para todo el comercio CR (.com, .cr, .co.cr sin site:.cr restrictivo)
    const estrategiasGaming = construirEstrategiasBusqueda(perfilGta, 'Grand Theft Auto VI');
    expect(estrategiasGaming).toHaveLength(3);
    expect(estrategiasGaming[0].comercios_sugeridos).toContain('Costa Rica');
    expect(estrategiasGaming[0].comercios_sugeridos).not.toContain('Coqui Games');
    expect(estrategiasGaming[0].consulta_guia).toContain('precio colones Costa Rica');
    expect(estrategiasGaming[0].consulta_guia).not.toContain('site:.cr');
    expect(estrategiasGaming[1].consulta_guia).toContain('GTA 6 precio Costa Rica');
    expect(estrategiasGaming[2].consulta_guia).toContain('comprar en Costa Rica');
    const estrategiasHerramienta = construirEstrategiasBusqueda(perfilTaladro);
    expect(estrategiasHerramienta[0].comercios_sugeridos).not.toContain('Gollo');
    expect(estrategiasHerramienta[0].consulta_guia).toContain('colones');

    // Rechazos estrictos frente a GTA 6 (₡49,000): lavadora, consola PS5 (₡320,000) y precio fuera de rango
    expect(
      evaluarCoincidenciaProducto(
        perfilGta,
        {
          producto_encontrado: 'Lavadora Automatica LG TurboDrum 19 Kg',
          precio_contado: 229900,
          moneda: 'CRC',
          url_fuente: 'https://www.unimart.com/products/lavadora-lg',
        },
        '',
        { precioObjetivoCrc: 49000 }
      )
    ).toEqual({
      aceptado: false,
      nivel_coincidencia: null,
      motivo_clasificacion: 'categoria_cruzada',
    });

    expect(
      evaluarCoincidenciaProducto(
        perfilGta,
        {
          producto_encontrado: 'Consola PlayStation 5 Slim 1TB',
          precio_contado: 320000,
          moneda: 'CRC',
          url_fuente: 'https://www.walmart.co.cr/consola-playstation-5-slim',
        },
        '',
        { precioObjetivoCrc: 49000 }
      )
    ).toEqual({
      aceptado: false,
      nivel_coincidencia: null,
      motivo_clasificacion: 'categoria_cruzada',
    });

    // Guardia de proporcion de precio: accesorio/control de ₡5,000 frente a PS5 de ₡320,000 y moto/otro caro
    expect(
      evaluarCoincidenciaProducto(
        perfilPs5,
        {
          producto_encontrado: 'Consola PlayStation 5 Edicion Especial',
          precio_contado: 25000,
          moneda: 'CRC',
          url_fuente: 'https://www.coquigames.cr/ps5-promo',
        },
        '',
        { precioObjetivoCrc: 320000 }
      )
    ).toEqual({
      aceptado: false,
      nivel_coincidencia: null,
      motivo_clasificacion: 'precio_fuera_de_rango',
    });

    // Caso B producto abierto: rechaza lavadora aunque no haya categoria detectada en el objetivo
    const perfilAbierto = extraerPerfilProducto('Collar artesanal oro 18k');
    expect(perfilAbierto.categoria).toBeNull();
    expect(
      evaluarCoincidenciaProducto(
        perfilAbierto,
        {
          producto_encontrado: 'Lavadora Whirlpool 19 Kg',
          precio_contado: 249000,
          moneda: 'CRC',
          url_fuente: 'https://www.gollo.com/lavadora-whirlpool',
        },
        '',
        { precioObjetivoCrc: 60000 }
      ).motivo_clasificacion
    ).toBe('categoria_cruzada');

    // Catalogo SQL con electrodomesticos debe devolver [] para GTA 6
    const mockCatalogoElectro = {
      findAll: jest.fn().mockResolvedValue([
        {
          id: 99,
          nombre_producto: 'Lavadora Automatica LG TurboDrum 19 Kg',
          categoria: 'Linea Blanca',
          precio_contado: '229900.00',
          moneda: 'CRC',
          url_fuente: 'https://www.unimart.com/products/lavadora-lg',
          verificado_en: new Date(),
          comercio: { nombre_comercial: 'Unimart Costa Rica' },
        },
      ]),
    };

    const resGta = await compararPreciosComercios({
      usuarioId: 1,
      nombreProducto: 'GTA 6',
      moneda: 'CRC',
      precioContado: 49000,
      verificarUrlImpl: jest.fn().mockResolvedValue({ valida: true, status: 200, motivo: 'ok' }),
      modelos: {
        ejecutarAgenteBusqueda: jest.fn().mockResolvedValue({
          datos: {
            resultados: [
              {
                comercio_nombre: 'Unimart',
                producto_encontrado: 'Lavadora Automatica LG 19 Kg',
                precio_contado: 229900,
                moneda: 'CRC',
                url_fuente: 'https://www.unimart.com/products/lavadora-lg',
              },
            ],
          },
          executedTools: [{ url: 'https://www.unimart.com/products/lavadora-lg' }],
        }),
        CatalogoPrecioReferencial: mockCatalogoElectro,
      },
    });
    expect(resGta.resultados).toEqual([]);
    expect(resGta.resumen_coincidencia.descartados_categoria).toBeGreaterThanOrEqual(1);

    // Con candidato valido en categoria herramienta si acepta cuando coincide categoria y rango de precio
    const resTaladro = await compararPreciosComercios({
      usuarioId: 1,
      nombreProducto: 'Taladro inalambrico DeWalt 20V',
      moneda: 'CRC',
      precioContado: 95000,
      verificarUrlImpl: jest.fn().mockResolvedValue({
        valida: true,
        status: 200,
        urlFinal: 'https://www.ferreteriademo.cr/taladro-dewalt-20v',
        tituloHtml: 'Taladro Inalambrico DeWalt 20V Max',
        motivo: 'ok',
      }),
      modelos: {
        ejecutarAgenteBusqueda: jest
          .fn()
          .mockResolvedValueOnce({
            datos: {
              resultados: [
                {
                  comercio_nombre: 'Ferreteria Demo CR',
                  producto_encontrado: 'Taladro Inalambrico DeWalt 20V',
                  precio_contado: 92500,
                  moneda: 'CRC',
                  url_fuente: 'https://www.ferreteriademo.cr/taladro-dewalt-20v',
                },
              ],
            },
            executedTools: [{ url: 'https://www.ferreteriademo.cr/taladro-dewalt-20v' }],
          })
          .mockResolvedValue({ datos: { resultados: [] }, executedTools: [] }),
        CatalogoPrecioReferencial: mockCatalogoElectro,
      },
    });
    expect(resTaladro.resultados).toHaveLength(1);
    expect(resTaladro.resultados[0].comercio_nombre).toBe('Ferreteria Demo CR');
  });

  test('buscador abierto CR: normalizarTextoComparacion, sinonimos, romanos, esComercioDigitalCostaRica, WAF y 48KB', async () => {
    // 1. Numeros romanos aislados -> arabigos sin corromper iPhone ni 20V
    expect(normalizarTextoComparacion('')).toBe('');
    const normGtaVi = normalizarTextoComparacion('Grand Theft Auto VI - Edición Estándar');
    expect(normGtaVi).toContain('grand theft auto 6');
    expect(normGtaVi).toContain('gta');

    const normTaladro = normalizarTextoComparacion('Taladro DeWalt 20V iPhone 16 Generación IV');
    expect(normTaladro).toContain('20v');
    expect(normTaladro).toContain('iphone 16');
    expect(normTaladro).toContain('generacion 4');

    expect(normalizarTextoComparacion('PlayStation 5 vs Nintendo Switch OLED')).toContain('ps5');
    expect(normalizarTextoComparacion('Smart TV Samsung 55 pantalla')).toContain('televisor');
    expect(normalizarTextoComparacion('Laptop Dell portatil')).toContain('laptop');
    expect(normalizarTextoComparacion('Refrigeradora LG refri')).toContain('refrigerador');

    // 2. Equivalencia Grand Theft Auto VI <-> GTA 6 PS5 - Edicion Estandar y rango 0.15x..4.0x
    const perfilGtaVi = extraerPerfilProducto('Grand Theft Auto VI');
    expect(perfilGtaVi.categoria).toBe('videojuego');
    expect(
      evaluarCoincidenciaProducto(
        perfilGtaVi,
        {
          producto_encontrado: 'GTA 6 PS5 - Edición Estándar',
          precio_contado: 49900,
          moneda: 'CRC',
          url_fuente: 'https://www.tiendajuegos.co.cr/gta-6-ps5',
        },
        '',
        { precioObjetivoCrc: 50000 }
      ).aceptado
    ).toBe(true);

    expect(
      evaluarCoincidenciaProducto(
        perfilGtaVi,
        {
          producto_encontrado: 'Grand Theft Auto 6',
          precio_contado: 170000,
          moneda: 'CRC',
          url_fuente: 'https://www.tiendacr.cr/grand-theft-auto-6',
        },
        '',
        { precioObjetivoCrc: 50000 }
      ).aceptado
    ).toBe(true);

    expect(
      evaluarCoincidenciaProducto(
        perfilGtaVi,
        {
          producto_encontrado: 'Grand Theft Auto 6',
          precio_contado: 210000,
          moneda: 'CRC',
          url_fuente: 'https://www.tiendacr.cr/grand-theft-auto-6-edicion',
        },
        '',
        { precioObjetivoCrc: 50000 }
      ).motivo_clasificacion
    ).toBe('precio_fuera_de_rango');

    expect(
      evaluarCoincidenciaProducto(
        perfilGtaVi,
        {
          producto_encontrado: 'Lavadora LG 19 kg',
          precio_contado: 249000,
          moneda: 'CRC',
          url_fuente: 'https://www.gollo.com/lavadora-lg',
        },
        '',
        { precioObjetivoCrc: 50000 }
      ).motivo_clasificacion
    ).toBe('categoria_cruzada');

    expect(
      evaluarCoincidenciaProducto(
        perfilGtaVi,
        {
          producto_encontrado: 'Consola PlayStation 5 Slim',
          precio_contado: 315000,
          moneda: 'CRC',
          url_fuente: 'https://extremetechcr.com/consola-ps5-slim',
        },
        '',
        { precioObjetivoCrc: 50000 }
      ).motivo_clasificacion
    ).toBe('categoria_cruzada');

    // 3. construirEstrategiasBusqueda maneja fallback sin nombreProducto ni categoria
    const estSinNombre = construirEstrategiasBusqueda({
      marca: 'dewalt',
      codigosModelo: ['dcd778'],
      tokensDistintivos: ['taladro'],
    });
    expect(estSinNombre[0].consulta_guia).toContain('dewalt dcd778 taladro');
    const estVacio = construirEstrategiasBusqueda({});
    expect(estVacio[0].consulta_guia).toContain('producto');
    const estSmartTv = construirEstrategiasBusqueda(
      extraerPerfilProducto('Smart TV LG 55'),
      'Smart TV LG 55'
    );
    expect(estSmartTv[1].consulta_guia).toContain('pantalla LG 55');

    // 4. esComercioDigitalCostaRica: .cr, .co.cr, conocidos CR, .com con senales CR vs desconocidos/invalidos
    expect(esComercioDigitalCostaRica('')).toBe(false);
    expect(esComercioDigitalCostaRica('con espacios')).toBe(false);
    expect(esComercioDigitalCostaRica('https://[invalida')).toBe(false);
    expect(esComercioDigitalCostaRica('https://tienda-gamer.cr/gta-6')).toBe(true);
    expect(esComercioDigitalCostaRica('https://ferreteria.co.cr/dewalt')).toBe(true);
    expect(esComercioDigitalCostaRica('unimart.com')).toBe(true);
    expect(esComercioDigitalCostaRica('https://tiendanueva.com/cr/producto/taladro')).toBe(true);
    expect(
      esComercioDigitalCostaRica(
        'https://comerdiolocal.com/producto/gta',
        '<html><body>Precio ₡49,900 colones envio Costa Rica SINPE</body></html>'
      )
    ).toBe(true);
    expect(esComercioDigitalCostaRica('https://store.example.net/item', '<html>No signal</html>')).toBe(false);
    expect(esComercioDigitalCostaRica('https://tiendaejemplo.xyz/item')).toBe(false);

    // 5. verificarUrlEnVivo acepta WAF 403/429 para comercios CR o executed_tools y lee 48KB
    const dnsPublico = jest.fn().mockResolvedValue([{ address: '104.21.10.2', family: 4 }]);
    const fetch429 = jest.fn().mockResolvedValue({ status: 429, body: { cancel: jest.fn() } });
    const resWafExecuted = await verificarUrlEnVivo('https://nuevatiendagamers.com/producto/gta-6', {
      fetchImpl: fetch429,
      lookupImpl: dnsPublico,
      permitirWaf403: true,
      desdeExecutedTools: true,
      tieneSenalCostaRica: true,
    });
    expect(resWafExecuted.valida).toBe(true);
    expect(resWafExecuted.motivo).toBe('waf_comercio_cr');

    // Mantiene rechazo si es URL de listado generico aunque responda 403
    const fetch403Listado = jest.fn().mockResolvedValue({ status: 403, body: { cancel: jest.fn() } });
    const resWafListado = await verificarUrlEnVivo('https://tienda.cr/search?q=gta', {
      fetchImpl: fetch403Listado,
      lookupImpl: dnsPublico,
      permitirWaf403: true,
      desdeExecutedTools: true,
    });
    expect(resWafListado.valida).toBe(false);
    expect(resWafListado.motivo).toBe('url_listado_generico');

    // Lectura de fragmento HTML hasta 48 KB (49152 bytes) con og:type product despues de 26 KB
    const html40Kb = `${' '.repeat(28000)}<meta property="og:type" content="product"><title>GTA 6 PS5</title>`;
    const res48Kb = await verificarUrlEnVivo('https://gaming.co.cr/producto/gta-6', {
      fetchImpl: jest.fn().mockResolvedValue({
        status: 200,
        text: async () => html40Kb,
      }),
      lookupImpl: dnsPublico,
    });
    expect(res48Kb.valida).toBe(true);
    expect(res48Kb.tituloHtml).toBe('GTA 6 PS5');
  });

  test('blindaje anti-SPA-404, WAF sin slug, clasificacion exacta sin codigo de modelo y refinamiento en primera pasada', async () => {
    const dnsPublico = jest.fn().mockResolvedValue([{ address: '104.21.10.2', family: 4 }]);
    const perfilGta = extraerPerfilProducto('Grand Theft Auto VI');
    expect(perfilGta.tieneCodigoModelo).toBe(false);
    expect(productoTieneCodigoModelo('Grand Theft Auto VI')).toBe(false);
    expect(productoTieneCodigoModelo('Refrigeradora Samsung RT38DG6224S9AP 14 pies')).toBe(true);

    // 1. URLs parametricas opacas vs slugs descriptivos
    expect(
      esUrlProductoParametricaOpaca('https://tiendavertigo.com/product?referenceCode=710425676314')
    ).toBe(true);
    expect(
      esUrlProductoParametricaOpaca('https://tiendavertigo.com/es/item?id=99812')
    ).toBe(true);
    expect(
      esUrlProductoParametricaOpaca(
        'https://www.pacifiko.cr/compras-en-linea/dewalt-taladro-20v?pid=YjgwMWIzMz'
      )
    ).toBe(false);
    expect(
      esUrlProductoParametricaOpaca(
        'https://videojuegoshaven.com/producto/grand-theft-auto-vi-ps5-preventa/'
      )
    ).toBe(false);
    expect(esUrlProductoParametricaOpaca('url-invalida')).toBe(false);

    // 2. Caso real video_1.mp4: Vertigo devuelve HTTP 200 con cascaron React vacio sin evidencia del juego -> BLOQUEADO
    const htmlCascaronVertigo =
      '<!doctype html><html><head><title>Vertigo</title></head><body><div id="root"></div><noscript>Habilitar JavaScript</noscript></body></html>';
    const metaCascaron = extraerMetadatosHtml(htmlCascaronVertigo);
    expect(metaCascaron.esCascaronSpaVacio).toBe(true);
    expect(metaCascaron.tieneEsquemaProducto).toBe(false);

    const resVertigoDirecto = await verificarUrlEnVivo(
      'https://tiendavertigo.com/product?referenceCode=710425676314',
      {
        fetchImpl: jest.fn().mockResolvedValue({
          status: 200,
          text: async () => htmlCascaronVertigo,
        }),
        lookupImpl: dnsPublico,
        perfilObjetivo: perfilGta,
      }
    );
    expect(resVertigoDirecto.valida).toBe(false);
    expect(resVertigoDirecto.motivo).toBe('spa_soft_404_sin_evidencia');

    // Redireccion hacia /page-not-found -> rechazada como soft_404
    const resPageNotFound = await verificarUrlEnVivo('https://tiendavertigo.com/page-not-found', {
      fetchImpl: jest.fn(),
      lookupImpl: dnsPublico,
    });
    expect(resPageNotFound.valida).toBe(false);
    expect(resPageNotFound.motivo).toBe('soft_404');

    // 3. WAF 403 sobre URL parametrica opaca -> RECHAZADO; WAF 403 con slug del producto -> ACEPTADO si viene de executed_tools
    const fetch403 = jest.fn().mockResolvedValue({ status: 403, body: { cancel: jest.fn() } });
    const resWafOpaca = await verificarUrlEnVivo(
      'https://tiendavertigo.com/product?referenceCode=710425676314',
      {
        fetchImpl: fetch403,
        lookupImpl: dnsPublico,
        permitirWaf403: true,
        desdeExecutedTools: true,
        tieneSenalCostaRica: true,
        perfilObjetivo: perfilGta,
      }
    );
    expect(resWafOpaca.valida).toBe(false);
    expect(resWafOpaca.motivo).toBe('waf_url_opaca_sin_evidencia');

    const resWafSlugAjeno = await verificarUrlEnVivo('https://tienda.cr/productos/oferta-semanal', {
      fetchImpl: fetch403,
      lookupImpl: dnsPublico,
      permitirWaf403: true,
      desdeExecutedTools: true,
      perfilObjetivo: perfilGta,
    });
    expect(resWafSlugAjeno.valida).toBe(false);
    expect(resWafSlugAjeno.motivo).toBe('waf_slug_sin_evidencia');

    const resWafSlugReal = await verificarUrlEnVivo(
      'https://videojuegoshaven.com/producto/grand-theft-auto-vi-ps5/',
      {
        fetchImpl: fetch403,
        lookupImpl: dnsPublico,
        permitirWaf403: true,
        desdeExecutedTools: true,
        tieneSenalCostaRica: true,
        perfilObjetivo: perfilGta,
      }
    );
    expect(resWafSlugReal.valida).toBe(true);
    expect(resWafSlugReal.motivo).toBe('waf_comercio_cr');

    // 4. Evaluacion estricta: nunca aceptar producto inventado por LLM si HTML real no lo respalda
    expect(
      evaluarCoincidenciaProducto(
        perfilGta,
        {
          comercio_nombre: 'Vertigo',
          producto_encontrado: 'Grand Theft Auto VI PS5',
          precio_contado: 49500,
          moneda: 'CRC',
          url_fuente: 'https://tiendavertigo.com/product?referenceCode=710425676314',
          origen: 'busqueda_web',
        },
        'Vertigo',
        {
          precioObjetivoCrc: 50000,
          esCascaronSpaVacio: true,
          evidenciaHtmlExtraida: true,
        }
      ).aceptado
    ).toBe(false);

    // 5. Clasificacion sin codigo de modelo: "Grand Theft Auto VI PS5" -> modelo_exacto; "GTA V PS5" -> similar
    expect(
      evaluarCoincidenciaProducto(
        perfilGta,
        {
          comercio_nombre: 'Videojuegos Haven',
          producto_encontrado: 'Grand Theft Auto VI PS5',
          precio_contado: 43000,
          moneda: 'CRC',
          url_fuente: 'https://videojuegoshaven.com/producto/grand-theft-auto-vi-ps5-preventa/',
          origen: 'busqueda_web',
        },
        'Grand Theft Auto VI PS5 | Videojuegos Haven',
        {
          precioObjetivoCrc: 50000,
          ogTitle: 'Grand Theft Auto VI PS5',
          h1Texto: 'Grand Theft Auto VI PS5',
          evidenciaHtmlExtraida: true,
        }
      )
    ).toEqual({
      aceptado: true,
      nivel_coincidencia: 'modelo_exacto',
      motivo_clasificacion: 'Mismo producto identificado',
    });

    expect(
      evaluarCoincidenciaProducto(
        perfilGta,
        {
          comercio_nombre: 'Tienda Gamer',
          producto_encontrado: 'Grand Theft Auto V PS5',
          precio_contado: 25000,
          moneda: 'CRC',
          url_fuente: 'https://tiendagamer.co.cr/producto/grand-theft-auto-v-ps5',
          origen: 'busqueda_web',
        },
        'Grand Theft Auto V PS5',
        {
          precioObjetivoCrc: 50000,
          ogTitle: 'Grand Theft Auto V PS5',
          evidenciaHtmlExtraida: true,
        }
      )
    ).toEqual({
      aceptado: true,
      nivel_coincidencia: 'similar',
      motivo_clasificacion: 'Alternativa comparable dentro de la misma categoría',
    });

    // 6. Integracion end-to-end: bloquea Vertigo SPA-404 en la consulta consolidada y devuelve Haven + Outlet como modelo_exacto
    const mockBusquedaRefinada = jest.fn().mockResolvedValueOnce({
      ok: true,
      datos: {
        resultados: [
          {
            comercio_nombre: 'Vertigo',
            producto_encontrado: 'Grand Theft Auto VI PS5',
            precio_contado: 49500,
            moneda: 'CRC',
            url_fuente: 'https://tiendavertigo.com/product?referenceCode=710425676314',
          },
          {
            comercio_nombre: 'Videojuegos Haven',
            producto_encontrado: 'Grand Theft Auto VI PS5',
            precio_contado: 43000,
            moneda: 'CRC',
            url_fuente: 'https://videojuegoshaven.com/producto/grand-theft-auto-vi-ps5-preventa/',
          },
          {
            comercio_nombre: 'Videojuegos Outlet',
            producto_encontrado: 'Grand Theft Auto VI - Edición Standard',
            precio_contado: 45900,
            moneda: 'CRC',
            url_fuente: 'https://videojuegosoutlet.com/products/grand-theft-auto-vi-edicion-standard',
          },
        ],
      },
      executedTools: [
        {
          urls: [
            'https://tiendavertigo.com/product?referenceCode=710425676314',
            'https://videojuegoshaven.com/producto/grand-theft-auto-vi-ps5-preventa/',
            'https://videojuegosoutlet.com/products/grand-theft-auto-vi-edicion-standard',
          ],
        },
      ],
    });

    const fetchMultiReal = jest.fn(async (url) => {
      if (url.includes('tiendavertigo.com')) {
        return { status: 200, text: async () => htmlCascaronVertigo };
      }
      if (url.includes('videojuegoshaven.com')) {
        return {
          status: 200,
          text: async () =>
            '<html><head><title>Grand Theft Auto VI PS5 - Preventa</title><meta property="og:type" content="product" /><meta property="og:title" content="Grand Theft Auto VI PS5" /></head><body><h1>Grand Theft Auto VI PS5</h1><span>₡43,000</span><button>Agregar al carrito</button></body></html>',
        };
      }
      return {
        status: 200,
        text: async () =>
          '<html><head><title>Grand Theft Auto VI - Edición Standard</title><meta property="og:type" content="product" /></head><body><h1>Grand Theft Auto VI</h1><span>₡45,900</span><button>Agregar al carrito</button></body></html>',
      };
    });

    const resGtaCompleto = await compararPreciosComercios({
      usuarioId: 1,
      nombreProducto: 'Grand Theft Auto VI',
      precioContado: 50000,
      moneda: 'CRC',
      verificarUrlImpl: (u, opts) =>
        verificarUrlEnVivo(u, { ...opts, fetchImpl: fetchMultiReal, lookupImpl: dnsPublico }),
      modelos: {
        ejecutarAgenteBusqueda: mockBusquedaRefinada,
        CatalogoPrecioReferencial: { findAll: jest.fn().mockResolvedValue([]) },
      },
    });

    expect(mockBusquedaRefinada).toHaveBeenCalledTimes(1);
    expect(resGtaCompleto.resultados.some((r) => r.url_fuente.includes('tiendavertigo.com'))).toBe(false);
    expect(resGtaCompleto.resultados).toHaveLength(2);
    expect(resGtaCompleto.resultados.every((r) => r.nivel_coincidencia === 'modelo_exacto')).toBe(true);
    expect(resGtaCompleto.resumen_coincidencia).toEqual({
      exactos: 2,
      similares: 0,
      descartados_categoria: 0,
      descartados_enlace: 1,
      tiene_codigo_modelo: false,
    });
    expect(verificarEvidenciaRealEnPagina(null, {})).toBe(false);
  });

  test('reingenieria multi-tienda CR: .com WAF 403/429, aislamiento de widgets, bloqueo extranjeros, interseccion normalizada y rescate/failover 429', async () => {
    const dnsPublico = jest.fn().mockResolvedValue([{ address: '104.21.10.2', family: 4 }]);
    const perfilGta = extraerPerfilProducto('Grand Theft Auto VI');

    // 1. Tienda Haven WooCommerce HTTP 200 con metaDescription mencionando "Consolas, Accesorios" -> ACEPTADO y modelo_exacto
    const htmlHavenWoo = `
      <html>
        <head>
          <title>Grand Theft Auto VI PS5 - Haven Costa Rica</title>
          <meta property="og:title" content="Grand Theft Auto VI PS5 - Haven Costa Rica" />
          <meta property="og:type" content="product" />
          <meta property="product:price:amount" content="43000" />
          <meta property="product:price:currency" content="CRC" />
          <meta name="description" content="Compra videojuegos, Consolas, Accesorios y controles en Haven Costa Rica." />
        </head>
        <body><h1>Grand Theft Auto VI PS5</h1><span class="woocommerce-Price-amount">₡43,000</span></body>
      </html>
    `;
    const checkHaven = await verificarUrlEnVivo(
      'https://videojuegoshaven.com/producto/grand-theft-auto-vi-ps5-preventa/',
      {
        fetchImpl: jest.fn().mockResolvedValue({ status: 200, text: async () => htmlHavenWoo }),
        lookupImpl: dnsPublico,
        perfilObjetivo: perfilGta,
      }
    );
    expect(checkHaven.valida).toBe(true);
    expect(checkHaven.precioHtml).toBe(43000);
    expect(checkHaven.monedaHtml).toBe('CRC');
    expect(
      evaluarCoincidenciaProducto(
        perfilGta,
        {
          comercio_nombre: 'Videojuegos Haven',
          producto_encontrado: 'Grand Theft Auto VI PS5',
          precio_contado: 43000,
          moneda: 'CRC',
          url_fuente: checkHaven.urlFinal,
          origen: 'busqueda_web',
        },
        checkHaven.tituloHtml,
        {
          precioObjetivoCrc: 50000,
          ogTitle: checkHaven.ogTitle,
          h1Texto: checkHaven.h1Texto,
          metaDescription: checkHaven.metaDescription,
          textoVisibleHtml: checkHaven.textoVisibleHtml,
          evidenciaHtmlExtraida: true,
        }
      )
    ).toEqual({
      aceptado: true,
      nivel_coincidencia: 'modelo_exacto',
      motivo_clasificacion: 'Mismo producto identificado',
    });

    // Haven en WAF 403 desde executed_tools con moneda CRC -> ACEPTADO
    const fetch403 = jest.fn().mockResolvedValue({ status: 403, body: { cancel: jest.fn() } });
    expect(
      (
        await verificarUrlEnVivo('https://videojuegoshaven.com/producto/grand-theft-auto-vi-ps5-preventa/', {
          fetchImpl: fetch403,
          lookupImpl: dnsPublico,
          permitirWaf403: true,
          desdeExecutedTools: true,
          tieneSenalCostaRica: true,
          perfilObjetivo: perfilGta,
        })
      ).valida
    ).toBe(true);

    // 2. Vicortech Shopify HTTP 200 con "Comprados juntos: Headset, Control" en body y WAF 429 CRC -> ACEPTADO y modelo_exacto
    const htmlVicortech = `
      <html>
        <head>
          <title>Videojuego Grand Theft Auto VI GTA 6 para PlayStation 5 | Tienda Vicortech</title>
          <meta property="og:title" content="Videojuego Grand Theft Auto VI GTA 6 para PlayStation 5" />
          <script type="application/ld+json">{"@type":"Product","offers":{"price":"48600","priceCurrency":"CRC"}}</script>
        </head>
        <body>
          <h1>Videojuego Grand Theft Auto VI GTA 6 para PlayStation 5</h1>
          <aside>Comprados juntos: Headset Gamer, Control PS5 DualSense, Consolas</aside>
        </body>
      </html>
    `;
    const checkVicortech = await verificarUrlEnVivo(
      'https://tiendavicortech.com/products/videojuego-grand-theft-auto-vi-gta-6-para-playstation-5',
      {
        fetchImpl: jest.fn().mockResolvedValue({ status: 200, text: async () => htmlVicortech }),
        lookupImpl: dnsPublico,
        perfilObjetivo: perfilGta,
      }
    );
    expect(checkVicortech.valida).toBe(true);
    expect(checkVicortech.precioHtml).toBe(48600);
    expect(
      evaluarCoincidenciaProducto(
        perfilGta,
        {
          comercio_nombre: 'Tienda Vicortech',
          producto_encontrado: 'Videojuego Grand Theft Auto VI GTA 6 para PlayStation 5',
          precio_contado: 48600,
          moneda: 'CRC',
          url_fuente: checkVicortech.urlFinal,
          origen: 'busqueda_web',
        },
        checkVicortech.tituloHtml,
        {
          precioObjetivoCrc: 50000,
          ogTitle: checkVicortech.ogTitle,
          h1Texto: checkVicortech.h1Texto,
          metaDescription: checkVicortech.metaDescription,
          textoVisibleHtml: checkVicortech.textoVisibleHtml,
          evidenciaHtmlExtraida: true,
        }
      ).nivel_coincidencia
    ).toBe('modelo_exacto');

    const fetch429 = jest.fn().mockResolvedValue({ status: 429, body: { cancel: jest.fn() } });
    expect(
      (
        await verificarUrlEnVivo(
          'https://tiendavicortech.com/products/videojuego-grand-theft-auto-vi-gta-6-para-playstation-5',
          {
            fetchImpl: fetch429,
            lookupImpl: dnsPublico,
            permitirWaf403: true,
            desdeExecutedTools: true,
            tieneSenalCostaRica: true,
            perfilObjetivo: perfilGta,
          }
        )
      ).valida
    ).toBe(true);

    // 3. Vertigo SPA vacio (200 y WAF 403) + Control PS5 (accesorio) + Amazon/IGN -> RECHAZADOS
    const checkVertigoSpa = await verificarUrlEnVivo(
      'https://www.tiendavertigo.com/product?referenceCode=710425676314',
      {
        fetchImpl: jest.fn().mockResolvedValue({
          status: 200,
          text: async () => '<html><head><title>Vertigo</title></head><body><div id="root"></div></body></html>',
        }),
        lookupImpl: dnsPublico,
        perfilObjetivo: perfilGta,
      }
    );
    expect(checkVertigoSpa.valida).toBe(false);

    const checkVertigoWaf = await verificarUrlEnVivo(
      'https://www.tiendavertigo.com/product?referenceCode=710425676314',
      {
        fetchImpl: fetch403,
        lookupImpl: dnsPublico,
        permitirWaf403: true,
        desdeExecutedTools: true,
        tieneSenalCostaRica: true,
        perfilObjetivo: perfilGta,
      }
    );
    expect(checkVertigoWaf.valida).toBe(false);

    expect(
      evaluarCoincidenciaProducto(
        perfilGta,
        {
          comercio_nombre: 'Haven',
          producto_encontrado: 'Control PS5 Grand Theft Auto VI',
          precio_contado: 45000,
          moneda: 'CRC',
          url_fuente: 'https://videojuegoshaven.com/producto/control-ps5-grand-theft-auto-vi/',
        },
        ''
      )
    ).toEqual({
      aceptado: false,
      nivel_coincidencia: null,
      motivo_clasificacion: 'accesorio_o_repuesto',
    });

    expect(esDominioNoComercialOExtranjero('https://www.amazon.com/dp/B0EXAMPLE')).toBe(true);
    expect(esDominioNoComercialOExtranjero('https://www.ign.com/games/grand-theft-auto-vi')).toBe(true);
    expect(esDominioNoComercialOExtranjero('https://www.walmart.co.cr/tv')).toBe(false);
    expect((await verificarUrlEnVivo('https://www.amazon.com/dp/B0EXAMPLE', { lookupImpl: dnsPublico })).motivo).toBe(
      'dominio_no_comercial_o_extranjero'
    );
    expect(
      evaluarCoincidenciaProducto(perfilGta, {
        producto_encontrado: 'Grand Theft Auto VI',
        url_fuente: 'https://www.ign.com/games/grand-theft-auto-vi',
      }).motivo_clasificacion
    ).toBe('dominio_no_comercial_o_extranjero');

    // 4. Interseccion normalizada (www., barra final y srsltid) + rescate desde executed_tools + extraccion de precio
    expect(
      normalizarUrlComparacion('https://www.tiendavicortech.com/products/gta-6/?srsltid=abc&utm_source=x#top')
    ).toBe('https://tiendavicortech.com/products/gta-6');
    expect(normalizarUrlComparacion('no-es-url')).toBe('');

    const executedSample = [
      {
        search_results: {
          results: [
            {
              title: 'Grand Theft Auto VI PS5 | Tienda Vicortech',
              url: 'https://www.tiendavicortech.com/products/videojuego-grand-theft-auto-vi-gta-6-para-playstation-5/?srsltid=XYZ',
              content: 'Preventa Costa Rica precio ₡48 600 envio todo el pais',
            },
            {
              title: 'Metro Exodus PS5 | Soporte Consolas',
              url: 'https://soporteconsolascr.com/products/metro-exodus-playstation-5-copia',
              content: 'Precio ₡25,000',
            },
            {
              title: 'Amazon',
              url: 'https://www.amazon.com/dp/B0EXAMPLE',
              content: '$69.99',
            },
          ],
        },
      },
    ];
    const filtradosNorm = filtrarResultadosVerificados(
      [
        {
          comercio_nombre: 'Tienda Vicortech',
          producto_encontrado: 'Grand Theft Auto VI PS5',
          precio_contado: 48600,
          moneda: 'CRC',
          url_fuente: 'https://tiendavicortech.com/products/videojuego-grand-theft-auto-vi-gta-6-para-playstation-5',
        },
        {
          comercio_nombre: 'Amazon',
          producto_encontrado: 'GTA VI',
          precio_contado: 70,
          moneda: 'USD',
          url_fuente: 'https://www.amazon.com/dp/B0EXAMPLE',
        },
      ],
      extraerUrlsDeExecutedTools(executedSample),
      5
    );
    expect(filtradosNorm).toHaveLength(1);
    expect(filtradosNorm[0].comercio_nombre).toBe('Tienda Vicortech');

    const rescatados = extraerCandidatosRescateDeExecutedTools(executedSample, perfilGta, []);
    expect(rescatados).toHaveLength(1);
    expect(rescatados[0].precio_contado).toBe(48600);
    expect(rescatados[0].comercio_nombre).toBe('Tienda Vicortech');
    expect(extraerPrecioDeTexto('29.900 colones en Costa Rica')).toEqual({ precio: 29900, moneda: 'CRC' });
    expect(extraerPrecioDeTexto('₡43500,50')).toEqual({ precio: 43500.5, moneda: 'CRC' });
    expect(extraerPrecioDeTexto('US$ 69.99')).toEqual({ precio: 69.99, moneda: 'USD' });
    expect(limpiarTituloProductoPrincipal('Grand Theft Auto VI PS5 - Haven Costa Rica')).toBe(
      'Grand Theft Auto VI PS5'
    );
    expect(
      extraerMetadatosHtml('<div class="woocommerce-price-amount">₡15,000</div>').tieneEsquemaProducto
    ).toBe(true);
    expect(
      verificarEvidenciaRealEnPagina(extraerPerfilProducto('Refrigeradora Samsung'), {
        urlFinal: 'https://www.gollo.com/refrigeradora-samsung',
        tituloHtml: 'Refrigeradora Samsung',
      })
    ).toBe(true);
    expect(
      (
        await verificarUrlEnVivo('https://www.unimart.com/products/samsung-rt38dg6224s9ap', {
          fetchImpl: fetch403,
          lookupImpl: dnsPublico,
          permitirWaf403: true,
          desdeExecutedTools: true,
          perfilObjetivo: extraerPerfilProducto('Refrigeradora Samsung RT38DG6224S9AP'),
        })
      ).valida
    ).toBe(true);

    // Rescate sin precio en snippet -> obtiene precio real desde HTML y descarta si HTML no trae precio
    const mockRescateSinSnippet = jest
      .fn()
      .mockResolvedValueOnce({
        datos: { resultados: [] },
        executedTools: [
          {
            url: 'https://videojuegoshaven.com/producto/grand-theft-auto-vi-ps5-preventa/',
            search_results: {
              results: [
                {
                  title: 'Grand Theft Auto VI PS5',
                  url: 'https://videojuegoshaven.com/producto/grand-theft-auto-vi-ps5-preventa/',
                  content: 'Disponible para reserva en Costa Rica',
                },
                {
                  title: 'Grand Theft Auto VI Digital',
                  url: 'https://tiendasinprecio.co.cr/producto/grand-theft-auto-vi-ps5/',
                  content: 'Costa Rica',
                },
              ],
            },
          },
        ],
      })
      .mockResolvedValue({ datos: { resultados: [] }, executedTools: [] });

    const resConRescateHtml = await compararPreciosComercios({
      usuarioId: 1,
      nombreProducto: 'Grand Theft Auto VI',
      precioContado: 50000,
      moneda: 'CRC',
      verificarUrlImpl: jest.fn(async (url) => ({
        valida: true,
        status: 200,
        urlFinal: url,
        motivo: 'ok',
        tituloHtml: url.includes('haven')
          ? 'Grand Theft Auto VI PS5 - Haven Costa Rica'
          : 'Grand Theft Auto VI PS5',
        ogTitle: 'Grand Theft Auto VI PS5',
        precioHtml: url.includes('haven') ? 43000 : null,
        monedaHtml: url.includes('haven') ? 'CRC' : null,
        evidenciaHtmlExtraida: true,
      })),
      modelos: {
        ejecutarAgenteBusqueda: mockRescateSinSnippet,
        CatalogoPrecioReferencial: { findAll: jest.fn().mockResolvedValue([]) },
      },
    });
    expect(resConRescateHtml.resultados).toHaveLength(1);
    expect(resConRescateHtml.resultados[0].comercio_nombre).toBe('Haven Costa Rica');
    expect(resConRescateHtml.resultados[0].precio_contado).toBe(43000);

    // 6. Bloquea paginas de categoria/archivo (/consolas/playstation-5/, "Categoría:") y tiendas USD extranjeras sin senal CR
    expect(esUrlListadoGenerico('https://videojuegosomega.com/consolas/playstation-5/')).toBe(true);
    expect(esUrlListadoGenerico('https://intekcr.com/product/consola-sony-ps5-slim-digital-core-825gb/')).toBe(false);
    expect(detectarHtmlListadoGenerico('<html><head><title>Categoría: PlayStation 5</title></head><body></body></html>')).toBe(true);
    expect(detectarHtmlListadoGenerico('<html><body class="archive tax-product_cat"><h1>Consolas</h1></body></html>')).toBe(true);

    const mockFiltroPrecision = jest
      .fn()
      .mockResolvedValueOnce({
        datos: {
          resultados: [
            {
              comercio_nombre: 'Game Brothers Store',
              producto_encontrado: 'Grand Theft Auto VI',
              precio_contado: 79.99,
              moneda: 'USD',
              url_fuente: 'https://www.gamebrothersstore.com/producto/grand-theft-auto-vi/',
            },
            {
              comercio_nombre: 'Omega',
              producto_encontrado: 'Categoría: Grand Theft Auto VI',
              precio_contado: 45000,
              moneda: 'CRC',
              url_fuente: 'https://videojuegosomega.com/productos/gta-6-ps5/',
            },
          ],
        },
        executedTools: [
          {
            url: 'https://www.gamebrothersstore.com/producto/grand-theft-auto-vi/',
          },
          {
            url: 'https://videojuegosomega.com/productos/gta-6-ps5/',
          },
        ],
      })
      .mockResolvedValue({ datos: { resultados: [] }, executedTools: [] });

    limpiarCacheComparador();
    const resSinExtranjeraNiCat = await compararPreciosComercios({
      usuarioId: 1,
      nombreProducto: 'Grand Theft Auto VI',
      precioContado: 50000,
      moneda: 'CRC',
      verificarUrlImpl: jest.fn(async (url) => ({
        valida: true,
        status: 200,
        urlFinal: url,
        motivo: 'ok',
        tituloHtml: 'Grand Theft Auto VI - Game Brothers Store',
        ogTitle: 'Grand Theft Auto VI',
        textoVisibleHtml: 'US$ 79.99 add to cart shipping',
        evidenciaHtmlExtraida: true,
      })),
      modelos: {
        ejecutarAgenteBusqueda: mockFiltroPrecision,
        CatalogoPrecioReferencial: { findAll: jest.fn().mockResolvedValue([]) },
      },
    });
    expect(resSinExtranjeraNiCat.resultados).toEqual([]);
    expect(resSinExtranjeraNiCat.enlaces_descartados).toBe(2);

    // 5. Failover automatico de groqClient ante 429 hacia openai/gpt-oss-20b
    const err429 = Object.assign(new Error('Rate limit reached TPD'), { status: 429 });
    const mockChatCompletions = jest
      .fn()
      .mockRejectedValueOnce(err429)
      .mockResolvedValueOnce({
        choices: [
          {
            message: {
              content: JSON.stringify({
                resultados: [
                  {
                    comercio_nombre: 'Haven',
                    producto_encontrado: 'Grand Theft Auto VI PS5',
                    precio_contado: 43000,
                    moneda: 'CRC',
                    url_fuente: 'https://videojuegoshaven.com/producto/grand-theft-auto-vi-ps5-preventa/',
                  },
                ],
              }),
              executed_tools: [{ url: 'https://videojuegoshaven.com/producto/grand-theft-auto-vi-ps5-preventa/' }],
            },
          },
        ],
        usage: { prompt_tokens: 100, completion_tokens: 50 },
      });

    const spyBit = jest.spyOn(BitacoraAgenteIa, 'create').mockResolvedValue({});
    const respFailover = await groqClient.ejecutarAgenteBusqueda({
      usuarioId: 1,
      codigoAgente: 'AGENTE_3_COMPARADOR',
      modelo: 'openai/gpt-oss-120b',
      systemPrompt: 'Devuelve JSON',
      datosEntrada: { nombre_producto: 'Grand Theft Auto VI' },
      schemaSalida: require('../../src/services/ia/comparadorComerciosAgent').schemaComparacionWeb,
      temperature: 0.1,
      clienteGroq: { chat: { completions: { create: mockChatCompletions } } },
    });
    expect(mockChatCompletions).toHaveBeenCalledTimes(2);
    expect(mockChatCompletions.mock.calls[1][0].model).toBe('openai/gpt-oss-20b');
    expect(respFailover.ok).toBe(true);
    expect(respFailover.datos.resultados).toHaveLength(1);
    spyBit.mockRestore();
  });

  test('motor hibrido Capa 1 JSON-LD/OpenGraph (0 tokens Groq), cuotas ignoradas, OutOfStock y fallo controlado 429', async () => {
    const htmlJsonLdGraph = `
      <html>
        <head>
          <meta property="og:site_name" content="Haven Costa Rica" />
          <script type="application/ld+json">
            {
              "@context": "https://schema.org",
              "@graph": [
                { "@type": "Organization", "name": "Haven Costa Rica" },
                {
                  "@type": "Product",
                  "name": "Grand Theft Auto VI PS5 Preventa",
                  "brand": { "@type": "Brand", "name": "Rockstar Games" },
                  "offers": {
                    "@type": "Offer",
                    "price": "43000.00",
                    "priceCurrency": "CRC",
                    "availability": "https://schema.org/PreOrder"
                  }
                }
              ]
            }
          </script>
        </head>
        <body><h1>Grand Theft Auto VI PS5</h1></body>
      </html>
    `;
    const datosGraph = extraerDatosProductoDesdeHtml(
      htmlJsonLdGraph,
      'https://videojuegoshaven.com/producto/grand-theft-auto-vi-ps5-preventa/'
    );
    expect(datosGraph.precio).toBe(43000);
    expect(datosGraph.moneda).toBe('CRC');
    expect(datosGraph.comercioNombre).toBe('Haven Costa Rica');
    expect(datosGraph.fuenteExtraccion).toBe('json_ld');

    const htmlPsStore = `
      <html>
        <head>
          <script type="application/ld+json">
            {"@type":"Product","name":"Grand Theft Auto VI","offers":{"@type":"Offer","price":79.99,"priceCurrency":"USD","availability":"https://schema.org/InStock"}}
          </script>
        </head>
      </html>
    `;
    const datosPs = extraerDatosProductoDesdeHtml(
      htmlPsStore,
      'https://store.playstation.com/es-cr/product/EP1004-PPSA01547_00-GTAVISTANDARD001'
    );
    expect(datosPs.precio).toBe(79.99);
    expect(datosPs.moneda).toBe('USD');
    expect(datosPs.comercioNombre).toBe('PlayStation Store CR');

    const htmlTachadoYCuotas = `
      <html>
        <body>
          <h1>The Legend of Zelda Tears of the Kingdom</h1>
          <p>Desde 12 cuotas de ₡4,200 al mes sin intereses. Envío gratis desde ₡50,000.</p>
          <del>₡53,000.00</del> <ins>₡42,400.00</ins>
        </body>
      </html>
    `;
    const datosIns = extraerDatosProductoDesdeHtml(
      htmlTachadoYCuotas,
      'https://intekcr.com/product/the-legend-of-zelda-tears-of-the-kingdom/'
    );
    expect(datosIns.precio).toBe(42400);
    expect(datosIns.comercioNombre).toBe('Intek CR');

    expect(
      extraerPrecioContadoSinCuotas('12 minicuotas de ₡8,500 mensual | Envio gratis desde ₡30,000 | Contado ₡49.000')
    ).toEqual({ precio: 49000, moneda: 'CRC' });

    const htmlAgotado = `
      <html>
        <head>
          <script type="application/ld+json">
            {"@type":"Product","name":"PlayStation 5 Slim","offers":{"@type":"Offer","price":320000,"priceCurrency":"CRC","availability":"https://schema.org/OutOfStock"}}
          </script>
        </head>
        <body><span>₡320,000</span></body>
      </html>
    `;
    const datosAgotado = extraerDatosProductoDesdeHtml(htmlAgotado, 'https://tiendacr.com/ps5-slim');
    expect(datosAgotado.disponibilidadOk).toBe(false);
    expect(datosAgotado.precio).toBeNull();

    // decodificarUrlBuscador + resolverNombreComercioLimpio
    expect(
      decodificarUrlBuscador('//duckduckgo.com/l/?uddg=https%3A%2F%2Fextremetechcr.com%2Ftienda%2Fps5-slim&rut=abc')
    ).toBe('https://extremetechcr.com/tienda/ps5-slim');
    expect(
      decodificarUrlBuscador(
        'https://www.bing.com/ck/a?!&&u=a1aHR0cHM6Ly9pbnRla2NyLmNvbS9wcm9kdWN0L3BzNS8&ntb=1'
      )
    ).toBe('https://intekcr.com/product/ps5/');
    expect(resolverNombreComercioLimpio('https://extremetechcr.com/producto/a')).toBe('ExtremeTech CR');

    // buscarEnWebDirectaCostaRica (DDG HTML + DDG Lite, filtrando noticias y guias)
    const ddgHtmlMock = `
      <a class="result__a" href="//duckduckgo.com/l/?uddg=https%3A%2F%2Flaprensalibre.cr%2Fnoticias%2Fgta-vi">Noticia GTA VI</a>
      <div class="result__snippet">Precio de lanzamiento</div>
      <a class="result__a" href="//duckduckgo.com/l/?uddg=https%3A%2F%2Fextremetechcr.com%2Ftienda%2Fgrand-theft-auto-vi-ps5">Grand Theft Auto VI PS5</a>
      <div class="result__snippet">Contado ₡44,900</div>
    `;
    const ddgLiteMock = `
      <a rel="nofollow" href="//duckduckgo.com/l/?uddg=https%3A%2F%2Fbonoxs.com%2Fcr%2Fguias%2Fgta-vi" class='result-link'>Guia GTA</a>
      <td class='result-snippet'>Guia informativa</td>
      <a rel="nofollow" href="//duckduckgo.com/l/?uddg=https%3A%2F%2Fvideojuegoshaven.com%2Fproducto%2Fgrand-theft-auto-vi-ps5-preventa%2F" class='result-link'>Grand Theft Auto VI Preventa</a>
      <td class='result-snippet'>Preventa ₡43,000</td>
    `;
    const fetchBuscadorMock = jest.fn(async (url) => {
      if (url.includes('html.duckduckgo.com')) {
        return { ok: true, status: 200, text: async () => ddgHtmlMock };
      }
      return { ok: true, status: 200, text: async () => ddgLiteMock };
    });
    const directos = await buscarEnWebDirectaCostaRica('Grand Theft Auto VI Costa Rica', {
      fetchImpl: fetchBuscadorMock,
      timeoutMs: 2000,
    });
    expect(directos.map((d) => d.comercio_nombre)).toEqual(['ExtremeTech CR', 'Haven Costa Rica']);
    expect(directos[0].precio_contado).toBe(44900);

    // Capa 1 con >= 3 tiendas verificadas NO invoca Groq (0 tokens)
    const spyGroqCero = jest.fn();
    const resCapa1 = await compararPreciosComercios({
      usuarioId: 1,
      nombreProducto: 'Grand Theft Auto VI',
      precioContado: 45000,
      moneda: 'CRC',
      buscarWebDirectaImpl: async () => [
        {
          comercio_nombre: 'ExtremeTech CR',
          precio_contado: 44900,
          moneda: 'CRC',
          url_fuente: 'https://extremetechcr.com/producto/grand-theft-auto-vi-ps5',
          producto_encontrado: 'Grand Theft Auto VI PS5',
          origen: 'busqueda_web',
          origen_capa1: true,
        },
        {
          comercio_nombre: 'Intek CR',
          precio_contado: 42400,
          moneda: 'CRC',
          url_fuente: 'https://intekcr.com/product/grand-theft-auto-vi-ps5/',
          producto_encontrado: 'Grand Theft Auto VI PS5',
          origen: 'busqueda_web',
          origen_capa1: true,
        },
        {
          comercio_nombre: 'Haven Costa Rica',
          precio_contado: 43000,
          moneda: 'CRC',
          url_fuente: 'https://videojuegoshaven.com/producto/grand-theft-auto-vi-ps5-preventa/',
          producto_encontrado: 'Grand Theft Auto VI PS5',
          origen: 'busqueda_web',
          origen_capa1: true,
        },
      ],
      verificarUrlImpl: async (url) => ({
        valida: true,
        status: 200,
        urlFinal: url,
        tituloHtml: 'Grand Theft Auto VI PS5',
        precioHtml: url.includes('intek') ? 42400 : url.includes('haven') ? 43000 : 44900,
        monedaHtml: 'CRC',
        disponibilidadOkHtml: true,
        evidenciaHtmlExtraida: true,
      }),
      modelos: {
        ejecutarAgenteBusqueda: spyGroqCero,
        CatalogoPrecioReferencial: { findAll: jest.fn().mockResolvedValue([]) },
      },
    });
    expect(spyGroqCero).not.toHaveBeenCalled();
    expect(resCapa1.fuente).toBe('busqueda_web');
    expect(resCapa1.resultados).toHaveLength(3);

    // Capa 1 con 1 tienda + Groq devuelve { ok: false, motivo: GROQ_RATE_LIMIT } -> preserva la tienda de Capa 1
    const resCapa1Preservada = await compararPreciosComercios({
      usuarioId: 1,
      nombreProducto: 'Grand Theft Auto VI',
      precioContado: 45000,
      moneda: 'CRC',
      buscarWebDirectaImpl: async () => [
        {
          comercio_nombre: 'Haven Costa Rica',
          precio_contado: 43000,
          moneda: 'CRC',
          url_fuente: 'https://videojuegoshaven.com/producto/grand-theft-auto-vi-ps5-preventa/',
          producto_encontrado: 'Grand Theft Auto VI PS5',
          origen: 'busqueda_web',
          origen_capa1: true,
        },
      ],
      verificarUrlImpl: async (url) => ({
        valida: true,
        status: 200,
        urlFinal: url,
        tituloHtml: 'Grand Theft Auto VI PS5',
        precioHtml: 43000,
        monedaHtml: 'CRC',
        disponibilidadOkHtml: true,
        evidenciaHtmlExtraida: true,
      }),
      modelos: {
        ejecutarAgenteBusqueda: async () => ({
          ok: false,
          motivo: 'GROQ_RATE_LIMIT',
          status: 429,
          datos: { resultados: [] },
          executedTools: [],
        }),
        CatalogoPrecioReferencial: { findAll: jest.fn().mockResolvedValue([]) },
      },
    });
    expect(resCapa1Preservada.fuente).toBe('busqueda_web');
    expect(resCapa1Preservada.resultados).toHaveLength(1);
    expect(resCapa1Preservada.resultados[0].comercio_nombre).toBe('Haven Costa Rica');

    // Doble 429 en groqClient.ejecutarAgenteBusqueda -> devuelve { ok: false, motivo: 'GROQ_RATE_LIMIT', status: 429 } y console.warn sin PII
    const spyWarn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const spyBit2 = jest.spyOn(BitacoraAgenteIa, 'create').mockResolvedValue({});
    const err429ConHeaders = Object.assign(new Error('Rate limit'), {
      status: 429,
      headers: { 'x-ratelimit-remaining-tokens': '0' },
    });
    const respDoble429 = await groqClient.ejecutarAgenteBusqueda({
      usuarioId: 1,
      codigoAgente: 'AGENTE_3_COMPARADOR',
      modelo: 'openai/gpt-oss-120b',
      systemPrompt: 'Devuelve JSON',
      datosEntrada: { nombre_producto: 'Grand Theft Auto VI' },
      schemaSalida: require('../../src/services/ia/comparadorComerciosAgent').schemaComparacionWeb,
      clienteGroq: {
        chat: {
          completions: {
            create: jest.fn().mockRejectedValue(err429ConHeaders),
          },
        },
      },
    });
    expect(respDoble429).toEqual({
      ok: false,
      modelo: 'groq/compound-mini',
      motivo: 'GROQ_RATE_LIMIT',
      status: 429,
      datos: { resultados: [] },
      executedTools: [],
    });
    expect(spyWarn).toHaveBeenCalled();
    expect(String(spyWarn.mock.calls[0][1])).not.toMatch(/gsk_|@/);
    const concurrenciaRes = await mapearConConcurrencia([1, 2, 3, 4, 5], 4, async (n) => n * 2);
    expect(concurrenciaRes.map((r) => r.value)).toEqual([2, 4, 6, 8, 10]);
    expect(await mapearConConcurrencia([], 4, async (n) => n)).toEqual([]);

    // OpenGraph, Microdata, JSON inline, texto visible, snippet, AggregateOffer y seller fallback
    const htmlOg = `<html><head><meta property="og:site_name" content="Tienda Demo CR" /><meta property="og:price:amount" content="38900" /><meta property="og:price:currency" content="CRC" /></head></html>`;
    const datosOg = extraerDatosProductoDesdeHtml(htmlOg, 'https://tiendanueva.cr/item');
    expect(datosOg.precio).toBe(38900);
    expect(datosOg.comercioNombre).toBe('Tienda Demo CR');
    expect(datosOg.fuenteExtraccion).toBe('opengraph');

    const htmlMicro = `<html><body><span itemprop="price" content="99.95"></span><span itemprop="priceCurrency" content="USD"></span></body></html>`;
    const datosMicro = extraerDatosProductoDesdeHtml(htmlMicro, 'https://desconocidacr.com/p');
    expect(datosMicro.precio).toBe(99.95);
    expect(datosMicro.moneda).toBe('USD');
    expect(datosMicro.fuenteExtraccion).toBe('microdata');

    const htmlAgg = `<html><head><script type="application/ld+json">{bad json</script><script type="application/ld+json">[{"@type":["Product"],"name":"Taladro DeWalt 20V","offers":{"@type":"AggregateOffer","lowPrice":"89500","priceCurrency":"CRC","offers":[{"@type":"Offer","price":"89500","priceCurrency":"CRC","seller":{"name":"Ferreteria Demo"}}]}}]</script></head></html>`;
    const datosAgg = extraerDatosProductoDesdeHtml(htmlAgg, 'https://ferreteria-desconocida.cr/taladro');
    expect(datosAgg.precio).toBe(89500);
    expect(datosAgg.comercioNombre).toBe('Ferreteria Demo');

    const datosSnippet = extraerDatosProductoDesdeHtml('<html><body>Sin precio</body></html>', 'https://tienda-desconocida.cr/item', 'Contado ₡27,500');
    expect(datosSnippet.precio).toBe(27500);
    expect(datosSnippet.fuenteExtraccion).toBe('snippet');

    // Serper, Tavily y fallback cuando consulta es vacia o HTTP falla
    expect(await buscarEnWebDirectaCostaRica('   ')).toEqual([]);
    const origSerper = process.env.SERPER_API_KEY;
    const origTavily = process.env.TAVILY_API_KEY;
    try {
      process.env.SERPER_API_KEY = 'serper-test-key';
      const serperRes = await buscarEnWebDirectaCostaRica('Zelda Tears of the Kingdom', {
        fetchImpl: jest.fn(async () => ({
          ok: true,
          status: 200,
          json: async () => ({
            organic: [
              { link: 'https://intekcr.com/product/zelda-totk/', title: 'Zelda TOTK', snippet: '₡35,000' },
              { link: 'https://dokicr.com/producto/zelda-totk/', title: 'Zelda', snippet: '₡36,000' },
              { link: 'https://ticotek.com/producto/zelda-totk/', title: 'Zelda', snippet: '₡37,000' },
              { link: 'https://extremetechcr.com/producto/zelda-totk/', title: 'Zelda', snippet: '₡38,000' },
            ],
          }),
        })),
      });
      expect(serperRes.length).toBeGreaterThanOrEqual(4);
      delete process.env.SERPER_API_KEY;
      process.env.TAVILY_API_KEY = 'tavily-test-key';
      const tavilyOk = await buscarEnWebDirectaCostaRica('Zelda', {
        maxCandidatos: 2,
        fetchImpl: jest.fn(async (url) => {
          if (url.includes('tavily.com')) {
            return {
              ok: true,
              status: 200,
              json: async () => ({
                results: [
                  { url: 'https://intekcr.com/product/zelda-totk/', title: 'Zelda', content: '₡35,000' },
                  { url: 'https://dokicr.com/producto/zelda-totk/', title: 'Zelda', content: '₡36,000' },
                  { url: 'https://ticotek.com/producto/zelda-totk/', title: 'Zelda', content: '₡37,000' },
                ],
              }),
            };
          }
          return { ok: true, status: 200, text: async () => '' };
        }),
      });
      expect(tavilyOk).toHaveLength(2);
      const tavilyRes = await buscarEnWebDirectaCostaRica('Zelda', {
        fetchImpl: jest.fn(async (url) => {
          if (url.includes('tavily.com')) {
            return { ok: false, status: 500 };
          }
          return { ok: true, status: 200, text: async () => '' };
        }),
      });
      expect(tavilyRes).toEqual([]);
    } finally {
      if (origSerper === undefined) delete process.env.SERPER_API_KEY;
      else process.env.SERPER_API_KEY = origSerper;
      if (origTavily === undefined) delete process.env.TAVILY_API_KEY;
      else process.env.TAVILY_API_KEY = origTavily;
    }

    // Cobertura adicional de ramas: precio previo sin delimitador, umbral minimo, inline/visible, worker rejection, timeout y snippet rescue en verificacion
    expect(
      extraerPrecioContadoSinCuotas('Envio gratis desde ₡30,000 Contado ₡49.000')
    ).toEqual({ precio: 49000, moneda: 'CRC' });
    expect(extraerPrecioDeTexto('Comision minima ₡250')).toEqual({ precio: 250, moneda: 'CRC' });
    expect(extraerPrecioDeTexto('Sticker $1.50')).toEqual({ precio: 1.5, moneda: 'USD' });
    expect(extraerPrecioDeTexto('')).toBeNull();
    expect(extraerPrecioDeTexto('Sin precios aqui')).toBeNull();

    const datosInline = extraerDatosProductoDesdeHtml(
      '<html><script>{"price":"189,000","priceCurrency":"CRC"}</script></html>',
      'https://tiendanueva.cr/p'
    );
    expect(datosInline.precio).toBe(189000);
    expect(datosInline.fuenteExtraccion).toBe('json_inline');

    const datosVisible = extraerDatosProductoDesdeHtml(
      '<html><body><span>Oferta especial ₡61,500</span></body></html>',
      'https://tiendanueva.cr/p'
    );
    expect(datosVisible.precio).toBe(61500);
    expect(datosVisible.fuenteExtraccion).toBe('texto_visible');

    expect(decodificarUrlBuscador('')).toBe('');
    expect(decodificarUrlBuscador('https://duckduckgo.com/l/?uddg=http%3A%2F%2F127.0.0.1')).toBe('');
    const rejRes = await mapearConConcurrencia([1], 4, async () => {
      throw new Error('fallo_worker');
    });
    expect(rejRes[0].status).toBe('rejected');

    const ddgErrorRes = await buscarEnWebDirectaCostaRica('PlayStation 5 Slim', {
      fetchImpl: jest.fn().mockRejectedValue(new Error('network_fail')),
      timeoutMs: 1000,
    });
    expect(ddgErrorRes).toEqual([]);

    const resVerifBordes = await compararPreciosComercios({
      usuarioId: 1,
      nombreProducto: 'Grand Theft Auto VI',
      precioContado: 45000,
      moneda: 'CRC',
      buscarWebDirectaImpl: async () => [
        {
          comercio_nombre: 'Tienda Agotada',
          precio_contado: null,
          moneda: 'CRC',
          url_fuente: 'https://agotadacr.com/producto/gta-vi',
          producto_encontrado: 'Grand Theft Auto VI PS5',
          origen: 'busqueda_web',
          origen_capa1: true,
        },
        {
          comercio_nombre: 'Tienda Snippet',
          precio_contado: null,
          moneda: 'CRC',
          url_fuente: 'https://snippetcr.com/producto/gta-vi',
          producto_encontrado: 'Grand Theft Auto VI PS5',
          snippet_rescate: 'Reserva hoy por ₡43,500',
          origen: 'busqueda_web',
          origen_capa1: true,
        },
      ],
      verificarUrlImpl: async (url) => {
        if (url.includes('agotadacr')) {
          return {
            valida: true,
            status: 200,
            urlFinal: url,
            disponibilidadOkHtml: false,
            evidenciaHtmlExtraida: true,
          };
        }
        return {
          valida: true,
          status: 200,
          urlFinal: url,
          tituloHtml: 'Grand Theft Auto VI PS5',
          precioHtml: null,
          monedaHtml: null,
          disponibilidadOkHtml: true,
          evidenciaHtmlExtraida: true,
        };
      },
      modelos: {
        ejecutarAgenteBusqueda: async () => ({ ok: true, datos: { resultados: [] }, executedTools: [] }),
        CatalogoPrecioReferencial: { findAll: jest.fn().mockResolvedValue([]) },
      },
    });
    expect(resVerifBordes.resultados).toHaveLength(1);
    expect(resVerifBordes.resultados[0].precio_contado).toBe(43500);

    expect(deduplicarPorComercioYUrl([
      {
        comercio_nombre: 'PlayStation Store CR',
        precio_contado: 99.99,
        moneda: 'USD',
        nivel_coincidencia: 'modelo_exacto',
        url_fuente: 'https://www.playstation.com/es-cr/games/grand-theft-auto-vi/',
      },
      {
        comercio_nombre: 'PlayStation Store CR',
        precio_contado: 79.99,
        moneda: 'USD',
        nivel_coincidencia: 'modelo_exacto',
        url_fuente: 'https://store.playstation.com/es-cr/product/EP1004-PPSA01547_00-GTAVISTANDARD001',
      },
    ])).toHaveLength(1);

    // Capa 1 falla + Groq sin resultados en categoria fuera de catalogo -> fuente: 'sin_resultados'
    limpiarCacheComparador();
    const resSinResultados = await compararPreciosComercios({
      usuarioId: 1,
      nombreProducto: 'Grand Theft Auto VI',
      buscarWebDirectaImpl: async () => {
        throw new Error('DDG timeout');
      },
      modelos: {
        ejecutarAgenteBusqueda: async () => ({ ok: true, datos: { resultados: [] }, executedTools: [] }),
        CatalogoPrecioReferencial: { findAll: jest.fn().mockResolvedValue([]) },
      },
    });
    expect(resSinResultados.fuente).toBe('sin_resultados');
    expect(resSinResultados.degradado).toBe(true);

    spyWarn.mockRestore();
    spyBit2.mockRestore();
  });

  test('resolverNombreComercioLimpio, presupuesto realista 22s, fail-fast Capa 1 y garantia Capa 2 en Render', async () => {
    expect(CONCURRENCIA_VERIFICACION).toBe(6);
    expect(PRESUPUESTO_TOTAL_BUSQUEDA_MS).toBe(22000);
    expect(PRESUPUESTO_CAPA2_MS).toBe(9500);
    expect(LIMITE_RESULTADOS_CORTE_TEMPRANO).toBe(4);
    expect(TIMEOUT_BUSQUEDA_DIRECTA_MS).toBe(3200);
    expect(TIMEOUT_VERIFICACION_URL_MS).toBe(4800);
    expect(TIMEOUT_REINTENTO_URL_FRIO_MS).toBe(3800);
    expect(TIMEOUT_MIN_VERIFICACION_SIN_RESULTADOS_MS).toBe(4500);
    expect(segmentarHostnameComercioCr('')).toBe('Comercio CR');
    expect(tiempoRestanteMs(Date.now() - 100)).toBeGreaterThanOrEqual(21000);
    expect(tiempoRestanteMs(Date.now() - 2000, 14000)).toBeGreaterThanOrEqual(11500);
    expect(tiempoRestanteMs(Date.now() - 20000, 14000)).toBe(0);

    // Prioridad 1: og:site_name y seller/publisher limpios sobre hostname; descarta textos largos o equivalentes al producto
    expect(
      resolverNombreComercioLimpio({
        ogSiteName: 'Videojuegos Haven - Costa Rica',
        urlFinal: 'https://videojuegoshaven.com/producto/gta-vi/',
        productoNombre: 'Grand Theft Auto VI',
      })
    ).toBe('Videojuegos Haven');
    expect(
      resolverNombreComercioLimpio({
        ogSiteName: 'Mi Tienda | Inicio',
        urlFinal: 'https://mitienda.cr/p',
      })
    ).toBe('Mi Tienda');
    expect(
      resolverNombreComercioLimpio({
        ogSiteName: 'Grand Theft Auto VI PS5 Preventa Edicion Estandar Exclusiva CR',
        publisherName: 'Distribuidora Juegos CR Store Online',
        urlFinal: 'https://juegosdemo.cr/gta-vi',
        productoNombre: 'Grand Theft Auto VI',
      })
    ).toBe('Distribuidora Juegos CR');

    // Prioridad 2: sufijo de marca en <title> cuando og:site_name coincide con producto
    expect(
      resolverNombreComercioLimpio({
        ogSiteName: 'Grand Theft Auto VI',
        tituloHtml: 'Grand Theft Auto VI PS5 | Videojuegos Outlet',
        urlFinal: 'https://videojuegosoutlet.com/products/gta-vi',
        productoNombre: 'Grand Theft Auto VI',
      })
    ).toBe('Videojuegos Outlet');

    // Prioridad 3: segmentacion determinista de hostnames compuestos sin espacios
    expect(segmentarHostnameComercioCr('costaricajuegosdigitales.com')).toBe('Costa Rica Juegos Digitales');
    expect(segmentarHostnameComercioCr('soporteconsolascr.com')).toBe('Soporte Consolas CR');
    expect(segmentarHostnameComercioCr('videojuegosoutlet.com')).toBe('Videojuegos Outlet');
    expect(segmentarHostnameComercioCr('tiendavicortech.com')).toBe('Tienda Vicortech');
    expect(
      resolverNombreComercioLimpio({
        urlFinal: 'https://costaricajuegosdigitales.com/producto/gta-vi',
        comercioSugerido: 'Costaricajuegosdigitales',
      })
    ).toBe('Costa Rica Juegos Digitales');
    expect(
      resolverNombreComercioLimpio({
        urlFinal: 'https://soporteconsolascr.com/producto/ps5-slim',
        comercioSugerido: 'Soporteconsolascr',
      })
    ).toBe('Soporte Consolas CR');
    expect(
      resolverNombreComercioLimpio({
        urlFinal: 'https://tiendavicortech.com/products/zelda',
      })
    ).toBe('Tienda Vicortech');

    // Preserva nombres oficiales conocidos de comercios
    for (const oficial of [
      ['Walmart Costa Rica', 'https://www.walmart.co.cr/tv'],
      ['Samsung Costa Rica', 'https://shop.samsung.com/latin/cac/cr/tv'],
      ['Unimart Costa Rica', 'https://www.unimart.com/tv'],
      ['Intelec Costa Rica', 'https://www.intelec.co.cr/tv'],
      ['Gollo', 'https://www.gollo.com/tv'],
      ['Tienda Monge', 'https://www.tiendamonge.com/tv'],
    ]) {
      expect(
        resolverNombreComercioLimpio({
          urlFinal: oficial[1],
          comercioSugerido: oficial[0],
        })
      ).toBe(oficial[0]);
    }

    // Corte temprano >= 4 en primer lote de 5: 7 candidatos -> verifica solo lote 1 (5) y nunca llama Groq (0 llamadas)
    const urlsLote = [
      ['https://costaricajuegosdigitales.com/gta-vi', 41000],
      ['https://soporteconsolascr.com/gta-vi', 42500],
      ['https://videojuegosoutlet.com/gta-vi', 43900],
      ['https://tiendavicortech.com/products/gta-vi', 44500],
      ['https://extremetechcr.com/producto/gta-vi', 45000],
      ['https://intekcr.com/product/gta-vi/', 45500],
      ['https://videojuegoshaven.com/producto/gta-vi/', 46000],
    ];
    const spyVerificarCorte = jest.fn(async (url) => {
      const par = urlsLote.find(([u]) => u === url);
      return {
        valida: true,
        status: 200,
        urlFinal: url,
        tituloHtml: 'Grand Theft Auto VI PS5',
        precioHtml: par ? par[1] : 45000,
        monedaHtml: 'CRC',
        disponibilidadOkHtml: true,
        evidenciaHtmlExtraida: true,
      };
    });
    const spyGroqCorte = jest.fn();
    const resCorteTemprano = await compararPreciosComercios({
      usuarioId: 1,
      nombreProducto: 'Grand Theft Auto VI',
      precioContado: 50000,
      moneda: 'CRC',
      presupuestoMs: 28000,
      buscarWebDirectaImpl: async () =>
        urlsLote.map(([url, precio]) => ({
          comercio_nombre: resolverNombreComercioLimpio({ urlFinal: url }),
          precio_contado: precio,
          moneda: 'CRC',
          url_fuente: url,
          producto_encontrado: 'Grand Theft Auto VI PS5',
          origen: 'busqueda_web',
          origen_capa1: true,
        })),
      verificarUrlImpl: spyVerificarCorte,
      modelos: {
        ejecutarAgenteBusqueda: spyGroqCorte,
        CatalogoPrecioReferencial: { findAll: jest.fn().mockResolvedValue([]) },
      },
    });
    expect(spyVerificarCorte).toHaveBeenCalledTimes(6);
    expect(spyGroqCorte).not.toHaveBeenCalled();
    expect(resCorteTemprano.resultados).toHaveLength(4);
    expect(resCorteTemprano.resultados[0].comercio_nombre).toBe('Costa Rica Juegos Digitales');
    expect(resCorteTemprano.resultados[1].comercio_nombre).toBe('Soporte Consolas CR');
    expect(resCorteTemprano.resultados[2].comercio_nombre).toBe('Videojuegos Outlet');
    expect(resCorteTemprano.resultados[3].comercio_nombre).toBe('Tienda Vicortech');

    // Escenario Render: Capa 1 fail-fast ante HTTP 202 o CAPTCHA (1 sola peticion, sin pasar a DDG Lite)
    const fetchDdg202 = jest.fn().mockResolvedValue({ ok: true, status: 202, text: async () => '' });
    expect(
      await buscarEnWebDirectaCostaRica('Grand Theft Auto VI', { fetchImpl: fetchDdg202, timeoutMs: 3200 })
    ).toEqual([]);
    expect(fetchDdg202).toHaveBeenCalledTimes(1);

    const fetchDdgCaptcha = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => '<html><body>anomaly-modal: please verify you are human</body></html>',
    });
    expect(
      await buscarEnWebDirectaCostaRica('Grand Theft Auto VI', { fetchImpl: fetchDdgCaptcha })
    ).toEqual([]);
    expect(fetchDdgCaptcha).toHaveBeenCalledTimes(1);

    // Escenario Render: Capa 1 bloqueada (0 resultados) + presupuesto global estrecho -> SIEMPRE ejecuta Capa 2 con timeout >= 4500ms y emite telemetria [ComparadorCR]
    const spyInfo = jest.spyOn(console, 'info').mockImplementation(() => {});
    const spyVerificarRender = jest.fn(async (url) => ({
      valida: true,
      status: 200,
      urlFinal: url,
      tituloHtml: url.includes('haven')
        ? 'Grand Theft Auto VI PS5 - Haven Costa Rica'
        : 'Grand Theft Auto VI PS5',
      ogSiteName: url.includes('haven') ? 'Haven Costa Rica' : '',
      precioHtml: url.includes('haven') ? 43000 : 41900,
      monedaHtml: 'CRC',
      disponibilidadOkHtml: true,
      evidenciaHtmlExtraida: true,
    }));
    const spyGroqRender = jest.fn().mockResolvedValueOnce({
      ok: true,
      datos: {
        resultados: [
          {
            comercio_nombre: 'Costaricajuegosdigitales',
            producto_encontrado: 'Grand Theft Auto VI PS5',
            precio_contado: 41900,
            moneda: 'CRC',
            url_fuente: 'https://costaricajuegosdigitales.com/producto/gta-vi',
          },
          {
            comercio_nombre: 'Videojuegoshaven',
            producto_encontrado: 'Grand Theft Auto VI PS5',
            precio_contado: 43000,
            moneda: 'CRC',
            url_fuente: 'https://videojuegoshaven.com/producto/grand-theft-auto-vi-ps5-preventa/',
          },
        ],
      },
      executedTools: [
        {
          urls: [
            'https://costaricajuegosdigitales.com/producto/gta-vi',
            'https://videojuegoshaven.com/producto/grand-theft-auto-vi-ps5-preventa/',
          ],
        },
      ],
    });
    const resRenderGarantizado = await compararPreciosComercios({
      usuarioId: 1,
      nombreProducto: 'Grand Theft Auto VI',
      precioContado: 50000,
      moneda: 'CRC',
      presupuestoMs: 2500,
      buscarWebDirectaImpl: async () => [],
      verificarUrlImpl: spyVerificarRender,
      modelos: {
        ejecutarAgenteBusqueda: spyGroqRender,
        CatalogoPrecioReferencial: { findAll: jest.fn().mockResolvedValue([]) },
      },
    });
    expect(spyGroqRender).toHaveBeenCalledTimes(1);
    expect(spyVerificarRender.mock.calls[0][1].timeoutMs).toBeGreaterThanOrEqual(4500);
    expect(resRenderGarantizado.fuente).toBe('busqueda_web');
    expect(resRenderGarantizado.resultados.map((r) => r.comercio_nombre)).toEqual([
      'Costa Rica Juegos Digitales',
      'Haven Costa Rica',
    ]);
    const telemetriaCall = spyInfo.mock.calls.find(([tag]) => tag === '[ComparadorCR]');
    expect(telemetriaCall).toBeTruthy();
    const telemetriaObj = JSON.parse(telemetriaCall[1]);
    expect(telemetriaObj.capa1Candidatos).toBe(0);
    expect(telemetriaObj.capa1Motivo).toBe('sin_candidatos');
    expect(telemetriaObj.capa2Ejecutada).toBe(true);
    expect(telemetriaObj.capa2Status).toBe(200);
    expect(telemetriaObj.capa2Motivo).toBe('ok');
    expect(telemetriaObj.capa2Verificados).toBe(2);
    expect(telemetriaObj.totalVerificados).toBe(2);
    expect(Array.isArray(telemetriaObj.muestraDescartes)).toBe(true);
    expect(String(telemetriaCall[1])).not.toMatch(/gsk_|@/);

    // Si Capa 1 ya verifico >= 1 comercio y queda < 3000 ms de presupuesto, omite Capa 2 preservando Capa 1
    const spyGroqOmitido = jest.fn();
    const resPreservaCapa1 = await compararPreciosComercios({
      usuarioId: 1,
      nombreProducto: 'Grand Theft Auto VI',
      precioContado: 50000,
      moneda: 'CRC',
      presupuestoMs: 2500,
      buscarWebDirectaImpl: async () => [
        {
          comercio_nombre: 'Haven Costa Rica',
          precio_contado: 43000,
          moneda: 'CRC',
          url_fuente: 'https://videojuegoshaven.com/producto/grand-theft-auto-vi-ps5-preventa/',
          producto_encontrado: 'Grand Theft Auto VI PS5',
          origen: 'busqueda_web',
          origen_capa1: true,
        },
      ],
      verificarUrlImpl: spyVerificarRender,
      modelos: {
        ejecutarAgenteBusqueda: spyGroqOmitido,
        CatalogoPrecioReferencial: { findAll: jest.fn().mockResolvedValue([]) },
      },
    });
    expect(spyGroqOmitido).not.toHaveBeenCalled();
    expect(resPreservaCapa1.resultados).toHaveLength(1);
    spyInfo.mockRestore();
  });

  test('regresion null < number en deduplicacion/ordenamiento, USD $42 vs ₡50,000, recuperacion Capa 2 y cero catch silenciosos', async () => {
    // 1. Causa raiz exacta: candidatos rescatados con precio_contado: null no deben sobrescribir ni desplazar tiendas con precio real
    const listaMezclada = [
      { comercio_nombre: 'Haven Rescate', url_fuente: 'https://videojuegoshaven.com/producto/grand-theft-auto-vi-ps5-preventa/', precio_contado: null, moneda: 'CRC', origen: 'busqueda_web' },
      { comercio_nombre: 'Relleno 1', url_fuente: 'https://uno.cr/p/gta-vi', precio_contado: null, moneda: 'CRC', origen: 'busqueda_web' },
      { comercio_nombre: 'Relleno 2', url_fuente: 'https://dos.cr/p/gta-vi', precio_contado: null, moneda: 'CRC', origen: 'busqueda_web' },
      { comercio_nombre: 'Relleno 3', url_fuente: 'https://tres.cr/p/gta-vi', precio_contado: null, moneda: 'CRC', origen: 'busqueda_web' },
      { comercio_nombre: 'Relleno 4', url_fuente: 'https://cuatro.cr/p/gta-vi', precio_contado: null, moneda: 'CRC', origen: 'busqueda_web' },
      { comercio_nombre: 'Relleno 5', url_fuente: 'https://cinco.cr/p/gta-vi', precio_contado: null, moneda: 'CRC', origen: 'busqueda_web' },
      { comercio_nombre: 'Relleno 6', url_fuente: 'https://seis.cr/p/gta-vi', precio_contado: null, moneda: 'CRC', origen: 'busqueda_web' },
      { comercio_nombre: 'Relleno 7', url_fuente: 'https://siete.cr/p/gta-vi', precio_contado: null, moneda: 'CRC', origen: 'busqueda_web' },
      { comercio_nombre: 'Costa Rica Juegos Digitales', url_fuente: 'https://costaricajuegosdigitales.com/producto/gta-vi-ps5', precio_contado: 42, moneda: 'USD', nivel_coincidencia: 'modelo_exacto', origen: 'busqueda_web' },
      { comercio_nombre: 'Videojuegos Haven', url_fuente: 'https://videojuegoshaven.com/producto/grand-theft-auto-vi-ps5-preventa/', precio_contado: 43000, moneda: 'CRC', nivel_coincidencia: 'modelo_exacto', origen: 'busqueda_web' },
      { comercio_nombre: 'Videojuegos Outlet', url_fuente: 'https://videojuegosoutlet.com/products/gta-vi', precio_contado: 45900, moneda: 'CRC', nivel_coincidencia: 'modelo_exacto', origen: 'busqueda_web' },
    ];
    const ordenadaSinDesplazar = deduplicarPorComercioYUrl(listaMezclada);
    expect(ordenadaSinDesplazar.slice(0, 3).map((x) => x.precio_contado)).toEqual([42, 43000, 45900]);
    const havenDeduplicado = ordenadaSinDesplazar.find((x) => x.url_fuente.includes('videojuegoshaven.com'));
    expect(havenDeduplicado.precio_contado).toBe(43000);

    // 2. Conversion USD -> CRC con respaldo 510 y guardia de proporcion para US$42 vs ₡50,000 (~₡21,420)
    expect(convertirPrecioACrc(42, 'usd', null)).toBe(21420);
    expect(convertirPrecioACrc(-5, 'USD')).toBeNull();
    const perfilGta = extraerPerfilProducto('Grand Theft Auto VI');
    const evalUsd42 = evaluarCoincidenciaProducto(
      perfilGta,
      {
        comercio_nombre: 'Costa Rica Juegos Digitales',
        producto_encontrado: 'Grand Theft Auto VI PS5',
        precio_contado: 42,
        moneda: 'USD',
        url_fuente: 'https://costaricajuegosdigitales.com/producto/grand-theft-auto-vi-ps5/',
        origen: 'busqueda_web',
      },
      'Grand Theft Auto VI PS5 - Costa Rica Juegos Digitales',
      { precioObjetivoCrc: 50000, tipoCambioVenta: null, evidenciaHtmlExtraida: true }
    );
    expect(evalUsd42).toEqual({
      aceptado: true,
      nivel_coincidencia: 'modelo_exacto',
      motivo_clasificacion: 'Mismo producto identificado',
    });

    // 3. Seguridad de tipos en resolverNombreComercioLimpio + logs en fetchBuscadorConTimeout / sin_herramienta_busqueda
    expect(resolverNombreComercioLimpio(null)).toBe('Comercio CR');
    expect(resolverNombreComercioLimpio({ ogSiteName: 123, urlFinal: null })).toBe('Comercio CR');

    const spyWarn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const spyInfo = jest.spyOn(console, 'info').mockImplementation(() => {});
    const spyBit = jest.spyOn(BitacoraAgenteIa, 'create').mockResolvedValue({});

    // groqClient avisa cuando GPT-OSS no ejecuta browser_search ni retorna resultados
    const resSinTool = await groqClient.ejecutarAgenteBusqueda({
      usuarioId: 1,
      codigoAgente: 'AGENTE_3_COMPARADOR',
      modelo: 'openai/gpt-oss-20b',
      systemPrompt: 'Devuelve JSON',
      datosEntrada: { nombre_producto: 'Grand Theft Auto VI' },
      schemaSalida: require('../../src/services/ia/comparadorComerciosAgent').schemaComparacionWeb,
      clienteGroq: {
        chat: {
          completions: {
            create: jest.fn().mockResolvedValue({
              choices: [{ message: { content: '{"resultados":[]}', executed_tools: [] } }],
              usage: { prompt_tokens: 10, completion_tokens: 5 },
            }),
          },
        },
      },
    });
    expect(resSinTool).toEqual({
      ok: true,
      modelo: 'openai/gpt-oss-20b',
      status: 200,
      datos: { resultados: [] },
      executedTools: [],
    });
    expect(spyWarn.mock.calls.some(([t, m]) => t === '[GroqClient]' && m.includes('sin_herramienta_busqueda'))).toBe(true);

    // Recuperacion secuencial cuando estrategia[0] devuelve executedTools vacio y estrategia[1] aporta tiendas verificadas
    const mockGroqRecuperacion = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        modelo: 'openai/gpt-oss-20b',
        status: 200,
        datos: { resultados: [] },
        executedTools: [],
      })
      .mockResolvedValueOnce({
        ok: true,
        modelo: 'openai/gpt-oss-120b',
        status: 200,
        datos: {
          resultados: [
            {
              comercio_nombre: 'Haven Costa Rica',
              producto_encontrado: 'Grand Theft Auto VI PS5',
              precio_contado: 43000,
              moneda: 'CRC',
              url_fuente: 'https://videojuegoshaven.com/producto/grand-theft-auto-vi-ps5-preventa/',
            },
          ],
        },
        executedTools: [{ url: 'https://videojuegoshaven.com/producto/grand-theft-auto-vi-ps5-preventa/' }],
      });

    const resRecuperado = await compararPreciosComercios({
      usuarioId: 1,
      nombreProducto: 'Grand Theft Auto VI',
      precioContado: 50000,
      moneda: 'CRC',
      buscarWebDirectaImpl: async () => [],
      verificarUrlImpl: async (url) => ({
        valida: true,
        status: 200,
        urlFinal: url,
        tituloHtml: 'Grand Theft Auto VI PS5 - Haven Costa Rica',
        ogSiteName: 'Haven Costa Rica',
        precioHtml: 43000,
        monedaHtml: 'CRC',
        disponibilidadOkHtml: true,
        evidenciaHtmlExtraida: true,
      }),
      modelos: {
        ejecutarAgenteBusqueda: mockGroqRecuperacion,
        CatalogoPrecioReferencial: { findAll: jest.fn().mockResolvedValue([]) },
      },
    });
    expect(mockGroqRecuperacion).toHaveBeenCalledTimes(2);
    expect(resRecuperado.fuente).toBe('busqueda_web');
    expect(resRecuperado.resultados[0].comercio_nombre).toBe('Haven Costa Rica');
    const telRecup = JSON.parse(spyInfo.mock.calls.find(([t]) => t === '[ComparadorCR]')[1]);
    expect(telRecup.capa2Motivo).toBe('ok_recuperacion');
    expect(telRecup.capa2Modelo).toBe('openai/gpt-oss-120b');

    // Cobertura adicional: empate de precios y recuperacion Capa 2 que responde ok: false
    const empates = deduplicarPorComercioYUrl([
      { comercio_nombre: 'A', url_fuente: 'https://a.cr/1', precio_contado: 45000, moneda: 'CRC', nivel_coincidencia: 'similar' },
      { comercio_nombre: 'Dup', url_fuente: 'https://dup.cr/1', precio_contado: 42000, moneda: 'CRC', nivel_coincidencia: 'similar' },
      { comercio_nombre: 'Dup Exacto', url_fuente: 'https://dup.cr/1', precio_contado: 46000, moneda: 'CRC', nivel_coincidencia: 'modelo_exacto' },
      { comercio_nombre: 'Dup Peor', url_fuente: 'https://dup.cr/2', precio_contado: 49000, moneda: 'CRC', nivel_coincidencia: 'similar' },
      { comercio_nombre: 'Dup Dominio Exacto', url_fuente: 'https://dup.cr/3', precio_contado: 48000, moneda: 'CRC', nivel_coincidencia: 'modelo_exacto' },
      { comercio_nombre: 'B', url_fuente: 'https://b.cr/1', precio_contado: 45000, moneda: 'CRC', nivel_coincidencia: 'modelo_exacto' },
      { comercio_nombre: 'B2', url_fuente: 'https://b.cr/2', precio_contado: 45000, moneda: 'CRC', nivel_coincidencia: 'modelo_exacto' },
    ]);
    expect(empates.map((x) => x.comercio_nombre)).toEqual(['B', 'Dup Exacto', 'A']);

    limpiarCacheComparador();
    const mockRecup429 = jest
      .fn()
      .mockResolvedValueOnce({ ok: true, modelo: 'openai/gpt-oss-20b', status: 200, datos: { resultados: [] }, executedTools: [] })
      .mockResolvedValueOnce({ ok: false, modelo: 'openai/gpt-oss-20b', status: 429, motivo: 'GROQ_RATE_LIMIT', datos: { resultados: [] }, executedTools: [] });
    const resRecupFalla = await compararPreciosComercios({
      usuarioId: 1,
      nombreProducto: 'Grand Theft Auto VI',
      buscarWebDirectaImpl: async () => [],
      modelos: {
        ejecutarAgenteBusqueda: mockRecup429,
        CatalogoPrecioReferencial: { findAll: jest.fn().mockResolvedValue([]) },
      },
    });
    expect(resRecupFalla.fuente).toBe('sin_resultados');

    spyWarn.mockRestore();
    spyInfo.mockRestore();
    spyBit.mockRestore();
  });

  test('Cache reciente acotado: sirve respaldo vigente ante fallo posterior, no guarda vacios, expira por TTL y desaloja FIFO en limite', async () => {
    jest.spyOn(console, 'info').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});

    expect(CACHE_COMPARADOR_TTL_MS).toBe(10 * 60 * 1000);
    expect(CACHE_COMPARADOR_MAX_ENTRADAS).toBe(80);
    expect(construirClaveCacheComparador('   ')).toBe('');
    expect(construirClaveCacheComparador('PlayStation 5', 'USD')).toBe('playstation 5 ps5|USD');
    expect(construirClaveCacheComparador('PlayStation 5', null)).toBe('playstation 5 ps5|CRC');
    expect(construirClaveCacheComparador('PlayStation 5')).toBe('playstation 5 ps5|CRC');

    const mockVerificar = jest.fn().mockImplementation(async (url) => ({
      valida: true,
      urlCanon: url,
      tituloHtml: 'PlayStation 5 Slim - Haven Costa Rica',
      precioHtml: 349000,
      monedaHtml: 'CRC',
      disponibilidadOkHtml: true,
      evidenciaHtmlExtraida: true,
    }));

    const resInicial = await compararPreciosComercios({
      usuarioId: 1,
      nombreProducto: 'PlayStation 5 Slim',
      moneda: 'CRC',
      buscarWebDirectaImpl: async () => [
        {
          comercio_nombre: 'Haven Costa Rica',
          producto_encontrado: 'PlayStation 5 Slim',
          precio_contado: 349000,
          moneda: 'CRC',
          url_fuente: 'https://havencostarica.com/producto/ps5-slim',
        },
      ],
      verificarUrlImpl: mockVerificar,
      modelos: {
        ejecutarAgenteBusqueda: async () => ({ ok: true, datos: { resultados: [] }, executedTools: [] }),
        CatalogoPrecioReferencial: { findAll: jest.fn().mockResolvedValue([]) },
      },
    });
    expect(resInicial.fuente).toBe('busqueda_web');
    expect(resInicial.desde_cache_reciente).toBe(false);
    expect(resInicial.resultados).toHaveLength(1);

    // Re-guardar clave existente actualiza la entrada sin duplicar
    const resActualizado = await compararPreciosComercios({
      usuarioId: 1,
      nombreProducto: 'PlayStation 5 Slim',
      moneda: 'CRC',
      buscarWebDirectaImpl: async () => [
        {
          comercio_nombre: 'Haven Costa Rica',
          producto_encontrado: 'PlayStation 5 Slim',
          precio_contado: 345000,
          moneda: 'CRC',
          url_fuente: 'https://havencostarica.com/producto/ps5-slim',
        },
      ],
      verificarUrlImpl: async (url) => ({
        valida: true,
        urlCanon: url,
        tituloHtml: 'PlayStation 5 Slim - Haven Costa Rica',
        precioHtml: 345000,
        monedaHtml: 'CRC',
        disponibilidadOkHtml: true,
        evidenciaHtmlExtraida: true,
      }),
      modelos: {
        ejecutarAgenteBusqueda: async () => ({ ok: true, datos: { resultados: [] }, executedTools: [] }),
        CatalogoPrecioReferencial: { findAll: jest.fn().mockResolvedValue([]) },
      },
    });
    expect(resActualizado.resultados[0].precio_contado).toBe(345000);

    // Busqueda posterior vacia/degradada debe servir desde cache reciente y devolver clones independientes
    resActualizado.resultados[0].comercio_nombre = 'MUTADO_EXTERNO';
    const resDesdeCache = await compararPreciosComercios({
      usuarioId: 1,
      nombreProducto: 'PlayStation 5 Slim',
      moneda: 'CRC',
      buscarWebDirectaImpl: async () => [],
      modelos: {
        ejecutarAgenteBusqueda: async () => ({ ok: false, status: 429, motivo: 'RATE_LIMIT', datos: { resultados: [] }, executedTools: [] }),
        CatalogoPrecioReferencial: { findAll: jest.fn().mockResolvedValue([]) },
      },
    });
    expect(resDesdeCache.desde_cache_reciente).toBe(true);
    expect(resDesdeCache.degradado).toBe(false);
    expect(resDesdeCache.fuente).toBe('busqueda_web');
    expect(resDesdeCache.resultados).toHaveLength(1);
    expect(resDesdeCache.resultados[0].comercio_nombre).toBe('Haven Costa Rica');

    // Expiracion TTL elimina la entrada y no cachea resultados vacios
    const resExpirado = await compararPreciosComercios({
      usuarioId: 1,
      nombreProducto: 'PlayStation 5 Slim',
      moneda: 'CRC',
      cacheTtlMs: -1,
      buscarWebDirectaImpl: async () => [],
      modelos: {
        ejecutarAgenteBusqueda: async () => ({ ok: true, datos: { resultados: [] }, executedTools: [] }),
        CatalogoPrecioReferencial: { findAll: jest.fn().mockResolvedValue([]) },
      },
    });
    expect(resExpirado.desde_cache_reciente).toBe(false);
    expect(resExpirado.fuente).toBe('sin_resultados');
    expect(resExpirado.resultados).toHaveLength(0);

    // Producto vacio / sin resultados no se cachea
    const resVacio = await compararPreciosComercios({
      usuarioId: 1,
      nombreProducto: '   ',
      moneda: 'CRC',
      buscarWebDirectaImpl: async () => [],
      modelos: {
        ejecutarAgenteBusqueda: async () => ({ ok: true, datos: { resultados: [] }, executedTools: [] }),
        CatalogoPrecioReferencial: { findAll: jest.fn().mockResolvedValue([]) },
      },
    });
    expect(resVacio.desde_cache_reciente).toBe(false);
    expect(resVacio.resultados).toHaveLength(0);

    // Desalojo FIFO al superar 80 entradas
    limpiarCacheComparador();
    for (let i = 1; i <= CACHE_COMPARADOR_MAX_ENTRADAS + 1; i += 1) {
      const productoFifo = `Consola Retro ${i}`;
      await compararPreciosComercios({
        usuarioId: 1,
        nombreProducto: productoFifo,
        moneda: 'CRC',
        buscarWebDirectaImpl: async () => [
          {
            comercio_nombre: 'Haven Costa Rica',
            producto_encontrado: productoFifo,
            precio_contado: 150000,
            moneda: 'CRC',
            url_fuente: `https://havencostarica.com/producto/consola-${i}`,
          },
        ],
        verificarUrlImpl: async (url) => ({
          valida: true,
          urlCanon: url,
          tituloHtml: `${productoFifo} - Haven Costa Rica`,
          precioHtml: 150000,
          monedaHtml: 'CRC',
          disponibilidadOkHtml: true,
          evidenciaHtmlExtraida: true,
        }),
        modelos: {
          ejecutarAgenteBusqueda: async () => ({ ok: true, datos: { resultados: [] }, executedTools: [] }),
          CatalogoPrecioReferencial: { findAll: jest.fn().mockResolvedValue([]) },
        },
      });
    }

    const resFifoPrimeroDesalojado = await compararPreciosComercios({
      usuarioId: 1,
      nombreProducto: 'Consola Retro 1',
      moneda: 'CRC',
      buscarWebDirectaImpl: async () => [],
      modelos: {
        ejecutarAgenteBusqueda: async () => ({ ok: true, datos: { resultados: [] }, executedTools: [] }),
        CatalogoPrecioReferencial: { findAll: jest.fn().mockResolvedValue([]) },
      },
    });
    expect(resFifoPrimeroDesalojado.desde_cache_reciente).toBe(false);
    expect(resFifoPrimeroDesalojado.fuente).toBe('sin_resultados');

    const resFifoUltimoVigente = await compararPreciosComercios({
      usuarioId: 1,
      nombreProducto: `Consola Retro ${CACHE_COMPARADOR_MAX_ENTRADAS + 1}`,
      moneda: 'CRC',
      buscarWebDirectaImpl: async () => [],
      modelos: {
        ejecutarAgenteBusqueda: async () => ({ ok: true, datos: { resultados: [] }, executedTools: [] }),
        CatalogoPrecioReferencial: { findAll: jest.fn().mockResolvedValue([]) },
      },
    });
    expect(resFifoUltimoVigente.desde_cache_reciente).toBe(true);
    expect(resFifoUltimoVigente.resultados).toHaveLength(1);
  });

  test('env.js valida SERPER_API_KEY y TAVILY_API_KEY como opcionales sin exigirlos en local o pruebas', () => {
    const { validarEntorno } = require('../../src/config/env');
    const baseEnv = { ...process.env };
    delete baseEnv.SERPER_API_KEY;
    delete baseEnv.TAVILY_API_KEY;

    const sinLlaves = validarEntorno(baseEnv);
    expect(sinLlaves.SERPER_API_KEY).toBe('');
    expect(sinLlaves.TAVILY_API_KEY).toBe('');

    const conLlaves = validarEntorno({
      ...baseEnv,
      SERPER_API_KEY: '  serper-clave-demo  ',
      TAVILY_API_KEY: '  tvly-clave-demo  ',
    });
    expect(conLlaves.SERPER_API_KEY).toBe('serper-clave-demo');
    expect(conLlaves.TAVILY_API_KEY).toBe('tvly-clave-demo');
    // Restaura singleton cachedEnv para evitar efectos laterales con el entorno activo
    validarEntorno(process.env);
  });

  test('Serper Google Search CR (gl=cr, hl=es): 2 consultas paralelas, rich snippets, WAF 403 CR, rechazo SPA opaco y 0 llamadas a Groq', async () => {
    expect(TIMEOUT_SERPER_MS).toBe(4200);
    expect(esRedirectorGoogleGenerico('https://www.google.com/url?q=https://extremetechcr.com')).toBe(true);
    expect(esRedirectorGoogleGenerico('https://shopping.google.com/product/123')).toBe(true);
    expect(esRedirectorGoogleGenerico('https://extremetechcr.com/producto/gta-6')).toBe(false);
    expect(esRedirectorGoogleGenerico('no-url')).toBe(false);

    expect(extraerPrecioRichSnippetSerper({ price: 43000, currency: 'CRC' })).toEqual({
      precio: 43000,
      moneda: 'CRC',
    });
    expect(extraerPrecioRichSnippetSerper({ price: 69.99, currency: 'USD' })).toEqual({
      precio: 69.99,
      moneda: 'USD',
    });
    expect(extraerPrecioRichSnippetSerper({ price: '44,900', currency: 'CRC' })).toEqual({
      precio: 44900,
      moneda: 'CRC',
    });
    expect(extraerPrecioRichSnippetSerper({ price: '79.99', currency: 'USD' })).toEqual({
      precio: 79.99,
      moneda: 'USD',
    });
    expect(
      extraerPrecioRichSnippetSerper({
        priceRange: '₡42,500 - ₡49,000',
        snippet: 'Desde 12 cuotas de ₡4,200 mensual',
      })
    ).toEqual({ precio: 42500, moneda: 'CRC' });

    const callsSerper = [];
    const mockFetchSerper = jest.fn(async (url, opts) => {
      callsSerper.push({ url, opts });
      if (url === 'https://google.serper.dev/search') {
        const body = JSON.parse(opts.body);
        if (body.q.includes('GTA 6')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              organic: [
                {
                  link: 'https://www.tiendavertigo.com/product?referenceCode=GTA6-PS5',
                  title: 'GTA 6 PS5',
                  snippet: 'Costa Rica ₡45,000',
                },
                {
                  link: 'https://extremetechcr.com/tienda/grand-theft-auto-vi-ps5',
                  title: 'Grand Theft Auto VI PS5',
                  snippet: 'Disponible en Costa Rica Contado ₡44,900',
                },
                {
                  link: 'https://www.amazon.com/dp/B099999999',
                  title: 'Grand Theft Auto VI PS5',
                  snippet: '$69.99',
                },
                {
                  link: 'https://www.ign.com/games/grand-theft-auto-6',
                  title: 'GTA 6 Preview',
                  snippet: 'Release news',
                },
              ],
              shopping: [
                {
                  link: 'https://www.google.com/shopping/product/12345',
                  title: 'Redirect Google',
                  price: '₡41,000',
                },
                {
                  link: 'https://intekcr.com/product/grand-theft-auto-vi-ps5/',
                  title: 'Grand Theft Auto VI PS5',
                  price: 42400,
                  currency: 'CRC',
                },
              ],
            }),
          };
        }
        return {
          ok: true,
          status: 200,
          json: async () => ({
            organic: [
              {
                link: 'https://videojuegoshaven.com/producto/grand-theft-auto-vi-ps5-preventa/',
                title: 'Grand Theft Auto VI PS5 - Haven Costa Rica',
                priceRange: '₡43,000',
                snippet: 'Preventa Costa Rica ₡43,000 entrega GAM',
              },
              {
                link: 'https://extremetechcr.com/collections/juegos-ps5',
                title: 'Catalogo juegos PS5',
                snippet: '₡44,900',
              },
            ],
          }),
        };
      }
      // DuckDuckGo nunca debe ser llamado cuando SERPER_API_KEY esta configurado
      if (String(url).includes('duckduckgo.com')) {
        throw new Error('NO_DEBE_LLAMAR_DDG');
      }
      return { ok: false, status: 404, body: { cancel: jest.fn() } };
    });

    const resSerperDirecto = await buscarConSerperCostaRica(
      ['Grand Theft Auto VI precio Costa Rica', 'GTA 6 comprar Costa Rica'],
      { apiKey: 'serper-test-key', fetchImpl: mockFetchSerper }
    );
    expect(callsSerper).toHaveLength(2);
    callsSerper.forEach(({ url, opts }) => {
      expect(url).toBe('https://google.serper.dev/search');
      expect(opts.method).toBe('POST');
      expect(opts.headers['X-API-KEY']).toBe('serper-test-key');
      const parsedBody = JSON.parse(opts.body);
      expect(parsedBody.gl).toBe('cr');
      expect(parsedBody.hl).toBe('es');
      expect(parsedBody.num).toBe(10);
    });
    const urlsDirectas = resSerperDirecto.map((c) => c.url_fuente);
    expect(urlsDirectas).toContain('https://extremetechcr.com/tienda/grand-theft-auto-vi-ps5');
    expect(urlsDirectas).toContain('https://intekcr.com/product/grand-theft-auto-vi-ps5/');
    expect(urlsDirectas).toContain('https://videojuegoshaven.com/producto/grand-theft-auto-vi-ps5-preventa/');
    expect(urlsDirectas.some((u) => u.includes('amazon.com') || u.includes('ign.com') || u.includes('google.com'))).toBe(
      false
    );
    expect(urlsDirectas.some((u) => u.includes('/collections/'))).toBe(false);

    // Flujo completo compararPreciosComercios usando Serper via buscarEnWebDirectaCostaRica:
    // - Acepta WAF 403 en videojuegoshaven.com (slug valido + precio CR snippet)
    // - Rechaza WAF 403 en tiendavertigo.com/product?referenceCode=... (URL opaca)
    // - Verifica HTML JSON-LD en extremetechcr.com e intekcr.com -> 3 comercios -> 0 llamadas a Groq
    const origFetch = global.fetch;
    const origSerperKey = process.env.SERPER_API_KEY;
    const spyInfo = jest.spyOn(console, 'info').mockImplementation(() => {});
    const spyGroq = jest.fn();

    try {
      process.env.SERPER_API_KEY = 'serper-live-mock-key';
      global.fetch = jest.fn(async (url, opts) => {
        if (url === 'https://google.serper.dev/search') {
          return mockFetchSerper(url, opts);
        }
        if (String(url).includes('duckduckgo.com')) {
          throw new Error('NO_DEBE_LLAMAR_DDG');
        }
        if (String(url).includes('videojuegoshaven.com')) {
          return { ok: false, status: 403, body: { cancel: jest.fn() } };
        }
        if (String(url).includes('tiendavertigo.com')) {
          return { ok: false, status: 403, body: { cancel: jest.fn() } };
        }
        if (String(url).includes('intekcr.com')) {
          return {
            ok: true,
            status: 200,
            text: async () =>
              '<html><head><script type="application/ld+json">{"@type":"Product","name":"Grand Theft Auto VI PS5","offers":{"@type":"Offer","price":42400,"priceCurrency":"CRC","availability":"https://schema.org/InStock"}}</script></head><body><h1>Grand Theft Auto VI PS5</h1></body></html>',
          };
        }
        if (String(url).includes('extremetechcr.com')) {
          return {
            ok: true,
            status: 200,
            text: async () =>
              '<html><head><title>Grand Theft Auto VI PS5 | ExtremeTech CR</title></head><body><h1>Grand Theft Auto VI PS5</h1><span>Contado ₡44,900</span></body></html>',
          };
        }
        return { ok: false, status: 404, body: { cancel: jest.fn() } };
      });

      const resIntegradoSerper = await compararPreciosComercios({
        usuarioId: 1,
        nombreProducto: 'Grand Theft Auto VI',
        precioContado: 50000,
        moneda: 'CRC',
        buscarWebDirectaImpl: buscarEnWebDirectaCostaRica,
        verificarUrlImpl: (url, opciones) =>
          verificarUrlEnVivo(url, {
            ...opciones,
            lookupImpl: async () => [{ address: '172.67.150.10', family: 4 }],
          }),
        modelos: {
          ejecutarAgenteBusqueda: spyGroq,
          CatalogoPrecioReferencial: { findAll: jest.fn().mockResolvedValue([]) },
        },
      });

      expect(spyGroq).not.toHaveBeenCalled();
      expect(resIntegradoSerper.fuente).toBe('busqueda_web');
      expect(resIntegradoSerper.degradado).toBe(false);
      expect(resIntegradoSerper.resultados).toHaveLength(3);
      expect(resIntegradoSerper.resultados.map((r) => r.comercio_nombre)).toEqual([
        'Intek CR',
        'Haven Costa Rica',
        'ExtremeTech CR',
      ]);
      expect(resIntegradoSerper.resultados.some((r) => r.url_fuente.includes('tiendavertigo.com'))).toBe(false);

      const logComparador = JSON.parse(spyInfo.mock.calls.find(([t]) => t === '[ComparadorCR]')[1]);
      expect(logComparador.capa1Proveedor).toBe('serper');
      expect(logComparador.capa2Ejecutada).toBe(false);
    } finally {
      global.fetch = origFetch;
      spyInfo.mockRestore();
      if (origSerperKey === undefined) delete process.env.SERPER_API_KEY;
      else process.env.SERPER_API_KEY = origSerperKey;
    }
  });

  test('groqClient.ejecutarAgenteBusqueda aplica failover 120b -> 20b -> groq/compound-mini sin exponer claves ni PII y maneja 404 controlado', async () => {
    const spyWarn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const spyBit = jest.spyOn(BitacoraAgenteIa, 'create').mockResolvedValue({});

    const err429ConPiiYKey = Object.assign(new Error('HTTP Error'), {
      status: 429,
      headers: {
        get: (name) =>
          name === 'x-ratelimit-remaining-tokens' ? '120' : name === 'retry-after' ? '14' : null,
      },
      error: {
        error: {
          message:
            'Rate limit reached for key gsk_supersecreto123456 on account persona@solon.test please retry after 14s with detailed quota metrics exceeded'.repeat(
              2
            ),
        },
      },
    });

    const mockChatFailover3 = jest
      .fn()
      .mockRejectedValueOnce(err429ConPiiYKey)
      .mockRejectedValueOnce(err429ConPiiYKey)
      .mockResolvedValueOnce({
        choices: [
          {
            message: {
              content: JSON.stringify({
                resultados: [
                  {
                    comercio_nombre: 'Haven Costa Rica',
                    producto_encontrado: 'Grand Theft Auto VI PS5',
                    precio_contado: 43000,
                    moneda: 'CRC',
                    url_fuente: 'https://videojuegoshaven.com/producto/grand-theft-auto-vi-ps5-preventa/',
                  },
                ],
              }),
              executed_tools: [
                { url: 'https://videojuegoshaven.com/producto/grand-theft-auto-vi-ps5-preventa/' },
              ],
            },
          },
        ],
        usage: { prompt_tokens: 90, completion_tokens: 40 },
      });

    const resCompound = await groqClient.ejecutarAgenteBusqueda({
      usuarioId: 1,
      codigoAgente: 'AGENTE_3_COMPARADOR',
      modelo: 'openai/gpt-oss-120b',
      systemPrompt: 'Devuelve JSON',
      datosEntrada: { nombre_producto: 'Grand Theft Auto VI' },
      schemaSalida: require('../../src/services/ia/comparadorComerciosAgent').schemaComparacionWeb,
      clienteGroq: { chat: { completions: { create: mockChatFailover3 } } },
    });

    expect(mockChatFailover3).toHaveBeenCalledTimes(3);
    expect(mockChatFailover3.mock.calls[0][0].model).toBe('openai/gpt-oss-120b');
    expect(mockChatFailover3.mock.calls[1][0].model).toBe('openai/gpt-oss-20b');
    expect(mockChatFailover3.mock.calls[2][0].model).toBe('groq/compound-mini');
    expect(mockChatFailover3.mock.calls[2][0].tools).toBeUndefined();
    expect(mockChatFailover3.mock.calls[2][0].response_format).toBeUndefined();
    expect(resCompound.ok).toBe(true);
    expect(resCompound.modelo).toBe('groq/compound-mini');
    expect(resCompound.executedTools).toHaveLength(1);

    const warn429Calls = spyWarn.mock.calls.filter(([tag]) => tag === '[GroqBusqueda:429]');
    expect(warn429Calls.length).toBe(2);
    const payloadWarn = JSON.parse(warn429Calls[0][1]);
    expect(payloadWarn.retryAfter).toBe('14');
    expect(payloadWarn.remainingTokens).toBe('120');
    expect(payloadWarn.detalle.length).toBeLessThanOrEqual(160);
    expect(payloadWarn.detalle).not.toMatch(/gsk_supersecreto|persona@solon\.test/);

    // Si groq/compound-mini retorna 404 despues de 429 previos, retorna fallo controlado sin excepcion
    const err404 = Object.assign(new Error('Model not found'), { status: 404 });
    const mock429Luego404 = jest
      .fn()
      .mockRejectedValueOnce(err429ConPiiYKey)
      .mockRejectedValueOnce(err429ConPiiYKey)
      .mockRejectedValueOnce(err404);
    const res404Controlado = await groqClient.ejecutarAgenteBusqueda({
      usuarioId: 1,
      codigoAgente: 'AGENTE_3_COMPARADOR',
      modelo: 'openai/gpt-oss-120b',
      systemPrompt: 'Devuelve JSON',
      datosEntrada: { nombre_producto: 'Grand Theft Auto VI' },
      schemaSalida: require('../../src/services/ia/comparadorComerciosAgent').schemaComparacionWeb,
      clienteGroq: { chat: { completions: { create: mock429Luego404 } } },
    });
    expect(res404Controlado).toEqual({
      ok: false,
      modelo: 'groq/compound-mini',
      motivo: 'GROQ_RATE_LIMIT',
      status: 429,
      datos: { resultados: [] },
      executedTools: [],
    });

    spyWarn.mockRestore();
    spyBit.mockRestore();
  });

  test('Bloque A integral: consultas progresivas, micro-reintento en frio, taxonomia nicho, precio HTML real, nombres limpios, ordenamiento equivalente y timeout Groq', async () => {
    const spyInfo = jest.spyOn(console, 'info').mockImplementation(() => {});
    const spyBit = jest.spyOn(BitacoraAgenteIa, 'create').mockResolvedValue({});

    // 1. Sanitizacion y consultas progresivas en Karategi, Monitor MSI y Manga
    expect(
      sanitizarConsultaProducto('KARATEGI DE COMPETICIÓN KUMITE "LIGHT PRO" – 2 CHAQUETAS y 1 PANTALÓN')
    ).toBe('KARATEGI DE COMPETICIÓN KUMITE LIGHT PRO 2 CHAQUETAS y 1 PANTALÓN');

    const qKarate = construirConsultasBusquedaCr(
      'KARATEGI DE COMPETICIÓN KUMITE "LIGHT PRO" – 2 CHAQUETAS y 1 PANTALÓN'
    );
    expect(qKarate.consultaPrecisa).not.toMatch(/["–]|chaquetas|pantal/i);
    expect(qKarate.consultaNuclear).toBe('Karategi Kumite');
    expect(qKarate.consultaAmpliacion).toBe('karategi karate Costa Rica');

    const qMonitor = construirConsultasBusquedaCr(
      'Monitor LED 27" MSI MAG 274CQPF X32 CURVO 0.5MS - 320HZ - 2560X1440'
    );
    expect(qMonitor.consultaNuclear).toContain('MSI');
    expect(qMonitor.consultaNuclear).toContain('274CQPF');
    expect(qMonitor.consultaPrecisa).not.toMatch(/2560X1440|0\.5MS|320HZ/i);

    const qManga = construirConsultasBusquedaCr('The Promised Neverland, Vol. 10');
    expect(qManga.consultaNuclear).toBe('The Promised Neverland Vol 10');
    expect(qManga.consultaAmpliacion).toBe('The Promised Neverland manga Costa Rica');

    // 2. Taxonomia de nicho: karategi -> uniforme_artes_marciales (nunca calzado_ropa ni deporte_fitness); Vol. 10 -> libro_manga
    expect(
      detectarCategoriaProducto('KARATEGI DE COMPETICIÓN KUMITE "LIGHT PRO" – 2 CHAQUETAS y 1 PANTALÓN')
    ).toBe('uniforme_artes_marciales');
    expect(detectarCategoriaProducto('The Promised Neverland, Vol. 10')).toBe('libro_manga');

    const perfilKarate = extraerPerfilProducto(
      'KARATEGI DE COMPETICIÓN KUMITE "LIGHT PRO" – 2 CHAQUETAS y 1 PANTALÓN'
    );
    expect(
      evaluarCoincidenciaProducto(
        perfilKarate,
        {
          comercio_nombre: 'Dojo CR',
          producto_encontrado: 'Karategi Kumite Competencia',
          precio_contado: 105000,
          moneda: 'CRC',
          url_fuente: 'https://dojocr.com/producto/karategi-kumite',
          origen: 'busqueda_web',
        },
        'Karategi Kumite Competencia',
        { precioObjetivoCrc: 107000, evidenciaHtmlExtraida: true }
      )
    ).toMatchObject({ aceptado: true, nivel_coincidencia: 'modelo_exacto' });

    expect(
      evaluarCoincidenciaProducto(
        perfilKarate,
        {
          comercio_nombre: 'Dojo CR',
          producto_encontrado: 'Uniforme de Karate tradicional blanco',
          precio_contado: 75000,
          moneda: 'CRC',
          url_fuente: 'https://dojocr.com/producto/uniforme-karate-blanco',
          origen: 'busqueda_web',
        },
        'Uniforme de Karate tradicional blanco',
        { precioObjetivoCrc: 107000, evidenciaHtmlExtraida: true }
      )
    ).toMatchObject({ aceptado: true, nivel_coincidencia: 'similar' });

    const perfilManga = extraerPerfilProducto('The Promised Neverland, Vol. 10');
    expect(
      evaluarCoincidenciaProducto(
        perfilManga,
        {
          comercio_nombre: 'Buscalibre Costa Rica',
          producto_encontrado: 'Libro The Promised Neverland, Vol. 10 En Inglés De Shirai Kaiu Tapa Blanda',
          precio_contado: 4728,
          moneda: 'CRC',
          url_fuente: 'https://www.buscalibre.co.cr/libro-the-promised-neverland-vol-10/p/123',
          origen: 'busqueda_web',
        },
        'The Promised Neverland Vol. 10',
        { precioObjetivoCrc: 10000, evidenciaHtmlExtraida: true }
      )
    ).toMatchObject({ aceptado: true, nivel_coincidencia: 'modelo_exacto' });

    expect(
      evaluarCoincidenciaProducto(
        perfilManga,
        {
          comercio_nombre: 'Buscalibre Costa Rica',
          producto_encontrado: 'Libro The Promised Neverland, Vol. 9 En Inglés',
          precio_contado: 4700,
          moneda: 'CRC',
          url_fuente: 'https://www.buscalibre.co.cr/libro-the-promised-neverland-vol-9/p/122',
          origen: 'busqueda_web',
        },
        'The Promised Neverland Vol. 9',
        { precioObjetivoCrc: 10000, evidenciaHtmlExtraida: true }
      )
    ).toMatchObject({ aceptado: true, nivel_coincidencia: 'similar' });

    const perfilLibroSinVol = extraerPerfilProducto('El Principito Libro Tapa Blanda');
    expect(
      evaluarCoincidenciaProducto(
        perfilLibroSinVol,
        {
          comercio_nombre: 'Libreria Internacional',
          producto_encontrado: 'Libro El Principito',
          precio_contado: 6500,
          moneda: 'CRC',
          url_fuente: 'https://www.libreriainternacional.com/producto/el-principito',
          origen: 'busqueda_web',
        },
        'Libro El Principito Tapa Blanda',
        { precioObjetivoCrc: 7000, evidenciaHtmlExtraida: true }
      )
    ).toMatchObject({ aceptado: true, nivel_coincidencia: 'modelo_exacto' });

    const qTaekwondo = construirConsultasBusquedaCr('Dobok Taekwondo WT');
    expect(qTaekwondo.consultaAmpliacion).toBe('Dobok Taekwondo Costa Rica');

    expect(
      ordenarComparacionesPorPrecioEquivalente(
        [
          { comercio_nombre: 'C50k', precio_contado: 50000, moneda: 'CRC', nivel_coincidencia: 'modelo_exacto' },
          { comercio_nombre: 'U50', precio_contado: 50, moneda: 'USD', nivel_coincidencia: 'modelo_exacto' },
        ],
        'USD',
        { venta_usd: 510, compra_usd: 500 }
      ).map((c) => c.comercio_nombre)
    ).toEqual(['U50', 'C50k']);
    expect(ordenarComparacionesPorPrecioEquivalente(null, 'CRC', 510)).toEqual([]);

    // 3. Nombres comerciales limpios
    expect(
      resolverNombreComercioLimpio({
        ogSiteName: 'IGAMING | Tienda de hardware y gaming',
        urlFinal: 'https://igamingcr.com/p/monitor',
      })
    ).toBe('iGaming');
    expect(
      resolverNombreComercioLimpio({
        ogSiteName: 'BrothersTechcr',
        urlFinal: 'https://brotherstechcr.com/p/monitor',
      })
    ).toBe('Brothers Tech CR');
    expect(
      resolverNombreComercioLimpio({
        ogSiteName: 'Innovacellcr',
        urlFinal: 'https://innovacellcr.com/p/monitor',
      })
    ).toBe('Innovacell CR');
    expect(
      resolverNombreComercioLimpio({
        ogSiteName: 'Soporteconsolascr',
        urlFinal: 'https://soporteconsolascr.com/p/ps5',
      })
    ).toBe('Soporte Consolas CR');

    // 4. Micro-reintento en frio + Ronda 2 automatica + prioridad precio HTML real (4728 sobre snippet 4955)
    limpiarCacheComparador();
    let intentosTimeout = 0;
    let rondaBuscador = 0;
    const spyGroqNoLlamar = jest.fn();
    const resRonda2YReintento = await compararPreciosComercios({
      usuarioId: 1,
      nombreProducto: 'The Promised Neverland, Vol. 10',
      precioContado: 10000,
      moneda: 'CRC',
      buscarWebDirectaImpl: async () => {
        rondaBuscador += 1;
        if (rondaBuscador === 1) {
          const arr = [
            {
              comercio_nombre: 'Buscalibre Costa Rica',
              precio_contado: 4955,
              moneda: 'CRC',
              url_fuente: 'https://www.buscalibre.co.cr/libro-the-promised-neverland-vol-10/p/123',
              producto_encontrado: 'The Promised Neverland, Vol. 10',
              snippet_rescate: '₡4,955 Costa Rica',
              origen: 'busqueda_web',
              origen_capa1: true,
              proveedor_capa1: 'serper',
            },
          ];
          Object.defineProperty(arr, 'proveedor', { value: 'serper', enumerable: false });
          return arr;
        }
        const arr2 = [
          {
            comercio_nombre: 'Libreria Internacional',
            precio_contado: 6200,
            moneda: 'CRC',
            url_fuente: 'https://www.libreriainternacional.com/producto/the-promised-neverland-vol-10',
            producto_encontrado: 'The Promised Neverland Vol. 10',
            snippet_rescate: '₡6,200',
            origen: 'busqueda_web',
            origen_capa1: true,
            proveedor_capa1: 'serper',
          },
        ];
        Object.defineProperty(arr2, 'proveedor', { value: 'serper', enumerable: false });
        return arr2;
      },
      verificarUrlImpl: async (url) => {
        if (url.includes('buscalibre.co.cr')) {
          intentosTimeout += 1;
          if (intentosTimeout === 1) {
            return { valida: false, status: 0, urlFinal: url, motivo: 'red_o_timeout' };
          }
          return {
            valida: true,
            status: 200,
            urlFinal: url,
            tituloHtml: 'The Promised Neverland, Vol. 10',
            precioHtml: 4728,
            monedaHtml: 'CRC',
            disponibilidadOkHtml: true,
            evidenciaHtmlExtraida: true,
          };
        }
        return {
          valida: true,
          status: 200,
          urlFinal: url,
          tituloHtml: 'The Promised Neverland, Vol. 10',
          precioHtml: 5900,
          monedaHtml: 'CRC',
          disponibilidadOkHtml: true,
          evidenciaHtmlExtraida: true,
        };
      },
      modelos: {
        ejecutarAgenteBusqueda: spyGroqNoLlamar,
        CatalogoPrecioReferencial: { findAll: jest.fn().mockResolvedValue([]) },
      },
    });

    expect(intentosTimeout).toBe(2);
    expect(rondaBuscador).toBe(2);
    expect(spyGroqNoLlamar).not.toHaveBeenCalled();
    expect(resRonda2YReintento.resultados.map((r) => [r.comercio_nombre, r.precio_contado, r.nivel_coincidencia])).toEqual([
      ['Buscalibre Costa Rica', 4728, 'modelo_exacto'],
      ['Libreria Internacional', 5900, 'modelo_exacto'],
    ]);

    // 5. Ordenamiento estricto por precio equivalente BCCR
    const ordenMon = ordenarComparacionesPorPrecioEquivalente(
      [
        { comercio_nombre: 'Intelec', precio_contado: 131000, moneda: 'CRC', nivel_coincidencia: 'modelo_exacto' },
        { comercio_nombre: 'Jimenez & Tanzi', precio_contado: 130300, moneda: 'CRC', nivel_coincidencia: 'modelo_exacto' },
      ],
      'CRC',
      510
    );
    expect(ordenMon.map((c) => c.comercio_nombre)).toEqual(['Jimenez & Tanzi', 'Intelec']);

    const ordenMulti = ordenarComparacionesPorPrecioEquivalente(
      [
        { comercio_nombre: 'D99', precio_contado: 99.99, moneda: 'USD', nivel_coincidencia: 'modelo_exacto' },
        { comercio_nombre: 'C43', precio_contado: 43000, moneda: 'CRC', nivel_coincidencia: 'modelo_exacto' },
        { comercio_nombre: 'Sim', precio_contado: 20, moneda: 'USD', nivel_coincidencia: 'similar' },
        { comercio_nombre: 'B425', precio_contado: 42500, moneda: 'CRC', nivel_coincidencia: 'modelo_exacto' },
        { comercio_nombre: 'A42', precio_contado: 42, moneda: 'USD', nivel_coincidencia: 'modelo_exacto' },
      ],
      'CRC',
      510
    );
    expect(ordenMulti.map((c) => c.comercio_nombre)).toEqual(['A42', 'B425', 'C43', 'D99', 'Sim']);

    // 6. groqClient.ejecutarAgenteBusqueda con timeoutMs y deadlineMs agotado detiene ejecucion cleanly
    const mockCreateConOpts = jest.fn(async (_payload, opts) => {
      expect(opts.signal).toBeDefined();
      expect(opts.timeout).toBeGreaterThanOrEqual(3500);
      expect(opts.timeout).toBeLessThanOrEqual(9500);
      return {
        choices: [{ message: { content: '{"resultados":[]}', executed_tools: [] } }],
        usage: { prompt_tokens: 10, completion_tokens: 5 },
      };
    });
    const resConTimeout = await groqClient.ejecutarAgenteBusqueda({
      usuarioId: 1,
      codigoAgente: 'AGENTE_3_COMPARADOR',
      modelo: 'openai/gpt-oss-120b',
      systemPrompt: 'Devuelve JSON',
      datosEntrada: { nombre_producto: 'Monitor MSI' },
      schemaSalida: require('../../src/services/ia/comparadorComerciosAgent').schemaComparacionWeb,
      clienteGroq: { chat: { completions: { create: mockCreateConOpts } } },
      timeoutMs: 6000,
      deadlineMs: Date.now() + 15000,
    });
    expect(resConTimeout.ok).toBe(true);

    const mockNoLlamado = jest.fn();
    const resDeadlineAgotado = await groqClient.ejecutarAgenteBusqueda({
      usuarioId: 1,
      codigoAgente: 'AGENTE_3_COMPARADOR',
      modelo: 'openai/gpt-oss-120b',
      systemPrompt: 'Devuelve JSON',
      datosEntrada: { nombre_producto: 'Monitor MSI' },
      schemaSalida: require('../../src/services/ia/comparadorComerciosAgent').schemaComparacionWeb,
      clienteGroq: { chat: { completions: { create: mockNoLlamado } } },
      deadlineMs: Date.now() + 1000,
    });
    expect(mockNoLlamado).not.toHaveBeenCalled();
    expect(resDeadlineAgotado.ok).toBe(false);
    expect(resDeadlineAgotado.status).toBe(504);

    spyInfo.mockRestore();
    spyBit.mockRestore();
  });

  test('refinamiento CR: detectarProductoAgotado, uniforme_artes_marciales, sinonimos locales, moneda_o_pais_no_cr y guardia de gama', async () => {
    // 1. detectarProductoAgotado: Nivel 1 JSON-LD OutOfStock/SoldOut/Discontinued vs InStock mixto
    const htmlJsonLdAgotado = `
      <html><head>
        <title>Kimono Kárate Blanco Ligero Ajustado | Decathlon Costa Rica</title>
        <script type="application/ld+json">
          {"@type":"Product","name":"Kimono Karate Blanco","offers":{"@type":"Offer","price":"17990","priceCurrency":"CRC","availability":"https://schema.org/OutOfStock"}}
        </script>
      </head><body><p>₡17,990</p></body></html>`;
    expect(detectarProductoAgotado(htmlJsonLdAgotado)).toEqual({
      agotado: true,
      motivo: 'producto_agotado_jsonld',
    });

    // Nivel 2 HTML estilo Decathlon sin JSON-LD availability InStock
    const htmlDecathlonAgotado = `
      <html><head><title>Kimono Kárate Blanco Ligero Ajustado | Decathlon Costa Rica</title></head>
      <body>
        <h1>Kimono Kárate Blanco Ligero Ajustado</h1>
        <span class="badge out-of-stock">Agotado</span>
        <p>₡17.990,00</p>
        <button type="button" class="notify-btn">AVÍSAME CUANDO ESTÉ DISPONIBLE</button>
      </body></html>`;
    expect(detectarProductoAgotado(htmlDecathlonAgotado)).toEqual({
      agotado: true,
      motivo: 'producto_agotado',
    });

    // Tallas mixtas: al menos un offer InStock -> no agotado
    const htmlMixtoInStock = `
      <html><head>
        <script type="application/ld+json">
          {"@type":"Product","name":"Karategi","offers":[
            {"@type":"Offer","price":"107000","priceCurrency":"CRC","availability":"https://schema.org/OutOfStock"},
            {"@type":"Offer","price":"107000","priceCurrency":"CRC","availability":"https://schema.org/InStock"}
          ]}
        </script>
      </head><body><span class="out-of-stock">Talla 160 agotada</span><button>Agregar al carrito</button></body></html>`;
    expect(detectarProductoAgotado(htmlMixtoInStock)).toEqual({ agotado: false });

    // verificarUrlEnVivo descarta PDP agotada con motivo producto_agotado
    const fetchAgotado = jest.fn(async () => ({
      ok: true,
      status: 200,
      headers: { get: () => 'text/html; charset=utf-8' },
      text: async () => htmlDecathlonAgotado,
    }));
    const checkAgotado = await verificarUrlEnVivo('https://www.decathlon.co.cr/p/kimono-karate-ligero', {
      fetchImpl: fetchAgotado,
      lookupImpl: async () => [{ address: '93.184.216.34', family: 4 }],
      perfilObjetivo: extraerPerfilProducto('KARATEGI DE COMPETICIÓN KUMITE "LIGHT PRO"'),
    });
    expect(checkAgotado.valida).toBe(false);
    expect(checkAgotado.motivo).toBe('producto_agotado');

    // 2. Blindaje moneda/pais extranjero (EUR / CLP -> moneda_o_pais_no_cr; USD CR -> USD)
    const htmlDaedoEur = `
      <html><head>
        <title>Karategi Kumite Light Pro | Daedo</title>
        <script type="application/ld+json">
          {"@type":"Product","name":"Karategi Kumite Light Pro","offers":{"@type":"Offer","price":"219.00","priceCurrency":"EUR","availability":"https://schema.org/InStock"}}
        </script>
      </head><body><p>€219,00 IVA incluido</p></body></html>`;
    const metaDaedo = extraerMetadatosHtml(htmlDaedoEur, 'https://www.daedo.com/karategi-light-pro');
    expect(metaDaedo.monedaExtranjeraNoCr).toBe('EUR');
    expect(metaDaedo.monedaHtml).toBeNull();

    const checkDaedo = await verificarUrlEnVivo('https://www.daedo.com/karategi-light-pro', {
      fetchImpl: jest.fn(async () => ({
        ok: true,
        status: 200,
        headers: { get: () => 'text/html' },
        text: async () => htmlDaedoEur,
      })),
      lookupImpl: async () => [{ address: '93.184.216.34', family: 4 }],
    });
    expect(checkDaedo.valida).toBe(false);
    expect(checkDaedo.motivo).toBe('moneda_o_pais_no_cr');

    const htmlChileClp = `
      <html><head><title>Karategi Kumite | Deportes Kumite</title></head>
      <body><h1>Karategi Kumite WKF</h1><p>$89.990 CLP pesos chilenos</p></body></html>`;
    const checkClp = await verificarUrlEnVivo('https://deporteskumite.com/producto/karategi', {
      fetchImpl: jest.fn(async () => ({
        ok: true,
        status: 200,
        headers: { get: () => 'text/html' },
        text: async () => htmlChileClp,
      })),
      lookupImpl: async () => [{ address: '93.184.216.34', family: 4 }],
    });
    expect(checkClp.valida).toBe(false);
    expect(checkClp.motivo).toBe('moneda_o_pais_no_cr');

    expect(
      esComercioDigitalCostaRica(
        'https://arawazacr.com/producto/arawaza-deluxe-evo-combo-kumite-aprobado-wkf',
        'Arawaza Costa Rica Heredia Tel +506 2222-1111 SINPE $250.00'
      )
    ).toBe(true);

    // 3. uniforme_artes_marciales, aislamiento por disciplina, exclusion de accesorios y guardia de gama
    const objetivoKarategi = 'KARATEGI DE COMPETICIÓN KUMITE "LIGHT PRO" – 2 CHAQUETAS y 1 PANTALÓN';
    const perfilKarategi = extraerPerfilProducto(objetivoKarategi);
    expect(perfilKarategi.categoria).toBe('uniforme_artes_marciales');
    expect(perfilKarategi.esAccesorio).toBe(false);
    expect(detectarDisciplinaArtesMarciales(objetivoKarategi)).toBe('karate');

    const sinCr = expandirConsultasSinonimoCr(perfilKarategi, objetivoKarategi);
    expect(sinCr.consultasRonda1).toContain('uniforme de karate kumite Costa Rica');
    expect(sinCr.consultasRonda1).toContain('karategui kumite WKF Costa Rica');
    expect(sinCr.consultasRonda2).toContain('karategui Costa Rica precio');
    expect(sinCr.consultasRonda2).toContain('uniforme de karate competencia Costa Rica');

    // Accesorios/protecciones rechazados
    for (const accTitle of [
      'Arawaza Protector Corporal Universal – WKF Approved',
      'Espinillera WKF Karate',
      'Cinturón de Karate Blanco',
      'Tarjeta de Regalo Arawaza',
      'Pantalón de Karate Blanco',
    ]) {
      expect(esAccesorioArtesMarciales(accTitle)).toBe(true);
      expect(
        evaluarCoincidenciaProducto(
          perfilKarategi,
          {
            comercio_nombre: 'Tienda Marcial CR',
            producto_encontrado: accTitle,
            precio_contado: 45000,
            moneda: 'CRC',
            url_fuente: 'https://dojocr.cr/producto/item',
            origen: 'busqueda_web',
          },
          accTitle,
          { precioObjetivoCrc: 107000, evidenciaHtmlExtraida: true }
        ).aceptado
      ).toBe(false);
    }

    // Sub-disciplinas distintas rechazadas
    for (const otraDisc of ['Judogi Mizuno Competición', 'Dobok Taekwondo WKF Adidas']) {
      expect(
        evaluarCoincidenciaProducto(
          perfilKarategi,
          {
            comercio_nombre: 'Dojo CR',
            producto_encontrado: otraDisc,
            precio_contado: 95000,
            moneda: 'CRC',
            url_fuente: 'https://dojocr.cr/producto/uniforme',
            origen: 'busqueda_web',
          },
          otraDisc,
          { precioObjetivoCrc: 107000, evidenciaHtmlExtraida: true }
        )
      ).toMatchObject({ aceptado: false, motivo_clasificacion: 'categoria_cruzada' });
    }

    // Kimono basico ligero de iniciacion a ₡17,990 rechazado como gama_inferior_no_comparable
    expect(
      evaluarCoincidenciaProducto(
        perfilKarategi,
        {
          comercio_nombre: 'Decathlon Costa Rica',
          producto_encontrado: 'Kimono Kárate Blanco Ligero Ajustado',
          precio_contado: 17990,
          moneda: 'CRC',
          url_fuente: 'https://www.decathlon.co.cr/p/kimono-karate-ligero',
          origen: 'busqueda_web',
        },
        'Kimono Kárate Blanco Ligero Ajustado | Decathlon Costa Rica',
        { precioObjetivoCrc: 107000, evidenciaHtmlExtraida: true }
      )
    ).toMatchObject({ aceptado: false, motivo_clasificacion: 'gama_inferior_no_comparable' });

    // Arawaza Deluxe Evo Combo Kumite WKF en USD ($250) y Uniforme de Karate Everlast (₡47,968.50) aceptados como similar
    expect(
      evaluarCoincidenciaProducto(
        perfilKarategi,
        {
          comercio_nombre: 'Arawaza Costa Rica',
          producto_encontrado: 'Arawaza Deluxe Evo – Combo KUMITE – Aprobado WKF',
          precio_contado: 250,
          moneda: 'USD',
          url_fuente: 'https://arawazacr.com/producto/arawaza-deluxe-evo-combo-kumite-aprobado-wkf',
          origen: 'busqueda_web',
        },
        'Arawaza Deluxe Evo – Combo KUMITE – Aprobado WKF | Arawaza Costa Rica',
        {
          precioObjetivoCrc: 107000,
          tipoCambioVenta: 510,
          textoVisibleHtml: 'Arawaza Costa Rica Heredia uniforme de karate dos chaquetas y un pantalon',
          evidenciaHtmlExtraida: true,
        }
      )
    ).toMatchObject({ aceptado: true, nivel_coincidencia: 'similar' });

    expect(
      evaluarCoincidenciaProducto(
        perfilKarategi,
        {
          comercio_nombre: 'Costa Rica Mall',
          producto_encontrado: 'Uniforme de Karate Everlast',
          precio_contado: 47968.5,
          moneda: 'CRC',
          url_fuente: 'https://costaricamall.net/tienda/uniforme-de-karate-everlast',
          origen: 'busqueda_web',
        },
        'Uniforme de Karate Everlast | Costa Rica Mall',
        {
          precioObjetivoCrc: 107000,
          textoVisibleHtml: 'San Jose Costa Rica Uniforme de Karate Everlast talla M',
          evidenciaHtmlExtraida: true,
        }
      )
    ).toMatchObject({ aceptado: true, nivel_coincidencia: 'similar' });

    expect(
      evaluarCoincidenciaProducto(
        perfilKarategi,
        {
          comercio_nombre: 'Dojo CR',
          producto_encontrado: 'Karategi Light Pro Kumite Aprobado WKF',
          precio_contado: 99000,
          moneda: 'CRC',
          url_fuente: 'https://dojocr.cr/producto/karategi-light-pro-kumite',
          origen: 'busqueda_web',
        },
        'Karategi Light Pro Kumite Aprobado WKF | Dojo CR',
        { precioObjetivoCrc: 107000, evidenciaHtmlExtraida: true }
      )
    ).toMatchObject({ aceptado: true, nivel_coincidencia: 'modelo_exacto' });

    // Monedas extranjeras directas rechazadas
    expect(
      evaluarCoincidenciaProducto(
        perfilKarategi,
        {
          comercio_nombre: 'Daedo España',
          producto_encontrado: 'Karategi Kumite Light Pro',
          precio_contado: 219,
          moneda: 'EUR',
          url_fuente: 'https://daedo.com/karategi-light-pro',
          origen: 'busqueda_web',
        },
        'Karategi Kumite Light Pro',
        { precioObjetivoCrc: 107000, evidenciaHtmlExtraida: true }
      )
    ).toMatchObject({ aceptado: false, motivo_clasificacion: 'moneda_o_pais_no_cr' });

    // 4. Cobertura de ramas adicionales: stock HTML/JSON-LD crudo, monedas OpenGraph/Microdata/json_inline/ins, disciplinas y guardia de precio
    expect(detectarProductoAgotado('')).toEqual({ agotado: false });
    expect(detectarProductoAgotado('', { offers: [{ availability: 'SoldOut' }] })).toEqual({
      agotado: true,
      motivo: 'producto_agotado_jsonld',
    });
    expect(
      detectarProductoAgotado('', { availability: 'https://schema.org/InStock' })
    ).toEqual({ agotado: false });
    expect(detectarProductoAgotado('', { disponibilidadOk: false })).toEqual({
      agotado: true,
      motivo: 'producto_agotado_jsonld',
    });
    expect(
      detectarProductoAgotado(
        '<span class="out-of-stock">Agotado</span><button disabled>Agregar al carrito</button>'
      )
    ).toEqual({ agotado: true, motivo: 'producto_agotado' });
    expect(
      detectarProductoAgotado(
        '<span class="out-of-stock">Talla S agotada</span><button type="submit">Agregar al carrito</button>'
      )
    ).toEqual({ agotado: false });
    expect(
      detectarProductoAgotado(
        '<p>Producto agotado actualmente</p><button aria-disabled="true">Comprar ahora</button>'
      )
    ).toEqual({ agotado: true, motivo: 'producto_agotado' });

    expect(
      extraerMetadatosHtml(
        '<meta property="og:price:amount" content="199.00"><meta property="og:price:currency" content="EUR">',
        'https://tienda.com/item'
      ).monedaExtranjeraNoCr
    ).toBe('EUR');
    expect(
      extraerMetadatosHtml(
        '<span itemprop="price" content="89990"></span><span itemprop="priceCurrency" content="CLP"></span>',
        'https://tienda.com/item'
      ).monedaExtranjeraNoCr
    ).toBe('CLP');
    expect(
      extraerMetadatosHtml('<ins>MXN $1,999</ins>', 'https://tienda.com/item').monedaExtranjeraNoCr
    ).toBe('MXN');
    expect(
      extraerMetadatosHtml(
        '<script>{"price":"350000","priceCurrency":"COP"}</script>',
        'https://tienda.com/item'
      ).monedaExtranjeraNoCr
    ).toBe('COP');
    expect(
      extraerMetadatosHtml('<body><p>ARS 45000</p></body>', 'https://tienda.com/item').monedaExtranjeraNoCr
    ).toBe('ARS');
    expect(
      extraerMetadatosHtml('<body><p>PEN 450</p></body>', 'https://tienda.com/item').monedaExtranjeraNoCr
    ).toBe('PEN');
    expect(
      extraerMetadatosHtml('<body><p>GBP 180</p></body>', 'https://tienda.com/item').monedaExtranjeraNoCr
    ).toBe('GBP');
    expect(extraerPrecioContadoSinCuotas('$89.990 CLP')).toBeNull();

    expect(esComercioDigitalCostaRica('https://tienda.cl/karategi', 'Costa Rica')).toBe(false);
    expect(detectarDisciplinaArtesMarciales('')).toBeNull();
    expect(detectarDisciplinaArtesMarciales('Judogi Mizuno')).toBe('judo');
    expect(detectarDisciplinaArtesMarciales('Dobok Taekwondo WKF')).toBe('taekwondo');
    expect(detectarDisciplinaArtesMarciales('Kimono BJJ Jiu Jitsu')).toBe('bjj');

    expect(
      expandirConsultasSinonimoCr(extraerPerfilProducto('Uniforme de karate blanco')).consultasRonda1
    ).toContain('uniforme de karate Costa Rica');
    expect(expandirConsultasSinonimoCr(extraerPerfilProducto('Judogi Mizuno')).consultasRonda1).toContain(
      'uniforme de judo judogi Costa Rica'
    );
    expect(
      expandirConsultasSinonimoCr(extraerPerfilProducto('Dobok Taekwondo WKF')).consultasRonda1
    ).toContain('uniforme taekwondo dobok Costa Rica');
    expect(
      expandirConsultasSinonimoCr(extraerPerfilProducto('Kimono BJJ Jiu Jitsu')).consultasRonda1
    ).toContain('kimono jiu jitsu bjj gi Costa Rica');

    // Guardia de precio y gama: modelo_exacto < 0.20x rechazado, similar >= 40000 < 0.35x sin palabra principiante -> precio_fuera_de_rango, similar < 40000 a 0.25x aceptado
    expect(
      evaluarCoincidenciaProducto(
        perfilKarategi,
        {
          comercio_nombre: 'Dojo CR',
          producto_encontrado: 'Karategi Light Pro Kumite Aprobado WKF',
          precio_contado: 15000,
          moneda: 'CRC',
          url_fuente: 'https://dojocr.cr/producto/karategi-light-pro',
          origen: 'busqueda_web',
        },
        'Karategi Light Pro Kumite Aprobado WKF | Dojo CR',
        { precioObjetivoCrc: 107000, evidenciaHtmlExtraida: true }
      )
    ).toMatchObject({ aceptado: false, motivo_clasificacion: 'precio_fuera_de_rango' });

    expect(
      evaluarCoincidenciaProducto(
        perfilKarategi,
        {
          comercio_nombre: 'Dojo CR',
          producto_encontrado: 'Uniforme de Karate Intermedio',
          precio_contado: 30000,
          moneda: 'CRC',
          url_fuente: 'https://dojocr.cr/producto/uniforme-karate-intermedio',
          origen: 'busqueda_web',
        },
        'Uniforme de Karate Intermedio | Dojo CR',
        { precioObjetivoCrc: 107000, evidenciaHtmlExtraida: true }
      )
    ).toMatchObject({ aceptado: false, motivo_clasificacion: 'precio_fuera_de_rango' });

    const perfilCamiseta = extraerPerfilProducto('Camiseta Deportiva Running Azul');
    expect(
      evaluarCoincidenciaProducto(
        perfilCamiseta,
        {
          comercio_nombre: 'Sport CR',
          producto_encontrado: 'Camiseta Running Azul Básica',
          precio_contado: 5000,
          moneda: 'CRC',
          url_fuente: 'https://sportcr.cr/producto/camiseta-running',
          origen: 'busqueda_web',
        },
        'Camiseta Running Azul Básica | Sport CR',
        { precioObjetivoCrc: 20000, evidenciaHtmlExtraida: true }
      )
    ).toMatchObject({ aceptado: true, nivel_coincidencia: 'similar' });

    // comparador end-to-end mockeado rechaza agotado + extranjero y conserva tienda CR comparable
    limpiarCacheComparador();
    const spyComparadorInfo = jest.spyOn(console, 'info').mockImplementation(() => {});
    const resEndToEnd = await compararPreciosComercios({
      nombreProducto: objetivoKarategi,
      precioContado: 107000,
      moneda: 'CRC',
      tipoCambioVenta: 510,
      buscarWebDirectaImpl: async () => [
        {
          comercio_nombre: 'Decathlon Costa Rica',
          producto_encontrado: 'Kimono Kárate Blanco Ligero Ajustado',
          precio_contado: 17990,
          moneda: 'CRC',
          url_fuente: 'https://www.decathlon.co.cr/p/kimono-karate-ligero',
          origen: 'busqueda_web',
        },
        {
          comercio_nombre: 'Daedo',
          producto_encontrado: 'Karategi Light Pro',
          precio_contado: 219,
          moneda: 'EUR',
          url_fuente: 'https://www.daedo.com/karategi-light-pro',
          origen: 'busqueda_web',
        },
        {
          comercio_nombre: 'Arawaza Costa Rica',
          producto_encontrado: 'Arawaza Deluxe Evo – Combo KUMITE – Aprobado WKF',
          precio_contado: 250,
          moneda: 'USD',
          url_fuente: 'https://arawazacr.com/producto/arawaza-deluxe-evo-combo-kumite-aprobado-wkf',
          snippet_rescate: 'Heredia Costa Rica +506 2222-1111 $250.00',
          origen: 'busqueda_web',
        },
      ],
      verificarUrlImpl: async (urlTarget) => {
        if (urlTarget.includes('decathlon')) {
          return { valida: false, status: 200, urlFinal: urlTarget, motivo: 'producto_agotado' };
        }
        if (urlTarget.includes('daedo')) {
          return { valida: false, status: 200, urlFinal: urlTarget, motivo: 'moneda_o_pais_no_cr' };
        }
        return {
          valida: true,
          status: 200,
          urlFinal: urlTarget,
          motivo: 'ok',
          tituloHtml: 'Arawaza Deluxe Evo – Combo KUMITE – Aprobado WKF | Arawaza Costa Rica',
          textoVisibleHtml: 'Arawaza Costa Rica Heredia uniforme de karate dos chaquetas y un pantalon +506',
          precioHtml: 250,
          monedaHtml: 'USD',
          disponibilidadOkHtml: true,
          evidenciaHtmlExtraida: true,
        };
      },
      modelos: { ejecutarAgenteBusqueda: jest.fn(async () => ({ ok: true, datos: { resultados: [] }, executedTools: [] })) },
    });
    const logsComparador = spyComparadorInfo.mock.calls
      .filter((args) => args[0] === '[ComparadorCR]')
      .map((args) => JSON.parse(args[1]));
    spyComparadorInfo.mockRestore();

    expect(resEndToEnd.resultados).toHaveLength(1);
    expect(resEndToEnd.enlaces_descartados).toBe(2);
    expect(resEndToEnd.resultados[0]).toMatchObject({
      comercio_nombre: 'Arawaza Costa Rica',
      nivel_coincidencia: 'similar',
      moneda: 'USD',
    });
    const ultimoLogComp = logsComparador[logsComparador.length - 1];
    expect(ultimoLogComp.muestraDescartes.join(' ')).toContain('producto_agotado');
    expect(ultimoLogComp.muestraDescartes.join(' ')).toContain('moneda_o_pais_no_cr');
  });

  test('soporte automotriz CR: parsearNumeroPrecio, taxonomia vehiculo, inferencia de marca, extraccion contextual y URLs individuales', async () => {
    // 1. Parser de miles con punto vs decimales reales
    expect(parsearNumeroPrecio('$31.690')).toBe(31690);
    expect(parsearNumeroPrecio('$24.590')).toBe(24590);
    expect(parsearNumeroPrecio('₡10.600.000')).toBe(10600000);
    expect(parsearNumeroPrecio('₡4.728')).toBe(4728);
    expect(parsearNumeroPrecio('$31.690.00')).toBe(31690);
    expect(parsearNumeroPrecio('DESDE US$ 31.690.')).toBe(31690);
    expect(parsearNumeroPrecio('$42.00')).toBe(42);
    expect(parsearNumeroPrecio('$99.99')).toBe(99.99);
    expect(parsearNumeroPrecio('')).toBeNull();
    expect(extraerPrecioContadoSinCuotas('DESDE US$ 31.690')).toEqual({ precio: 31690, moneda: 'USD' });

    // 2. Taxonomia automotriz e inferencia de marca
    const yarisObjetivo = 'YARIS SD HIGH LINE 1.5L CVT';
    expect(detectarCategoriaProducto(yarisObjetivo)).toBe('vehiculo');
    expect(inferirMarcaVehiculoCr(yarisObjetivo)).toBe('Toyota');
    expect(inferirMarcaVehiculoCr('Toyota Hilux 2.4L 4x4')).toBe('Toyota');
    expect(inferirMarcaVehiculoCr('CR-V Touring AWD')).toBe('Honda');
    expect(inferirMarcaVehiculoCr('Sportage GT Line')).toBe('Kia');
    expect(inferirMarcaVehiculoCr('Producto sin marca automotriz')).toBeNull();
    expect(detectarModeloVehiculoCr(yarisObjetivo)).toBe('yaris');

    const perfilYaris = extraerPerfilProducto(yarisObjetivo);
    expect(perfilYaris.categoria).toBe('vehiculo');
    expect(perfilYaris.marca).toBe('toyota');
    expect(perfilYaris.modeloVehiculo).toBe('yaris');

    const qYaris = expandirConsultasSinonimoCr(perfilYaris, yarisObjetivo);
    expect(qYaris.consultasRonda1[0]).toContain('Toyota');
    expect(qYaris.consultasRonda1.some((q) => q.includes('Toyota Yaris') && q.includes('Costa Rica'))).toBe(
      true
    );
    expect(qYaris.consultasRonda1.some((q) => /\bcomprar\b/i.test(q))).toBe(false);

    const qHilux = expandirConsultasSinonimoCr(
      extraerPerfilProducto('Toyota Hilux 2.4L 4x4'),
      'Toyota Hilux 2.4L 4x4'
    );
    expect(qHilux.consultasRonda1.some((q) => q.includes('Toyota Hilux'))).toBe(true);

    // 3. URLs individuales de agencias/portales vs listados genericos y spa opacas retail
    expect(esFichaVehiculoIndividualCr('https://crautos.com/autosusados/cardetail.cfm?c=61987559')).toBe(true);
    expect(esUrlListadoGenerico('https://crautos.com/autosusados/cardetail.cfm?c=61987559')).toBe(false);
    expect(esUrlProductoParametricaOpaca('https://crautos.com/autosusados/cardetail.cfm?c=61987559')).toBe(
      false
    );

    expect(esFichaVehiculoIndividualCr('https://www.toyotacr.com/autos/yaris-sedan')).toBe(true);
    expect(esUrlListadoGenerico('https://www.toyotacr.com/autos/yaris-sedan')).toBe(false);
    expect(
      esUrlListadoGenerico(
        'https://www.encuentra24.com/costa-rica-es/autos-autos-usados/toyota-yaris-2024/28945123'
      )
    ).toBe(false);

    expect(
      esUrlListadoGenerico('https://www.purdyusados.com/autos/usados?sort=a.year&page=9')
    ).toBe(true);
    expect(
      esUrlListadoGenerico('https://www.encuentra24.com/costa-rica-es/autos-usados/toyota/yaris')
    ).toBe(true);
    expect(
      esUrlProductoParametricaOpaca('https://www.tiendavertigo.com/product?referenceCode=12345')
    ).toBe(true);

    // 4. Extraccion contextual en HTML estilo toyotacr.com/autos/yaris-sedan (ignora <nav> de Agya $17.900)
    const htmlToyotaCr = `
      <html>
        <head><title>Yaris Sedán | Toyota Costa Rica</title></head>
        <body>
          <header>
            <nav>
              <a href="/autos/agya">Agya desde $17.900</a>
              <a href="/autos/raize">Raize desde $24.900</a>
            </nav>
          </header>
          <main>
            <h1>Toyota Yaris Sedán</h1>
            <article>
              <h2>YARIS SD HIGH LINE 1.5L CVT</h2>
              <p>DESDE $31.690</p>
              <p>Motor 1.5L transmisión CVT</p>
            </article>
          </main>
          <footer>Toyota Costa Rica · Purdy Motor +506</footer>
        </body>
      </html>`;
    const metaToyota = extraerMetadatosHtml(
      htmlToyotaCr,
      'https://www.toyotacr.com/autos/yaris-sedan',
      '',
      perfilYaris
    );
    expect(metaToyota.precioHtml).toBe(31690);
    expect(metaToyota.monedaHtml).toBe('USD');
    expect(metaToyota.fuenteExtraccionHtml).toBe('vehiculo_contextual');
    expect(metaToyota.coincidenciaContextualVehiculo).toBe(true);

    const evalYarisExacto = evaluarCoincidenciaProducto(
      perfilYaris,
      {
        comercio_nombre: 'Toyota Costa Rica',
        producto_encontrado: 'Yaris Sedán',
        precio_contado: metaToyota.precioHtml,
        moneda: metaToyota.monedaHtml,
        url_fuente: 'https://www.toyotacr.com/autos/yaris-sedan',
        origen: 'busqueda_web',
        coincidencia_contextual_vehiculo: metaToyota.coincidenciaContextualVehiculo,
      },
      metaToyota.tituloHtml,
      {
        precioObjetivoCrc: 31690 * 510,
        tipoCambioVenta: 510,
        h1Texto: metaToyota.h1Texto,
        textoVisibleHtml: metaToyota.textoVisibleHtml,
        evidenciaHtmlExtraida: true,
      }
    );
    expect(evalYarisExacto).toMatchObject({ aceptado: true, nivel_coincidencia: 'modelo_exacto' });

    const checkYarisVivo = await verificarUrlEnVivo('https://www.toyotacr.com/autos/yaris-sedan', {
      fetchImpl: jest.fn(async () => ({
        ok: true,
        status: 200,
        headers: { get: () => 'text/html' },
        text: async () => htmlToyotaCr,
      })),
      lookupImpl: async () => [{ address: '93.184.216.34', family: 4 }],
      perfilObjetivo: perfilYaris,
    });
    expect(checkYarisVivo.valida).toBe(true);
    expect(checkYarisVivo.precioHtml).toBe(31690);
    expect(checkYarisVivo.monedaHtml).toBe('USD');

    // Similar (Yaris Core usado / Yaris Cross) vs rechazados (Corolla, repuestos)
    expect(
      evaluarCoincidenciaProducto(
        perfilYaris,
        {
          comercio_nombre: 'CRAutos',
          producto_encontrado: 'Toyota Yaris 2023 Core Manual',
          precio_contado: 10600000,
          moneda: 'CRC',
          url_fuente: 'https://crautos.com/autosusados/cardetail.cfm?c=61987559',
          origen: 'busqueda_web',
        },
        'Toyota Yaris 2023 - CRAutos',
        { precioObjetivoCrc: 31690 * 510, tipoCambioVenta: 510, evidenciaHtmlExtraida: true }
      )
    ).toMatchObject({ aceptado: true, nivel_coincidencia: 'similar' });

    expect(
      evaluarCoincidenciaProducto(
        perfilYaris,
        {
          comercio_nombre: 'Toyota Costa Rica',
          producto_encontrado: 'Toyota Yaris Cross 2025',
          precio_contado: 33500,
          moneda: 'USD',
          url_fuente: 'https://www.toyotacr.com/autos/yaris-cross',
          origen: 'busqueda_web',
        },
        'Toyota Yaris Cross | Toyota Costa Rica',
        { precioObjetivoCrc: 31690 * 510, tipoCambioVenta: 510, evidenciaHtmlExtraida: true }
      )
    ).toMatchObject({ aceptado: true, nivel_coincidencia: 'similar' });

    expect(
      evaluarCoincidenciaProducto(
        perfilYaris,
        {
          comercio_nombre: 'Toyota Costa Rica',
          producto_encontrado: 'Toyota Corolla Sedan CVT 2025',
          precio_contado: 34900,
          moneda: 'USD',
          url_fuente: 'https://www.toyotacr.com/autos/corolla',
          origen: 'busqueda_web',
        },
        'Toyota Corolla Sedan CVT | Toyota Costa Rica',
        { precioObjetivoCrc: 31690 * 510, tipoCambioVenta: 510, evidenciaHtmlExtraida: true }
      )
    ).toMatchObject({ aceptado: false, motivo_clasificacion: 'categoria_cruzada' });

    expect(esAccesorioVehiculo('')).toBe(false);
    expect(esAccesorioVehiculo('Filtro de aceite Toyota Yaris')).toBe(true);
    expect(esFichaVehiculoIndividualCr('invalida')).toBe(false);
    expect(esFichaVehiculoIndividualCr('https://www.toyotacr.com/autos/usados')).toBe(false);
    expect(esFichaVehiculoIndividualCr('https://www.toyotacr.com/autos/yaris-sedan?page=2')).toBe(false);
    expect(inferirMarcaVehiculoCr('Toyota RAV4 Hibrida')).toBe('Toyota');
    expect(detectarModeloVehiculoCr('!@#')).toBeNull();
    expect(parsearNumeroPrecio('31.690,50')).toBe(31690.5);
    expect(parsearNumeroPrecio('31,690.00')).toBe(31690);
    expect(parsearNumeroPrecio('42,50')).toBe(42.5);
    expect(extraerPrecioContextualVehiculo('', perfilYaris)).toBeNull();

    // CRAutos ficha individual sin modelo en slug + fallback de snippet cuando el HTML usa JS
    const checkCrAutos = await verificarUrlEnVivo('https://crautos.com/autosusados/cardetail.cfm?c=61987559', {
      fetchImpl: jest.fn(async () => ({
        ok: true,
        status: 200,
        headers: { get: () => 'text/html' },
        text: async () =>
          '<html><head><title>CRAutos Costa Rica</title></head><body><div>Toyota Yaris 2023 · Pago inicial $99 · ₡10.600.000</div></body></html>',
      })),
      lookupImpl: async () => [{ address: '93.184.216.34', family: 4 }],
      perfilObjetivo: perfilYaris,
      snippetTexto: 'Toyota Yaris 2023 US$ 23.043',
    });
    expect(checkCrAutos.valida).toBe(true);
    expect(checkCrAutos.precioHtml).toBe(10600000);
    expect(checkCrAutos.monedaHtml).toBe('CRC');

    const metaSnippetVehiculo = extraerMetadatosHtml(
      '<html><head><title>Yaris Sedán | Toyota Costa Rica</title></head><body><div id="root"></div></body></html>',
      'https://www.toyotacr.com/autos/yaris-sedan',
      'YARIS SD HIGH LINE 1.5L CVT DESDE $31.690',
      perfilYaris
    );
    expect(metaSnippetVehiculo.precioHtml).toBe(31690);
    expect(metaSnippetVehiculo.monedaHtml).toBe('USD');
    expect(metaSnippetVehiculo.fuenteExtraccionHtml).toBe('snippet');

    const metaJsonVehiculo = extraerMetadatosHtml(
      '<html><head><title>Yaris 2025</title></head><body><script>{"price":"26.390","priceCurrency":"USD"}</script></body></html>',
      'https://www.autos.cr/carros-nuevos/toyota/yaris/',
      '',
      perfilYaris
    );
    expect(metaJsonVehiculo.precioHtml).toBe(26390);
    expect(metaJsonVehiculo.monedaHtml).toBe('USD');

    expect(
      evaluarCoincidenciaProducto(
        perfilYaris,
        {
          comercio_nombre: 'CRAutos',
          producto_encontrado: 'Toyota Yaris 2023 Sedan CVT',
          precio_contado: 23043,
          moneda: 'USD',
          url_fuente: 'https://crautos.com/autosusados/cardetail.cfm?c=61987559',
          origen: 'busqueda_web',
        },
        'CRAutos Costa Rica',
        { precioObjetivoCrc: 31690 * 510, tipoCambioVenta: 510, textoVisibleHtml: 'Toyota Yaris 2023 Sedan CVT', evidenciaHtmlExtraida: true }
      )
    ).toMatchObject({ aceptado: true });

    expect(
      evaluarCoincidenciaProducto(
        perfilYaris,
        {
          comercio_nombre: 'Repuestos CR',
          producto_encontrado: 'Filtro de aceite Toyota Yaris',
          precio_contado: 12000,
          moneda: 'CRC',
          url_fuente: 'https://repuestoscr.cr/filtro-yaris',
          origen: 'busqueda_web',
        },
        'Filtro de aceite Toyota Yaris',
        { precioObjetivoCrc: 31690 * 510, tipoCambioVenta: 510, evidenciaHtmlExtraida: true }
      )
    ).toMatchObject({ aceptado: false, motivo_clasificacion: 'accesorio_o_repuesto' });
  });

  test('pulido automotriz CR: simbolo centavo, miles con espacio, cuotas ignoradas, rescate de snippet, catalogo Autocosmos y portales de clasificados', async () => {
    // 1. Simbolo ¢, espacio tras simbolo y miles con espacio
    expect(extraerPrecioContadoSinCuotas('Toyota YARIS E 2026 ¢ 10,900,000 ($ 23,696)')).toEqual({
      precio: 10900000,
      moneda: 'CRC',
    });
    expect(extraerPrecioContadoSinCuotas('Precio de lista desde: ₡23 100 000')).toEqual({
      precio: 23100000,
      moneda: 'CRC',
    });
    expect(extraerPrecioContadoSinCuotas('¢10.300.000')).toEqual({ precio: 10300000, moneda: 'CRC' });
    expect(extraerPrecioContadoSinCuotas('Desde $ 26 390')).toEqual({ precio: 26390, moneda: 'USD' });
    expect(extraerPrecioDeTexto('¢ 10 900 000')).toEqual({ precio: 10900000, moneda: 'CRC' });
    expect(parsearNumeroPrecio('₡23 100 000')).toBe(23100000);

    // 2. Cuotas, prima y financiamiento nunca se toman como precio
    expect(extraerPrecioContadoSinCuotas('Cuota $ 264/mes')).toBeNull();
    expect(extraerPrecioContadoSinCuotas('Prima mínima: $ 4,478')).toBeNull();
    expect(extraerPrecioContadoSinCuotas('Base de financiamiento $ 18,957')).toBeNull();
    expect(extraerPrecioEtiquetadoVehiculo('')).toBeNull();
    expect(extraerPrecioEtiquetadoVehiculo('Precio del veh\u00edculo: $ 23,696 Prima m\u00ednima: $ 4,739')).toEqual({
      precio: 23696,
      moneda: 'USD',
    });
    expect(extraerPrecioEtiquetadoVehiculo('DESDE $ 500 en accesorios')).toBeNull();
    expect(extraerPrecioEtiquetadoVehiculo('Sin etiqueta de precio $ 23,696')).toBeNull();
    expect(extraerPrecioContadoSinCuotas('\u20a110.600.000 2026')).toEqual({ precio: 10600000, moneda: 'CRC' });
    expect(extraerPrecioContadoSinCuotas('\u00a2 10,900,000 ($ 23,696) Prima m\u00ednima: $ 4,739 Cuota $ 264/mes')).toEqual({
      precio: 10900000,
      moneda: 'CRC',
    });

    const htmlCrAutos = `
      <html><head><title>Toyota YARIS E 2026 | CRAutos</title></head>
      <body>
        <nav><a>Agya $ 17,900</a></nav>
        <main>
          <h1>Toyota YARIS E 2026</h1>
          <p>Precio del vehículo: $ 23,696</p>
          <p>Prima mínima: $ 4,739</p>
          <p>Cuota $ 264/mes</p>
        </main>
      </body></html>`;
    const perfilYarisE = extraerPerfilProducto('Toyota Yaris E 2026');
    const metaCrAutos = extraerMetadatosHtml(
      htmlCrAutos,
      'https://crautos.com/autosusados/cardetail.cfm?c=14652644',
      '',
      perfilYarisE
    );
    expect(metaCrAutos.precioHtml).toBe(23696);
    expect(metaCrAutos.monedaHtml).toBe('USD');
    expect(metaCrAutos.precioHtml).not.toBe(264);

    const htmlSoloEtiqueta = `<html><head><title>Ficha</title></head><body><main><p>Precio de lista desde: ₡23 100 000</p></main></body></html>`;
    const metaEtiqueta = extraerMetadatosHtml(
      htmlSoloEtiqueta,
      'https://www.autocosmos.cr/catalogo/sedan/toyota/yaris-sedan?tr=1',
      '',
      extraerPerfilProducto('Toyota Yaris sedan')
    );
    expect(metaEtiqueta.precioHtml).toBe(23100000);
    expect(metaEtiqueta.monedaHtml).toBe('CRC');

    // 3. Lectura ampliada de 180 KB solo para vehiculos y rescate de precioSnippet (precio cargado por JS)
    const rellenoPesado = 'x'.repeat(120000);
    const htmlToyotaJs = `<html><head><title>Yaris Sedán | Toyota Costa Rica</title></head><body><h1>Toyota Yaris Sedán</h1><div id="root"></div><!-- ${rellenoPesado} --></body></html>`;
    const perfilYarisCorto = extraerPerfilProducto('YARIS SD HIGH LINE 1.5L CVT');
    const checkToyotaJs = await verificarUrlEnVivo('https://www.toyotacr.com/autos/yaris-sedan', {
      fetchImpl: jest.fn(async () => ({
        ok: true,
        status: 200,
        headers: { get: () => 'text/html' },
        text: async () => htmlToyotaJs,
      })),
      lookupImpl: async () => [{ address: '93.184.216.34', family: 4 }],
      perfilObjetivo: perfilYarisCorto,
      snippetTexto: 'YARIS SD NEW LINE 1.5L CVT DESDE $26.390',
    });
    expect(checkToyotaJs.valida).toBe(true);
    expect(checkToyotaJs.precioHtml).toBe(26390);
    expect(checkToyotaJs.monedaHtml).toBe('USD');

    // 4. Fichas de modelo Autocosmos aceptadas, listados de marca y busquedas rechazados
    expect(esUrlListadoGenerico('https://www.autocosmos.cr/catalogo/sedan/toyota/yaris-sedan?tr=1')).toBe(false);
    expect(esFichaVehiculoIndividualCr('https://www.autocosmos.cr/catalogo/sedan/toyota/yaris-sedan?tr=1')).toBe(true);
    expect(esUrlListadoGenerico('https://www.autocosmos.cr/catalogo/hatchback/toyota')).toBe(true);
    expect(esUrlListadoGenerico('https://www.autocosmos.cr/catalogo')).toBe(true);
    expect(
      esUrlListadoGenerico('https://www.autocosmos.cr/catalogo/sedan/toyota/yaris-sedan?page=2')
    ).toBe(true);

    // 5. Consultas de vehiculo: Ronda 2 cubre portales de clasificados con anios
    const consultasYaris = expandirConsultasSinonimoCr(
      perfilYarisCorto,
      'YARIS SD HIGH LINE 1.5L CVT'
    );
    expect(consultasYaris.consultasRonda1).toHaveLength(2);
    expect(
      consultasYaris.consultasRonda2.some((q) => /2024 OR 2025 OR 2026/.test(q) && /crautos OR ticocar OR encuentra24/.test(q))
    ).toBe(true);

    // 6. Deduplicacion: un resultado por dominio por defecto, hasta dos en portales de clasificados de autos
    const candidatosAutos = [
      { comercio_nombre: 'CRAutos', precio_contado: 10900000, moneda: 'CRC', url_fuente: 'https://crautos.com/autosusados/cardetail.cfm?c=14652644', nivel_coincidencia: 'similar' },
      { comercio_nombre: 'CRAutos', precio_contado: 10300000, moneda: 'CRC', url_fuente: 'https://crautos.com/autosusados/cardetail.cfm?c=76784460', nivel_coincidencia: 'similar' },
      { comercio_nombre: 'CRAutos', precio_contado: 10950000, moneda: 'CRC', url_fuente: 'https://crautos.com/autosusados/cardetail.cfm?c=13443527', nivel_coincidencia: 'similar' },
      { comercio_nombre: 'Toyota Costa Rica', precio_contado: 26390, moneda: 'USD', url_fuente: 'https://www.toyotacr.com/autos/yaris-sedan', nivel_coincidencia: 'modelo_exacto' },
      { comercio_nombre: 'Ticocar', precio_contado: 10500000, moneda: 'CRC', url_fuente: 'https://www.ticocar.com/vehiculo/toyota-yaris-e-2024', nivel_coincidencia: 'similar' },
    ];
    const dedupPorDefecto = deduplicarPorComercioYUrl(candidatosAutos);
    expect(dedupPorDefecto.filter((c) => c.url_fuente.includes('crautos.com'))).toHaveLength(1);
    expect(dedupPorDefecto.find((c) => c.url_fuente.includes('crautos.com')).precio_contado).toBe(10300000);

    const dedupAutos = deduplicarPorComercioYUrl(candidatosAutos, { permitirSegundoEnPortalesAuto: true });
    expect(dedupAutos.filter((c) => c.url_fuente.includes('crautos.com'))).toHaveLength(2);
    expect(dedupAutos).toHaveLength(4);

    const dedupMuchosDominios = deduplicarPorComercioYUrl(
      [
        ...candidatosAutos,
        { comercio_nombre: 'Autocosmos', precio_contado: 23100000, moneda: 'CRC', url_fuente: 'https://www.autocosmos.cr/catalogo/sedan/toyota/yaris-sedan', nivel_coincidencia: 'similar' },
      ],
      { permitirSegundoEnPortalesAuto: true }
    );
    expect(dedupMuchosDominios.filter((c) => c.url_fuente.includes('crautos.com'))).toHaveLength(1);
  });
});
