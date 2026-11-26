'use strict';

/**
 * Migración 004: Gobernanza, Bitácora de Agentes IA, Solicitudes de Eliminación y Parámetros (3FN).
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('bitacora_agentes_ia', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },
      usuario_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: {
          model: 'usuarios',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      hash_usuario_anonimo: {
        type: Sequelize.STRING(64),
        allowNull: true,
      },
      codigo_agente: {
        type: Sequelize.STRING(40),
        allowNull: false,
      },
      modelo_groq: {
        type: Sequelize.STRING(80),
        allowNull: false,
      },
      latencia_ms: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      tokens_entrada: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      tokens_salida: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      estado: {
        type: Sequelize.STRING(20),
        allowNull: false,
      },
      resumen_sin_pii: {
        type: Sequelize.TEXT,
        allowNull: false,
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

    await queryInterface.addIndex('bitacora_agentes_ia', ['usuario_id'], {
      name: 'idx_bitacora_agentes_ia_usuario_id',
    });

    await queryInterface.sequelize.query(`
      ALTER TABLE bitacora_agentes_ia
        ADD CONSTRAINT chk_bitacora_agentes_ia_estado
          CHECK (estado IN ('exito', 'error', 'rate_limit', 'degradado'));
    `);

    await queryInterface.createTable('solicitudes_eliminacion', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },
      hash_usuario_anonimo: {
        type: Sequelize.STRING(64),
        allowNull: false,
      },
      estado: {
        type: Sequelize.STRING(30),
        allowNull: false,
        defaultValue: 'completada',
      },
      webhook_n8n_enviado: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      ejecutada_en: {
        type: Sequelize.DATE,
        allowNull: false,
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
      ALTER TABLE solicitudes_eliminacion
        ADD CONSTRAINT chk_solicitudes_eliminacion_estado
          CHECK (estado IN ('completada', 'completada_sin_correo'));
    `);

    await queryInterface.createTable('parametros_sistema', {
      clave: {
        type: Sequelize.STRING(60),
        primaryKey: true,
        allowNull: false,
      },
      valor: {
        type: Sequelize.STRING(120),
        allowNull: false,
      },
      descripcion: {
        type: Sequelize.STRING(240),
        allowNull: false,
      },
      actualizado_por: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: {
          model: 'usuarios',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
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

    await queryInterface.addIndex('parametros_sistema', ['actualizado_por'], {
      name: 'idx_parametros_sistema_actualizado_por',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('parametros_sistema');
    await queryInterface.dropTable('solicitudes_eliminacion');
    await queryInterface.dropTable('bitacora_agentes_ia');
  },
};
