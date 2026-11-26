'use strict';

/**
 * Migración 001: Usuarios y Deudas Actuales (3FN).
 * Excepciones documentadas en AGENTS.md:
 * 1) 4 roles fijos validados por CHECK en usuarios.rol (rúbrica FWD Costa Rica).
 * 2) DELETE físico en usuarios por mandato de supresión de la Ley N.º 8968.
 * 3) DECIMAL(12,2) para soportar montos elevados en colones costarricenses (CRC).
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('usuarios', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },
      rol: {
        type: Sequelize.STRING(24),
        allowNull: false,
        defaultValue: 'deudor',
      },
      nombre: {
        type: Sequelize.STRING(120),
        allowNull: false,
      },
      email: {
        type: Sequelize.STRING(160),
        allowNull: false,
        unique: true,
      },
      password_hash: {
        type: Sequelize.STRING(100),
        allowNull: false,
      },
      token_version: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 1,
      },
      moneda_preferida: {
        type: Sequelize.STRING(3),
        allowNull: false,
        defaultValue: 'CRC',
      },
      ingreso_neto_mensual: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: true,
      },
      gastos_fijos_mensuales: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0,
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('NOW()'),
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('NOW()'),
      },
    });

    await queryInterface.sequelize.query(`
      ALTER TABLE usuarios
        ADD CONSTRAINT chk_usuarios_rol
          CHECK (rol IN ('deudor', 'asesor_financiero', 'administrador', 'auditor_gobernanza')),
        ADD CONSTRAINT chk_usuarios_moneda_preferida
          CHECK (moneda_preferida IN ('CRC', 'USD')),
        ADD CONSTRAINT chk_usuarios_ingreso_neto
          CHECK (ingreso_neto_mensual IS NULL OR ingreso_neto_mensual > 0),
        ADD CONSTRAINT chk_usuarios_gastos_fijos
          CHECK (gastos_fijos_mensuales >= 0),
        ADD CONSTRAINT chk_usuarios_token_version
          CHECK (token_version >= 1);
    `);

    await queryInterface.createTable('deudas_actuales', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },
      usuario_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'usuarios',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      descripcion: {
        type: Sequelize.STRING(160),
        allowNull: false,
      },
      cuota_mensual: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: false,
      },
      moneda: {
        type: Sequelize.STRING(3),
        allowNull: false,
      },
      activa: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('NOW()'),
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('NOW()'),
      },
    });

    await queryInterface.addIndex('deudas_actuales', ['usuario_id'], {
      name: 'idx_deudas_actuales_usuario_id',
    });

    await queryInterface.sequelize.query(`
      ALTER TABLE deudas_actuales
        ADD CONSTRAINT chk_deudas_actuales_cuota_mensual
          CHECK (cuota_mensual > 0),
        ADD CONSTRAINT chk_deudas_actuales_moneda
          CHECK (moneda IN ('CRC', 'USD'));
    `);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('deudas_actuales');
    await queryInterface.dropTable('usuarios');
  },
};
