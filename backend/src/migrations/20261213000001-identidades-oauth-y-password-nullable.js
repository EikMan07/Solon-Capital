'use strict';

/**
 * Migracion 11: tabla identidades_oauth (3FN, sin ENUMs) y password_hash nullable en usuarios
 * para soportar acceso federado con Google y GitHub (OAuth 2.0 + PKCE S256).
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('identidades_oauth', {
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
      proveedor: {
        type: Sequelize.STRING(20),
        allowNull: false,
      },
      proveedor_usuario_id: {
        type: Sequelize.STRING(191),
        allowNull: false,
      },
      correo_proveedor: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      creado_en: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      actualizado_en: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });

    await queryInterface.addIndex('identidades_oauth', ['usuario_id'], {
      name: 'idx_identidades_oauth_usuario_id',
    });

    await queryInterface.sequelize.query(`
      ALTER TABLE identidades_oauth
        ADD CONSTRAINT chk_identidades_oauth_proveedor
          CHECK (proveedor IN ('google', 'github')),
        ADD CONSTRAINT uq_identidades_oauth_proveedor_sub
          UNIQUE (proveedor, proveedor_usuario_id),
        ADD CONSTRAINT uq_identidades_oauth_usuario_proveedor
          UNIQUE (usuario_id, proveedor);
    `);

    await queryInterface.changeColumn('usuarios', 'password_hash', {
      type: Sequelize.STRING(100),
      allowNull: true,
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('identidades_oauth');
    await queryInterface.sequelize.query('DELETE FROM usuarios WHERE password_hash IS NULL;');
    await queryInterface.changeColumn('usuarios', 'password_hash', {
      type: Sequelize.STRING(100),
      allowNull: false,
    });
  },
};
