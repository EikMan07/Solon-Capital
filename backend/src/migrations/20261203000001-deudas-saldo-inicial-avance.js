'use strict';

/**
 * Migracion 008: Registro de saldo_inicial en deudas_actuales (3FN)
 * para calcular el avance real por capital amortizado en vuelo al serializar.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.addColumn(
        'deudas_actuales',
        'saldo_inicial',
        {
          type: Sequelize.DECIMAL(14, 2),
          allowNull: true,
        },
        { transaction }
      );

      await queryInterface.sequelize.query(
        `
        ALTER TABLE deudas_actuales
          ADD CONSTRAINT chk_deudas_saldo_inicial
            CHECK (saldo_inicial IS NULL OR saldo_inicial >= 0);
      `,
        { transaction }
      );

      await queryInterface.sequelize.query(
        `
        UPDATE deudas_actuales
        SET saldo_inicial = GREATEST(
          saldo_pendiente,
          COALESCE(plazo_total_meses * cuota_mensual, saldo_pendiente)
        )
        WHERE saldo_pendiente IS NOT NULL
          AND saldo_inicial IS NULL;
      `,
        { transaction }
      );
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.sequelize.query(
        `
        ALTER TABLE deudas_actuales
          DROP CONSTRAINT IF EXISTS chk_deudas_saldo_inicial;
      `,
        { transaction }
      );

      await queryInterface.removeColumn('deudas_actuales', 'saldo_inicial', { transaction });
    });
  },
};
