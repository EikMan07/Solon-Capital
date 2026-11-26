'use strict';

/**
 * Migración 002: Créditos, Tipos de Cambio, Comercios y Comparaciones (3FN).
 * Excepciones documentadas en AGENTS.md:
 * - DECIMAL(12,2) para montos en colones costarricenses (CRC).
 * - Instantánea inmutable en analisis_creditos al tipo de cambio/salario en created_at.
 * - Instantánea histórica de comercio_nombre, precio_contado y url_fuente en comparaciones_precio.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('tipos_cambio', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },
      fecha: {
        type: Sequelize.DATEONLY,
        allowNull: false,
        unique: true,
      },
      compra_usd: {
        type: Sequelize.DECIMAL(10, 4),
        allowNull: false,
      },
      venta_usd: {
        type: Sequelize.DECIMAL(10, 4),
        allowNull: false,
      },
      fuente: {
        type: Sequelize.STRING(40),
        allowNull: false,
        defaultValue: 'BCCR',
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
      ALTER TABLE tipos_cambio
        ADD CONSTRAINT chk_tipos_cambio_compra_usd CHECK (compra_usd > 0),
        ADD CONSTRAINT chk_tipos_cambio_venta_usd CHECK (venta_usd > 0);
    `);

    await queryInterface.createTable('comercios_conocidos', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },
      nombre_comercial: {
        type: Sequelize.STRING(120),
        allowNull: false,
      },
      razon_social: {
        type: Sequelize.STRING(180),
        allowNull: false,
      },
      identificacion_tributaria: {
        type: Sequelize.STRING(20),
        allowNull: false,
        unique: true,
      },
      estado_tributario: {
        type: Sequelize.STRING(40),
        allowNull: false,
      },
      actividad_economica: {
        type: Sequelize.STRING(200),
        allowNull: true,
      },
      ultima_consulta_hacienda: {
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

    await queryInterface.createTable('analisis_creditos', {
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
      comercio_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: {
          model: 'comercios_conocidos',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      tipo_cambio_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'tipos_cambio',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      comercio_nombre_detectado: {
        type: Sequelize.STRING(120),
        allowNull: true,
      },
      nombre_producto: {
        type: Sequelize.STRING(180),
        allowNull: false,
      },
      moneda: {
        type: Sequelize.STRING(3),
        allowNull: false,
      },
      precio_contado: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: false,
      },
      prima: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0,
      },
      cuota: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: false,
      },
      periodicidad: {
        type: Sequelize.STRING(12),
        allowNull: false,
      },
      plazo_meses: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      numero_cuotas: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      tasa_anual_nominal: {
        type: Sequelize.DECIMAL(7, 4),
        allowNull: false,
      },
      tasa_efectiva_anual: {
        type: Sequelize.DECIMAL(7, 4),
        allowNull: false,
      },
      es_tasa_implicita: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      tiene_tasa_escalonada: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      tasa_escalonada_anual: {
        type: Sequelize.DECIMAL(7, 4),
        allowNull: true,
      },
      mes_inicio_escalonada: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      costo_total_real: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: false,
      },
      intereses_totales: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: false,
      },
      dti_porcentaje: {
        type: Sequelize.DECIMAL(6, 2),
        allowNull: false,
      },
      tramo_dti: {
        type: Sequelize.STRING(30),
        allowNull: false,
      },
      excedente_libre_residual: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: false,
      },
      deficit_flujo: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      estado_validacion_tributaria: {
        type: Sequelize.STRING(24),
        allowNull: false,
      },
      tipo_cambio_degradado: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      resumen_salud_ia: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      auditoria_clausulas_ia: {
        type: Sequelize.JSONB,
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

    await queryInterface.addIndex('analisis_creditos', ['usuario_id'], {
      name: 'idx_analisis_creditos_usuario_id',
    });
    await queryInterface.addIndex('analisis_creditos', ['comercio_id'], {
      name: 'idx_analisis_creditos_comercio_id',
    });
    await queryInterface.addIndex('analisis_creditos', ['tipo_cambio_id'], {
      name: 'idx_analisis_creditos_tipo_cambio_id',
    });

    await queryInterface.sequelize.query(`
      ALTER TABLE analisis_creditos
        ADD CONSTRAINT chk_analisis_creditos_moneda CHECK (moneda IN ('CRC', 'USD')),
        ADD CONSTRAINT chk_analisis_creditos_precio_contado CHECK (precio_contado > 0),
        ADD CONSTRAINT chk_analisis_creditos_prima CHECK (prima >= 0),
        ADD CONSTRAINT chk_analisis_creditos_cuota CHECK (cuota > 0),
        ADD CONSTRAINT chk_analisis_creditos_periodicidad CHECK (periodicidad IN ('semanal', 'quincenal', 'mensual')),
        ADD CONSTRAINT chk_analisis_creditos_plazo_meses CHECK (plazo_meses > 0),
        ADD CONSTRAINT chk_analisis_creditos_numero_cuotas CHECK (numero_cuotas > 0),
        ADD CONSTRAINT chk_analisis_creditos_tasa_nominal CHECK (tasa_anual_nominal >= 0),
        ADD CONSTRAINT chk_analisis_creditos_tasa_efectiva CHECK (tasa_efectiva_anual >= 0),
        ADD CONSTRAINT chk_analisis_creditos_mes_escalonada CHECK (mes_inicio_escalonada IS NULL OR mes_inicio_escalonada > 1),
        ADD CONSTRAINT chk_analisis_creditos_tramo_dti CHECK (tramo_dti IN ('saludable', 'precaucion', 'riesgo_alto', 'sobreendeudamiento_critico')),
        ADD CONSTRAINT chk_analisis_creditos_estado_trib CHECK (estado_validacion_tributaria IN ('verificado', 'inactivo', 'dato_por_validar'));
    `);

    await queryInterface.createTable('simulaciones_amortizacion', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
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
      abono_extra_mensual: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: false,
      },
      meses_reducidos: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      intereses_ahorrados: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: false,
      },
      estrategia_ia: {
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

    await queryInterface.addIndex('simulaciones_amortizacion', ['analisis_id'], {
      name: 'idx_simulaciones_amortizacion_analisis_id',
    });

    await queryInterface.sequelize.query(`
      ALTER TABLE simulaciones_amortizacion
        ADD CONSTRAINT chk_simulaciones_abono_extra CHECK (abono_extra_mensual > 0),
        ADD CONSTRAINT chk_simulaciones_meses_reducidos CHECK (meses_reducidos >= 0),
        ADD CONSTRAINT chk_simulaciones_intereses_ahorrados CHECK (intereses_ahorrados >= 0);
    `);

    await queryInterface.createTable('catalogo_precios_referenciales', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },
      comercio_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'comercios_conocidos',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      nombre_producto: {
        type: Sequelize.STRING(180),
        allowNull: false,
      },
      categoria: {
        type: Sequelize.STRING(80),
        allowNull: false,
      },
      precio_contado: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: false,
      },
      moneda: {
        type: Sequelize.STRING(3),
        allowNull: false,
      },
      url_fuente: {
        type: Sequelize.TEXT,
        allowNull: false,
      },
      verificado_en: {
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

    await queryInterface.addIndex('catalogo_precios_referenciales', ['comercio_id'], {
      name: 'idx_catalogo_precios_comercio_id',
    });

    await queryInterface.sequelize.query(`
      ALTER TABLE catalogo_precios_referenciales
        ADD CONSTRAINT chk_catalogo_precios_precio CHECK (precio_contado > 0),
        ADD CONSTRAINT chk_catalogo_precios_moneda CHECK (moneda IN ('CRC', 'USD')),
        ADD CONSTRAINT chk_catalogo_precios_url_https CHECK (url_fuente ~ '^https://');
    `);

    await queryInterface.createTable('comparaciones_precio', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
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
      catalogo_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: {
          model: 'catalogo_precios_referenciales',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      // Excepción consciente a 3FN (AGENTS.md): instantánea histórica del comercio observado al comparar.
      comercio_nombre: {
        type: Sequelize.STRING(120),
        allowNull: false,
      },
      precio_contado: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: false,
      },
      moneda: {
        type: Sequelize.STRING(3),
        allowNull: false,
      },
      url_fuente: {
        type: Sequelize.TEXT,
        allowNull: false,
      },
      origen: {
        type: Sequelize.STRING(20),
        allowNull: false,
      },
      dato_por_validar: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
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

    await queryInterface.addIndex('comparaciones_precio', ['analisis_id'], {
      name: 'idx_comparaciones_precio_analisis_id',
    });
    await queryInterface.addIndex('comparaciones_precio', ['catalogo_id'], {
      name: 'idx_comparaciones_precio_catalogo_id',
    });

    await queryInterface.sequelize.query(`
      ALTER TABLE comparaciones_precio
        ADD CONSTRAINT chk_comparaciones_precio_monto CHECK (precio_contado > 0),
        ADD CONSTRAINT chk_comparaciones_precio_moneda CHECK (moneda IN ('CRC', 'USD')),
        ADD CONSTRAINT chk_comparaciones_precio_url_https CHECK (url_fuente ~ '^https://'),
        ADD CONSTRAINT chk_comparaciones_precio_origen CHECK (origen IN ('busqueda_web', 'catalogo_sql'));
    `);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('comparaciones_precio');
    await queryInterface.dropTable('catalogo_precios_referenciales');
    await queryInterface.dropTable('simulaciones_amortizacion');
    await queryInterface.dropTable('analisis_creditos');
    await queryInterface.dropTable('comercios_conocidos');
    await queryInterface.dropTable('tipos_cambio');
  },
};
