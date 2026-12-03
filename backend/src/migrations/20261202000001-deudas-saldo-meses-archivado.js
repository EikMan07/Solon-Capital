'use strict';

/**
 * Migracion 006: Evolucion 3FN de deudas_actuales con saldo, plazo, meses restantes,
 * conteo de pagos registrados y archivado automatico al liquidarse.
 * Sin tipos ENUM: validacion estricta mediante restricciones CHECK nombradas.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.addColumn(
        'deudas_actuales',
        'plazo_total_meses',
        {
          type: Sequelize.INTEGER,
          allowNull: true,
        },
        { transaction }
      );

      await queryInterface.addColumn(
        'deudas_actuales',
        'meses_restantes',
        {
          type: Sequelize.INTEGER,
          allowNull: true,
        },
        { transaction }
      );

      await queryInterface.addColumn(
        'deudas_actuales',
        'saldo_pendiente',
        {
          type: Sequelize.DECIMAL(14, 2),
          allowNull: true,
        },
        { transaction }
      );

      await queryInterface.addColumn(
        'deudas_actuales',
        'pagos_registrados',
        {
          type: Sequelize.INTEGER,
          allowNull: false,
          defaultValue: 0,
        },
        { transaction }
      );

      await queryInterface.addColumn(
        'deudas_actuales',
        'archivada',
        {
          type: Sequelize.BOOLEAN,
          allowNull: false,
          defaultValue: false,
        },
        { transaction }
      );

      await queryInterface.addColumn(
        'deudas_actuales',
        'archivada_en',
        {
          type: Sequelize.DATE,
          allowNull: true,
        },
        { transaction }
      );

      await queryInterface.sequelize.query(
        `
        ALTER TABLE deudas_actuales
          ADD CONSTRAINT chk_deudas_plazo_total_meses
            CHECK (plazo_total_meses IS NULL OR (plazo_total_meses >= 1 AND plazo_total_meses <= 600)),
          ADD CONSTRAINT chk_deudas_meses_restantes
            CHECK (meses_restantes IS NULL OR (meses_restantes >= 0 AND meses_restantes <= 600)),
          ADD CONSTRAINT chk_deudas_meses_coherencia
            CHECK (plazo_total_meses IS NULL OR meses_restantes IS NULL OR meses_restantes <= plazo_total_meses),
          ADD CONSTRAINT chk_deudas_saldo_pendiente
            CHECK (saldo_pendiente IS NULL OR saldo_pendiente >= 0),
          ADD CONSTRAINT chk_deudas_pagos_registrados
            CHECK (pagos_registrados >= 0),
          ADD CONSTRAINT chk_deudas_archivada_inactiva
            CHECK (NOT (archivada = true AND activa = true));
      `,
        { transaction }
      );

      await queryInterface.addIndex('deudas_actuales', ['usuario_id', 'archivada', 'activa'], {
        name: 'idx_deudas_actuales_usuario_estado',
        transaction,
      });
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.removeIndex('deudas_actuales', 'idx_deudas_actuales_usuario_estado', {
        transaction,
      });

      await queryInterface.sequelize.query(
        `
        ALTER TABLE deudas_actuales
          DROP CONSTRAINT IF EXISTS chk_deudas_archivada_inactiva,
          DROP CONSTRAINT IF EXISTS chk_deudas_pagos_registrados,
          DROP CONSTRAINT IF EXISTS chk_deudas_saldo_pendiente,
          DROP CONSTRAINT IF EXISTS chk_deudas_meses_coherencia,
          DROP CONSTRAINT IF EXISTS chk_deudas_meses_restantes,
          DROP CONSTRAINT IF EXISTS chk_deudas_plazo_total_meses;
      `,
        { transaction }
      );

      await queryInterface.removeColumn('deudas_actuales', 'archivada_en', { transaction });
      await queryInterface.removeColumn('deudas_actuales', 'archivada', { transaction });
      await queryInterface.removeColumn('deudas_actuales', 'pagos_registrados', { transaction });
      await queryInterface.removeColumn('deudas_actuales', 'saldo_pendiente', { transaction });
      await queryInterface.removeColumn('deudas_actuales', 'meses_restantes', { transaction });
      await queryInterface.removeColumn('deudas_actuales', 'plazo_total_meses', { transaction });
    });
  },
};
