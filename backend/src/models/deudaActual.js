'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class DeudaActual extends Model {
    static associate(models) {
      DeudaActual.belongsTo(models.Usuario, { foreignKey: 'usuario_id', as: 'usuario' });
    }
  }

  DeudaActual.init(
    {
      usuario_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      descripcion: {
        type: DataTypes.STRING(160),
        allowNull: false,
        validate: { notEmpty: true, len: [2, 160] },
      },
      cuota_mensual: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        validate: { min: 0.01 },
      },
      moneda: {
        type: DataTypes.STRING(3),
        allowNull: false,
        validate: { isIn: [['CRC', 'USD']] },
      },
      activa: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
    },
    {
      sequelize,
      modelName: 'DeudaActual',
      tableName: 'deudas_actuales',
      underscored: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    }
  );

  return DeudaActual;
};
