'use strict';

/**
 * Migracion 005: Preferencias de usuario, accesibilidad y foto de perfil (3FN).
 * Relacion 1:1 con usuarios (ON DELETE CASCADE por derecho de supresion Ley N. 8968).
 * Sin tipos ENUM en PostgreSQL: validacion estricta mediante restricciones CHECK.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('preferencias_usuario', {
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
      tema: {
        type: Sequelize.STRING(16),
        allowNull: false,
        defaultValue: 'dark',
      },
      tamano_fuente: {
        type: Sequelize.STRING(16),
        allowNull: false,
        defaultValue: 'normal',
      },
      daltonismo: {
        type: Sequelize.STRING(24),
        allowNull: false,
        defaultValue: 'ninguno',
      },
      idioma: {
        type: Sequelize.STRING(8),
        allowNull: false,
        defaultValue: 'es',
      },
      cursor_interactivo: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      fondo_animado: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      efecto_spotlight: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      animaciones_interfaz: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      densidad_interfaz: {
        type: Sequelize.STRING(16),
        allowNull: false,
        defaultValue: 'comoda',
      },
      avatar_mime: {
        type: Sequelize.STRING(32),
        allowNull: true,
      },
      avatar_base64: {
        type: Sequelize.TEXT,
        allowNull: true,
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

    await queryInterface.addIndex('preferencias_usuario', ['usuario_id'], {
      name: 'uq_preferencias_usuario_usuario_id',
      unique: true,
    });

    await queryInterface.sequelize.query(`
      ALTER TABLE preferencias_usuario
        ADD CONSTRAINT chk_preferencias_tema
          CHECK (tema IN ('dark', 'light')),
        ADD CONSTRAINT chk_preferencias_tamano_fuente
          CHECK (tamano_fuente IN ('pequeno', 'normal', 'grande')),
        ADD CONSTRAINT chk_preferencias_daltonismo
          CHECK (daltonismo IN ('ninguno', 'protanopia', 'protanomalia', 'deuteranopia', 'deuteranomalia', 'tritanopia', 'tritanomalia', 'acromatopsia')),
        ADD CONSTRAINT chk_preferencias_idioma
          CHECK (idioma IN ('es', 'en', 'ja', 'pt', 'de')),
        ADD CONSTRAINT chk_preferencias_densidad
          CHECK (densidad_interfaz IN ('comoda', 'compacta')),
        ADD CONSTRAINT chk_preferencias_avatar_mime
          CHECK (avatar_mime IS NULL OR avatar_mime IN ('image/jpeg', 'image/png', 'image/webp')),
        ADD CONSTRAINT chk_preferencias_avatar_coherencia
          CHECK ((avatar_mime IS NULL AND avatar_base64 IS NULL) OR (avatar_mime IS NOT NULL AND avatar_base64 IS NOT NULL));
    `);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('preferencias_usuario');
  },
};
