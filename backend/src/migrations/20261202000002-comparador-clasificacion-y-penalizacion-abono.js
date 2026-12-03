'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.addColumn(
        'comparaciones_precio',
        'nivel_coincidencia',
        {
          type: Sequelize.STRING(20),
          allowNull: false,
          defaultValue: 'similar',
        },
        { transaction }
      );

      await queryInterface.addColumn(
        'comparaciones_precio',
        'producto_encontrado',
        {
          type: Sequelize.STRING(220),
          allowNull: true,
        },
        { transaction }
      );

      await queryInterface.addColumn(
        'comparaciones_precio',
        'motivo_clasificacion',
        {
          type: Sequelize.STRING(240),
          allowNull: true,
        },
        { transaction }
      );

      await queryInterface.sequelize.query(
        `
        ALTER TABLE comparaciones_precio
          ADD CONSTRAINT chk_comparaciones_nivel_coincidencia
            CHECK (nivel_coincidencia IN ('modelo_exacto', 'similar'));
        `,
        { transaction }
      );

      await queryInterface.addIndex(
        'comparaciones_precio',
        ['analisis_id', 'nivel_coincidencia', 'precio_contado'],
        {
          name: 'idx_comparaciones_analisis_nivel',
          transaction,
        }
      );

      await queryInterface.addColumn(
        'simulaciones_amortizacion',
        'penalizacion_anticipada_pct',
        {
          type: Sequelize.DECIMAL(5, 2),
          allowNull: false,
          defaultValue: 0,
        },
        { transaction }
      );

      await queryInterface.addColumn(
        'simulaciones_amortizacion',
        'monto_penalizacion_estimada',
        {
          type: Sequelize.DECIMAL(14, 2),
          allowNull: false,
          defaultValue: 0,
        },
        { transaction }
      );

      await queryInterface.sequelize.query(
        `
        ALTER TABLE simulaciones_amortizacion
          ADD CONSTRAINT chk_simulaciones_penalizacion_pct
            CHECK (penalizacion_anticipada_pct >= 0 AND penalizacion_anticipada_pct <= 50),
          ADD CONSTRAINT chk_simulaciones_monto_penalizacion
            CHECK (monto_penalizacion_estimada >= 0);
        `,
        { transaction }
      );
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.removeIndex(
        'comparaciones_precio',
        'idx_comparaciones_analisis_nivel',
        { transaction }
      );

      await queryInterface.sequelize.query(
        `
        ALTER TABLE comparaciones_precio
          DROP CONSTRAINT IF EXISTS chk_comparaciones_nivel_coincidencia;
        ALTER TABLE simulaciones_amortizacion
          DROP CONSTRAINT IF EXISTS chk_simulaciones_penalizacion_pct,
          DROP CONSTRAINT IF EXISTS chk_simulaciones_monto_penalizacion;
        `,
        { transaction }
      );

      await queryInterface.removeColumn('simulaciones_amortizacion', 'monto_penalizacion_estimada', { transaction });
      await queryInterface.removeColumn('simulaciones_amortizacion', 'penalizacion_anticipada_pct', { transaction });
      await queryInterface.removeColumn('comparaciones_precio', 'motivo_clasificacion', { transaction });
      await queryInterface.removeColumn('comparaciones_precio', 'producto_encontrado', { transaction });
      await queryInterface.removeColumn('comparaciones_precio', 'nivel_coincidencia', { transaction });
    });
  },
};
