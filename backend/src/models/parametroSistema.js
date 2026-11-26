'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class ParametroSistema extends Model {
    static associate(models) {
      ParametroSistema.belongsTo(models.Usuario, { foreignKey: 'actualizado_por', as: 'actualizadoPor' });
    }
  }

  ParametroSistema.init(
    {
      clave: {
        type: DataTypes.STRING(60),
        primaryKey: true,
        allowNull: false,
      },
      valor: {
        type: DataTypes.STRING(120),
        allowNull: false,
      },
      descripcion: {
        type: DataTypes.STRING(240),
        allowNull: false,
      },
      actualizado_por: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
    },
    {
      sequelize,
      modelName: 'ParametroSistema',
      tableName: 'parametros_sistema',
      underscored: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    }
  );

  return ParametroSistema;
};
