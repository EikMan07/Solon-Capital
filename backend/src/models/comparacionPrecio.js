'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class ComparacionPrecio extends Model {
    static associate(models) {
      ComparacionPrecio.belongsTo(models.AnalisisCredito, { foreignKey: 'analisis_id', as: 'analisis' });
      ComparacionPrecio.belongsTo(models.CatalogoPrecioReferencial, { foreignKey: 'catalogo_id', as: 'productoCatalogo' });
    }
  }

  ComparacionPrecio.init(
    {
      analisis_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      catalogo_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      // Excepción consciente a 3FN (AGENTS.md): instantánea histórica del comercio observado al momento de comparar,
      // válida tanto para búsquedas web (catalogo_id NULL) como para respaldos del catálogo SQL.
      comercio_nombre: {
        type: DataTypes.STRING(120),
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
      origen: {
        type: DataTypes.STRING(20),
        allowNull: false,
        validate: { isIn: [['busqueda_web', 'catalogo_sql']] },
      },
      dato_por_validar: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      nivel_coincidencia: {
        type: DataTypes.STRING(20),
        allowNull: false,
        defaultValue: 'similar',
        validate: { isIn: [['modelo_exacto', 'similar']] },
      },
      producto_encontrado: {
        type: DataTypes.STRING(220),
        allowNull: true,
      },
      motivo_clasificacion: {
        type: DataTypes.STRING(240),
        allowNull: true,
      },
    },
    {
      sequelize,
      modelName: 'ComparacionPrecio',
      tableName: 'comparaciones_precio',
      underscored: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    }
  );

  return ComparacionPrecio;
};
