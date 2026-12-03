'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class SimulacionAmortizacion extends Model {
    static associate(models) {
      SimulacionAmortizacion.belongsTo(models.AnalisisCredito, { foreignKey: 'analisis_id', as: 'analisis' });
    }
  }

  SimulacionAmortizacion.init(
    {
      analisis_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      abono_extra_mensual: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        validate: { min: 0.01 },
      },
      meses_reducidos: {
        type: DataTypes.INTEGER,
        allowNull: false,
        validate: { min: 0 },
      },
      intereses_ahorrados: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        validate: { min: 0 },
      },
      penalizacion_anticipada_pct: {
        type: DataTypes.DECIMAL(5, 2),
        allowNull: false,
        defaultValue: 0,
        validate: { min: 0, max: 50 },
      },
      monto_penalizacion_estimada: {
        type: DataTypes.DECIMAL(14, 2),
        allowNull: false,
        defaultValue: 0,
        validate: { min: 0 },
      },
      estrategia_ia: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
    },
    {
      sequelize,
      modelName: 'SimulacionAmortizacion',
      tableName: 'simulaciones_amortizacion',
      underscored: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    }
  );

  return SimulacionAmortizacion;
};
