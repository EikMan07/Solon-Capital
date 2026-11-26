'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class CatalogoPrecioReferencial extends Model {
    static associate(models) {
      CatalogoPrecioReferencial.belongsTo(models.ComercioConocido, { foreignKey: 'comercio_id', as: 'comercio' });
      CatalogoPrecioReferencial.hasMany(models.ComparacionPrecio, { foreignKey: 'catalogo_id', as: 'comparaciones' });
    }
  }

  CatalogoPrecioReferencial.init(
    {
      comercio_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      nombre_producto: {
        type: DataTypes.STRING(180),
        allowNull: false,
      },
      categoria: {
        type: DataTypes.STRING(80),
        allowNull: false,
      },
      precio_contado: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        validate: { min: 0.01 },
      },
      moneda: {
        type: DataTypes.STRING(3),
        allowNull: false,
        validate: { isIn: [['CRC', 'USD']] },
      },
      url_fuente: {
        type: DataTypes.TEXT,
        allowNull: false,
        validate: { is: /^https:\/\// },
      },
      verificado_en: {
        type: DataTypes.DATE,
        allowNull: false,
      },
    },
    {
      sequelize,
      modelName: 'CatalogoPrecioReferencial',
      tableName: 'catalogo_precios_referenciales',
      underscored: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    }
  );

  return CatalogoPrecioReferencial;
};
