'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class ComercioConocido extends Model {
    static associate(models) {
      ComercioConocido.hasMany(models.AnalisisCredito, { foreignKey: 'comercio_id', as: 'analisisCreditos' });
      ComercioConocido.hasMany(models.CatalogoPrecioReferencial, { foreignKey: 'comercio_id', as: 'productosCatalogo' });
    }
  }

  ComercioConocido.init(
    {
      nombre_comercial: {
        type: DataTypes.STRING(120),
        allowNull: false,
      },
      razon_social: {
        type: DataTypes.STRING(180),
        allowNull: false,
      },
      identificacion_tributaria: {
        type: DataTypes.STRING(20),
        allowNull: false,
        unique: true,
      },
      estado_tributario: {
        type: DataTypes.STRING(40),
        allowNull: false,
      },
      actividad_economica: {
        type: DataTypes.STRING(200),
        allowNull: true,
      },
      ultima_consulta_hacienda: {
        type: DataTypes.DATE,
        allowNull: true,
      },
    },
    {
      sequelize,
      modelName: 'ComercioConocido',
      tableName: 'comercios_conocidos',
      underscored: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    }
  );

  return ComercioConocido;
};
