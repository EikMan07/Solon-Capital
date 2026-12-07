'use strict';

/**
 * Migracion 10: tokens_recuperacion_password (3FN, sin ENUMs).
 * Almacena unicamente hashes SHA-256 de tokens de un solo uso con expiracion controlada.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('tokens_recuperacion_password', {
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
      token_hash: {
        type: Sequelize.STRING(64),
        allowNull: false,
      },
      expira_en: {
        type: Sequelize.DATE,
        allowNull: false,
      },
      usado_en: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      creado_en: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });

    await queryInterface.addIndex('tokens_recuperacion_password', ['usuario_id'], {
      name: 'idx_tokens_recuperacion_usuario_id',
    });

    await queryInterface.addIndex('tokens_recuperacion_password', ['token_hash'], {
      name: 'uq_tokens_recuperacion_token_hash',
      unique: true,
    });

    await queryInterface.sequelize.query(`
      ALTER TABLE tokens_recuperacion_password
        ADD CONSTRAINT chk_tokens_recuperacion_expira_posterior
          CHECK (expira_en > creado_en);
    `);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('tokens_recuperacion_password');
  },
};
