'use strict';

/**
 * Seeder 002: Comercios conocidos de Costa Rica y catálogo referencial de precios de contado.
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
        comercio_id: idPorCedula.get('3-101-012474'),
        nombre_producto: 'Refrigeradora Samsung No Frost 14 Pies',
        categoria: 'Linea Blanca',
        precio_contado: 389900.0,
        moneda: 'CRC',
        url_fuente: 'https://www.tiendamonge.com/linea-blanca/refrigeradoras',
        verificado_en: now,
        created_at: now,
        updated_at: now,
      },
      {
        comercio_id: idPorCedula.get('3-101-234890'),
        nombre_producto: 'Refrigeradora Samsung No Frost 14 Pies',
        categoria: 'Linea Blanca',
        precio_contado: 399000.0,
        moneda: 'CRC',
        url_fuente: 'https://www.gollo.com/linea-blanca/refrigeradoras',
        verificado_en: now,
        created_at: now,
        updated_at: now,
      },
      {
        comercio_id: idPorCedula.get('3-101-012474'),
        nombre_producto: 'Lavadora Automatica LG 19 Kg Carga Superior',
        categoria: 'Linea Blanca',
        precio_contado: 349900.0,
        moneda: 'CRC',
        url_fuente: 'https://www.tiendamonge.com/linea-blanca/lavadoras',
        verificado_en: now,
        created_at: now,
        updated_at: now,
      },
      {
        comercio_id: idPorCedula.get('3-102-048105'),
        nombre_producto: 'Lavadora Automatica LG 19 Kg Carga Superior',
        categoria: 'Linea Blanca',
        precio_contado: 329000.0,
        moneda: 'CRC',
        url_fuente: 'https://www.walmart.co.cr/electrodomesticos/lavadoras',
        verificado_en: now,
        created_at: now,
        updated_at: now,
      },
      {
        comercio_id: idPorCedula.get('3-102-048105'),
        nombre_producto: 'Smart TV Samsung 55 Pulgadas 4K UHD',
        categoria: 'Televisores',
        precio_contado: 279900.0,
        moneda: 'CRC',
        url_fuente: 'https://www.walmart.co.cr/electronica/televisores',
        verificado_en: now,
        created_at: now,
        updated_at: now,
      },
      {
        comercio_id: idPorCedula.get('3-101-320455'),
        nombre_producto: 'Smart TV Samsung 55 Pulgadas 4K UHD',
        categoria: 'Televisores',
        precio_contado: 299900.0,
        moneda: 'CRC',
        url_fuente: 'https://cr.siman.com/tecnologia/televisores',
        verificado_en: now,
        created_at: now,
        updated_at: now,
      },
      {
        comercio_id: idPorCedula.get('3-101-684210'),
        nombre_producto: 'Laptop Lenovo IdeaPad Slim 15.6 Ryzen 5 16GB',
        categoria: 'Computo',
        precio_contado: 315000.0,
        moneda: 'CRC',
        url_fuente: 'https://extremetechcr.com/tienda/laptops',
        verificado_en: now,
        created_at: now,
        updated_at: now,
      },
      {
        comercio_id: idPorCedula.get('3-101-415920'),
        nombre_producto: 'Laptop Lenovo IdeaPad Slim 15.6 Ryzen 5 16GB',
        categoria: 'Computo',
        precio_contado: 324000.0,
        moneda: 'CRC',
        url_fuente: 'https://www.intelec.co.cr/computadoras/portatiles',
        verificado_en: now,
        created_at: now,
        updated_at: now,
      },
      {
        comercio_id: idPorCedula.get('3-101-234890'),
        nombre_producto: 'Celular Samsung Galaxy A55 5G 256GB',
        categoria: 'Celulares',
        precio_contado: 239900.0,
        moneda: 'CRC',
        url_fuente: 'https://www.gollo.com/celulares',
        verificado_en: now,
        created_at: now,
        updated_at: now,
      },
      {
        comercio_id: idPorCedula.get('3-101-684210'),
        nombre_producto: 'Celular Samsung Galaxy A55 5G 256GB',
        categoria: 'Celulares',
        precio_contado: 218000.0,
        moneda: 'CRC',
        url_fuente: 'https://extremetechcr.com/tienda/celulares',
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
        'https://www.tiendamonge.com/linea-blanca/refrigeradoras',
        'https://www.gollo.com/linea-blanca/refrigeradoras',
        'https://www.tiendamonge.com/linea-blanca/lavadoras',
        'https://www.walmart.co.cr/electrodomesticos/lavadoras',
        'https://www.walmart.co.cr/electronica/televisores',
        'https://cr.siman.com/tecnologia/televisores',
        'https://extremetechcr.com/tienda/laptops',
        'https://www.intelec.co.cr/computadoras/portatiles',
        'https://www.gollo.com/celulares',
        'https://extremetechcr.com/tienda/celulares',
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
      ],
    });
  },
};
