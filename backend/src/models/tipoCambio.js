'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class TipoCambio extends Model {
    static associate(models) {
      TipoCambio.hasMany(models.AnalisisCredito, { foreignKey: 'tipo_cambio_id', as: 'analisisCreditos' });
    }
  }

  TipoCambio.init(
    {
      fecha: {
        type: DataTypes.DATEONLY,
        allowNull: false,
        unique: true,
      },
      compra_usd: {
        type: DataTypes.DECIMAL(10, 4),
        allowNull: false,
        validate: { min: 0.0001 },
      },
      venta_usd: {
        type: DataTypes.DECIMAL(10, 4),
        allowNull: false,
        validate: { min: 0.0001 },
      },
      fuente: {
        type: DataTypes.STRING(40),
        allowNull: false,
        defaultValue: 'BCCR',
      },
    },
    {
      sequelize,
      modelName: 'TipoCambio',
      tableName: 'tipos_cambio',
      underscored: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    }
  );

  return TipoCambio;
};
