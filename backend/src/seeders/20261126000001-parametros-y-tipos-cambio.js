'use strict';

/**
 * Seeder 001: Parámetros iniciales del sistema y tipos de cambio base del BCCR.
 */
module.exports = {
  async up(queryInterface) {
    const now = new Date();

    await queryInterface.bulkInsert(
      'parametros_sistema',
      [
        {
          clave: 'variacion_cambiaria_alerta_pct',
          valor: '1.50',
          descripcion: 'Porcentaje minimo de variacion diaria en venta USD del BCCR para disparar alertas cambiarias.',
          actualizado_por: null,
          created_at: now,
          updated_at: now,
        },
      ],
      { ignoreDuplicates: true }
    );

    await queryInterface.bulkInsert(
      'tipos_cambio',
      [
        {
          fecha: '2026-11-25',
          compra_usd: 502.45,
          venta_usd: 510.2,
          fuente: 'BCCR',
          created_at: now,
          updated_at: now,
        },
        {
          fecha: '2026-11-26',
          compra_usd: 503.1,
          venta_usd: 510.85,
          fuente: 'BCCR',
          created_at: now,
          updated_at: now,
        },
      ],
      { ignoreDuplicates: true }
    );
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('tipos_cambio', {
      fecha: ['2026-11-25', '2026-11-26'],
    });
    await queryInterface.bulkDelete('parametros_sistema', {
      clave: ['variacion_cambiaria_alerta_pct'],
    });
  },
};
