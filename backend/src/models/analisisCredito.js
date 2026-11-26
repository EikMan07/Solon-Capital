'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class AnalisisCredito extends Model {
    static associate(models) {
      AnalisisCredito.belongsTo(models.Usuario, { foreignKey: 'usuario_id', as: 'usuario' });
      AnalisisCredito.belongsTo(models.ComercioConocido, { foreignKey: 'comercio_id', as: 'comercio' });
      AnalisisCredito.belongsTo(models.TipoCambio, { foreignKey: 'tipo_cambio_id', as: 'tipoCambio' });
      AnalisisCredito.hasMany(models.SimulacionAmortizacion, { foreignKey: 'analisis_id', as: 'simulaciones' });
      AnalisisCredito.hasMany(models.ComparacionPrecio, { foreignKey: 'analisis_id', as: 'comparaciones' });
      AnalisisCredito.hasMany(models.CasoAsesoria, { foreignKey: 'analisis_id', as: 'casosAsesoria' });
    }
  }

  // Instantánea inmutable de métricas calculadas al tipo de cambio y salario vigentes en created_at.
  AnalisisCredito.init(
    {
      usuario_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      comercio_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      tipo_cambio_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      comercio_nombre_detectado: {
        type: DataTypes.STRING(120),
        allowNull: true,
      },
      nombre_producto: {
        type: DataTypes.STRING(180),
        allowNull: false,
      },
      moneda: {
        type: DataTypes.STRING(3),
        allowNull: false,
        validate: { isIn: [['CRC', 'USD']] },
      },
      precio_contado: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        validate: { min: 0.01 },
      },
      prima: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0,
        validate: { min: 0 },
      },
      cuota: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        validate: { min: 0.01 },
      },
      periodicidad: {
        type: DataTypes.STRING(12),
        allowNull: false,
        validate: { isIn: [['semanal', 'quincenal', 'mensual']] },
      },
      plazo_meses: {
        type: DataTypes.INTEGER,
        allowNull: false,
        validate: { min: 1 },
      },
      numero_cuotas: {
        type: DataTypes.INTEGER,
        allowNull: false,
        validate: { min: 1 },
      },
      tasa_anual_nominal: {
        type: DataTypes.DECIMAL(7, 4),
        allowNull: false,
        validate: { min: 0 },
      },
      tasa_efectiva_anual: {
        type: DataTypes.DECIMAL(7, 4),
        allowNull: false,
        validate: { min: 0 },
      },
      es_tasa_implicita: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      tiene_tasa_escalonada: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      tasa_escalonada_anual: {
        type: DataTypes.DECIMAL(7, 4),
        allowNull: true,
      },
      mes_inicio_escalonada: {
        type: DataTypes.INTEGER,
        allowNull: true,
        validate: { min: 2 },
      },
      costo_total_real: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
      },
      intereses_totales: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
      },
      dti_porcentaje: {
        type: DataTypes.DECIMAL(6, 2),
        allowNull: false,
      },
      tramo_dti: {
        type: DataTypes.STRING(30),
        allowNull: false,
        validate: { isIn: [['saludable', 'precaucion', 'riesgo_alto', 'sobreendeudamiento_critico']] },
      },
      excedente_libre_residual: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
      },
      deficit_flujo: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      estado_validacion_tributaria: {
        type: DataTypes.STRING(24),
        allowNull: false,
        validate: { isIn: [['verificado', 'inactivo', 'dato_por_validar']] },
      },
      tipo_cambio_degradado: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      resumen_salud_ia: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      auditoria_clausulas_ia: {
        type: DataTypes.JSONB,
        allowNull: true,
      },
    },
    {
      sequelize,
      modelName: 'AnalisisCredito',
      tableName: 'analisis_creditos',
      underscored: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    }
  );

  return AnalisisCredito;
};
