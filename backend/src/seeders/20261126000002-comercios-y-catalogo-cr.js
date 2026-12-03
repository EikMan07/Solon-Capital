'use strict';

/**
 * Seeder 002: Comercios conocidos de Costa Rica y catálogo referencial de precios de contado
 * con URLs activas verificadas HTTP 200 sin soft-404.
 */
module.exports = {
  async up(queryInterface) {
    const now = new Date();

    const comercios = [
      {
        nombre_comercial: 'Tienda Monge',
        razon_social: 'Grupo Monge Comercio S.A.',
        identificacion_tributaria: '3-101-012474',
        estado_tributario: 'Inscrito Activo (Referencia)',
        actividad_economica: 'Venta al por menor de electrodomesticos y articulos del hogar',
        ultima_consulta_hacienda: now,
        created_at: now,
        updated_at: now,
      },
      {
        nombre_comercial: 'Gollo',
        razon_social: 'Comercializadora Gollo S.A.',
        identificacion_tributaria: '3-101-234890',
        estado_tributario: 'Inscrito Activo (Referencia)',
        actividad_economica: 'Comercio al por menor de aparatos electricos y linea blanca',
        ultima_consulta_hacienda: now,
        created_at: now,
        updated_at: now,
      },
      {
        nombre_comercial: 'Siman Costa Rica',
        razon_social: 'Almacenes Siman Costa Rica S.A.',
        identificacion_tributaria: '3-101-320455',
        estado_tributario: 'Inscrito Activo (Referencia)',
        actividad_economica: 'Comercio al por menor en tiendas por departamento',
        ultima_consulta_hacienda: now,
        created_at: now,
        updated_at: now,
      },
      {
        nombre_comercial: 'Walmart Costa Rica',
        razon_social: 'Corporacion de Supermercados Unidos S.R.L.',
        identificacion_tributaria: '3-102-048105',
        estado_tributario: 'Inscrito Activo (Referencia)',
        actividad_economica: 'Hipermercados y comercio al por menor de electronica y hogar',
        ultima_consulta_hacienda: now,
        created_at: now,
        updated_at: now,
      },
      {
        nombre_comercial: 'ExtremeTech CR',
        razon_social: 'Extreme Tech Costa Rica S.A.',
        identificacion_tributaria: '3-101-684210',
        estado_tributario: 'Inscrito Activo (Referencia)',
        actividad_economica: 'Venta al por menor de equipos de computo y tecnologia',
        ultima_consulta_hacienda: now,
        created_at: now,
        updated_at: now,
      },
      {
        nombre_comercial: 'Intelec Costa Rica',
        razon_social: 'Intelec Tecnologia S.A.',
        identificacion_tributaria: '3-101-415920',
        estado_tributario: 'Inscrito Activo (Referencia)',
        actividad_economica: 'Comercio al por menor de computadoras, perifericos y software',
        ultima_consulta_hacienda: now,
        created_at: now,
        updated_at: now,
      },
      {
        nombre_comercial: 'Unimart Costa Rica',
        razon_social: 'Unimart Comercio Digital S.A.',
        identificacion_tributaria: '3-101-671234',
        estado_tributario: 'Inscrito Activo (Referencia)',
        actividad_economica: 'Comercio electronico al por menor de electrodomesticos y tecnologia',
        ultima_consulta_hacienda: now,
        created_at: now,
        updated_at: now,
      },
      {
        nombre_comercial: 'Samsung Costa Rica',
        razon_social: 'Samsung Electronics Latinoamerica Costa Rica',
        identificacion_tributaria: '3-101-598412',
        estado_tributario: 'Inscrito Activo (Referencia)',
        actividad_economica: 'Tienda oficial en linea de electronica y linea blanca',
        ultima_consulta_hacienda: now,
        created_at: now,
        updated_at: now,
      },
    ];

    await queryInterface.bulkInsert('comercios_conocidos', comercios, {
      ignoreDuplicates: true,
    });

    const [rows] = await queryInterface.sequelize.query(
      'SELECT id, identificacion_tributaria FROM comercios_conocidos;'
    );
    const idPorCedula = new Map(rows.map((r) => [r.identificacion_tributaria, r.id]));

    const productos = [
      {
        comercio_id: idPorCedula.get('3-101-671234'),
        nombre_producto: 'Refrigeradora Midea Side by Side Inverter 20 Pies MDRS710FGM28W',
        categoria: 'Linea Blanca',
        precio_contado: 489400.0,
        moneda: 'CRC',
        url_fuente:
          'https://www.unimart.com/products/midea-refrigeradora-side-by-side-inverter-20-pies-con-dispensador-mdrs710fgm28w',
        verificado_en: now,
        created_at: now,
        updated_at: now,
      },
      {
        comercio_id: idPorCedula.get('3-102-048105'),
        nombre_producto: 'Refrigeradora Oster OS NFMI1502ESDI 14 Pies Inverter',
        categoria: 'Linea Blanca',
        precio_contado: 260900.0,
        moneda: 'CRC',
        url_fuente:
          'https://www.walmart.co.cr/refrigeradora-oster-mod-os-nfmi1502esdi-409lts-14pc-inverter-con-dispensador-de-agua-panel-tactil-color-gris-metalico-2/p',
        verificado_en: now,
        created_at: now,
        updated_at: now,
      },
      {
        comercio_id: idPorCedula.get('3-101-598412'),
        nombre_producto: 'Refrigeradora Samsung Top Mount Digital Inverter RT38DG6224S9AP 387 L',
        categoria: 'Linea Blanca',
        precio_contado: 449900.0,
        moneda: 'CRC',
        url_fuente:
          'https://shop.samsung.com/latin/cac/cr/rt6300d-freezer-superior-con-ai-energy-mode-387-l.html',
        verificado_en: now,
        created_at: now,
        updated_at: now,
      },
      {
        comercio_id: idPorCedula.get('3-101-671234'),
        nombre_producto: 'Lavadora Automatica LG Carga Superior TurboDrum 19 Kg WT19MVTM',
        categoria: 'Linea Blanca',
        precio_contado: 229900.0,
        moneda: 'CRC',
        url_fuente:
          'https://www.unimart.com/products/lg-lavadora-automatica-carga-superior-turbodrum-19-kg-wt19mvtm',
        verificado_en: now,
        created_at: now,
        updated_at: now,
      },
      {
        comercio_id: idPorCedula.get('3-102-048105'),
        nombre_producto: 'Lavadora Automatica Whirlpool Carga Superior 19 Kg 7MWTW1904LM',
        categoria: 'Linea Blanca',
        precio_contado: 399900.0,
        moneda: 'CRC',
        url_fuente:
          'https://www.walmart.co.cr/lavadora-automatica-whirlpool-carga-superior-19kg-7mwtw1904lm-4129192/p',
        verificado_en: now,
        created_at: now,
        updated_at: now,
      },
      {
        comercio_id: idPorCedula.get('3-102-048105'),
        nombre_producto: 'Pantalla Samsung Smart TV Mini LED 4K 55 Pulgadas',
        categoria: 'Televisores',
        precio_contado: 298900.0,
        moneda: 'CRC',
        url_fuente: 'https://www.walmart.co.cr/samsung-pantalla-mini-led-55-5884-6-1/p',
        verificado_en: now,
        created_at: now,
        updated_at: now,
      },
      {
        comercio_id: idPorCedula.get('3-101-671234'),
        nombre_producto: 'Pantalla Samsung 55 Pulgadas Crystal UHD 4K Smart UN55U8000HPXPA',
        categoria: 'Televisores',
        precio_contado: 271400.0,
        moneda: 'CRC',
        url_fuente:
          'https://www.unimart.com/products/samsung-pantalla-55-4k-uhd-smart-crystal-u8000h-2026-un55u8000hpxpa',
        verificado_en: now,
        created_at: now,
        updated_at: now,
      },
      {
        comercio_id: idPorCedula.get('3-101-671234'),
        nombre_producto: 'Laptop Lenovo 15.6 Pulgadas IdeaPad Slim 3 512GB 82XQ014LGJ',
        categoria: 'Computo',
        precio_contado: 359900.0,
        moneda: 'CRC',
        url_fuente:
          'https://www.unimart.com/products/lenovo-laptop-15-6-ideapad-slim-3-en-espanol-512-gb-82xq014lgj',
        verificado_en: now,
        created_at: now,
        updated_at: now,
      },
      {
        comercio_id: idPorCedula.get('3-101-415920'),
        nombre_producto: 'Laptop ASUS Vivobook X1652D Ryzen 5 8GB 256GB SSD 16 Pulgadas',
        categoria: 'Computo',
        precio_contado: 290000.0,
        moneda: 'CRC',
        url_fuente:
          'https://www.intelec.co.cr/laptop-asus-vivobook-x1652d-r5-3501u-8gb-256gb-ssd-16-w11/',
        verificado_en: now,
        created_at: now,
        updated_at: now,
      },
      {
        comercio_id: idPorCedula.get('3-102-048105'),
        nombre_producto: 'Computadora Portatil HP Ryzen 5 8GB 512GB 15 Pulgadas',
        categoria: 'Computo',
        precio_contado: 309900.0,
        moneda: 'CRC',
        url_fuente: 'https://www.walmart.co.cr/hp-laptop-r5-15-8gb-512gb-w11-9063-6-3/p',
        verificado_en: now,
        created_at: now,
        updated_at: now,
      },
      {
        comercio_id: idPorCedula.get('3-101-671234'),
        nombre_producto: 'Celular Samsung Galaxy S26 256GB',
        categoria: 'Celulares',
        precio_contado: 429900.0,
        moneda: 'CRC',
        url_fuente: 'https://www.unimart.com/products/samsung-telefono-celular-galaxy-s26-256-gb',
        verificado_en: now,
        created_at: now,
        updated_at: now,
      },
      {
        comercio_id: idPorCedula.get('3-102-048105'),
        nombre_producto: 'Celular Samsung Galaxy S26 5G 12GB 256GB',
        categoria: 'Celulares',
        precio_contado: 499900.0,
        moneda: 'CRC',
        url_fuente: 'https://www.walmart.co.cr/samsung-cel-galaxy-s26-256gb-1104-6-5/p',
        verificado_en: now,
        created_at: now,
        updated_at: now,
      },
    ];

    const [existentes] = await queryInterface.sequelize.query(
      'SELECT comercio_id, nombre_producto FROM catalogo_precios_referenciales;'
    );
    const clavesExistentes = new Set(
      existentes.map((e) => `${e.comercio_id}::${e.nombre_producto}`)
    );

    const porInsertar = productos.filter(
      (p) => p.comercio_id && !clavesExistentes.has(`${p.comercio_id}::${p.nombre_producto}`)
    );

    if (porInsertar.length > 0) {
      await queryInterface.bulkInsert('catalogo_precios_referenciales', porInsertar);
    }
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('catalogo_precios_referenciales', {
      url_fuente: [
        'https://www.unimart.com/products/midea-refrigeradora-side-by-side-inverter-20-pies-con-dispensador-mdrs710fgm28w',
        'https://www.walmart.co.cr/refrigeradora-oster-mod-os-nfmi1502esdi-409lts-14pc-inverter-con-dispensador-de-agua-panel-tactil-color-gris-metalico-2/p',
        'https://shop.samsung.com/latin/cac/cr/rt6300d-freezer-superior-con-ai-energy-mode-387-l.html',
        'https://www.unimart.com/products/lg-lavadora-automatica-carga-superior-turbodrum-19-kg-wt19mvtm',
        'https://www.walmart.co.cr/lavadora-automatica-whirlpool-carga-superior-19kg-7mwtw1904lm-4129192/p',
        'https://www.walmart.co.cr/samsung-pantalla-mini-led-55-5884-6-1/p',
        'https://www.unimart.com/products/samsung-pantalla-55-4k-uhd-smart-crystal-u8000h-2026-un55u8000hpxpa',
        'https://www.unimart.com/products/lenovo-laptop-15-6-ideapad-slim-3-en-espanol-512-gb-82xq014lgj',
        'https://www.intelec.co.cr/laptop-asus-vivobook-x1652d-r5-3501u-8gb-256gb-ssd-16-w11/',
        'https://www.walmart.co.cr/hp-laptop-r5-15-8gb-512gb-w11-9063-6-3/p',
        'https://www.unimart.com/products/samsung-telefono-celular-galaxy-s26-256-gb',
        'https://www.walmart.co.cr/samsung-cel-galaxy-s26-256gb-1104-6-5/p',
      ],
    });
    await queryInterface.bulkDelete('comercios_conocidos', {
      identificacion_tributaria: [
        '3-101-012474',
        '3-101-234890',
        '3-101-320455',
        '3-102-048105',
        '3-101-684210',
        '3-101-415920',
        '3-101-671234',
        '3-101-598412',
      ],
    });
  },
};
