'use strict';

/**
 * Migración 003: Consentimientos Legales, Casos de Asesoría y Corpus RAG (3FN).
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('consentimientos_legales', {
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
      tipo: {
        type: Sequelize.STRING(30),
        allowNull: false,
      },
      version_documento: {
        type: Sequelize.STRING(20),
        allowNull: false,
      },
      otorgado: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      otorgado_en: {
        type: Sequelize.DATE,
        allowNull: false,
      },
      revocado_en: {
        type: Sequelize.DATE,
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

    await queryInterface.addIndex('consentimientos_legales', ['usuario_id'], {
      name: 'idx_consentimientos_legales_usuario_id',
    });

    await queryInterface.sequelize.query(`
      ALTER TABLE consentimientos_legales
        ADD CONSTRAINT chk_consentimientos_legales_tipo
          CHECK (tipo IN ('terminos_privacidad', 'acompanamiento_asesor'));
    `);

    await queryInterface.createTable('casos_asesoria', {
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
      analisis_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'analisis_creditos',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      asesor_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: {
          model: 'usuarios',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      consentimiento_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'consentimientos_legales',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      estado: {
        type: Sequelize.STRING(24),
        allowNull: false,
        defaultValue: 'abierto',
      },
      recomendacion_asesor: {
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

    await queryInterface.addIndex('casos_asesoria', ['usuario_id'], {
      name: 'idx_casos_asesoria_usuario_id',
    });
    await queryInterface.addIndex('casos_asesoria', ['analisis_id'], {
      name: 'idx_casos_asesoria_analisis_id',
    });
    await queryInterface.addIndex('casos_asesoria', ['asesor_id'], {
      name: 'idx_casos_asesoria_asesor_id',
    });
    await queryInterface.addIndex('casos_asesoria', ['consentimiento_id'], {
      name: 'idx_casos_asesoria_consentimiento_id',
    });

    await queryInterface.sequelize.query(`
      ALTER TABLE casos_asesoria
        ADD CONSTRAINT chk_casos_asesoria_estado
          CHECK (estado IN ('abierto', 'en_revision', 'cerrado_asesor', 'revocado_usuario'));

      CREATE UNIQUE INDEX idx_casos_asesoria_analisis_activo
        ON casos_asesoria (analisis_id)
        WHERE estado IN ('abierto', 'en_revision');
    `);

    await queryInterface.createTable('documentos_rag', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },
      codigo: {
        type: Sequelize.STRING(32),
        allowNull: false,
        unique: true,
      },
      titulo: {
        type: Sequelize.STRING(180),
        allowNull: false,
      },
      categoria: {
        type: Sequelize.STRING(80),
        allowNull: false,
      },
      contenido_markdown: {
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

    await queryInterface.sequelize.query(`
      ALTER TABLE documentos_rag
        ADD COLUMN search_vector TSVECTOR
        GENERATED ALWAYS AS (to_tsvector('spanish', titulo || ' ' || contenido_markdown)) STORED;

      CREATE INDEX idx_documentos_rag_search_vector
        ON documentos_rag USING GIN (search_vector);
    `);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('documentos_rag');
    await queryInterface.dropTable('casos_asesoria');
    await queryInterface.dropTable('consentimientos_legales');
  },
};
