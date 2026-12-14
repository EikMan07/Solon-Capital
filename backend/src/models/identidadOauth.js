'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class IdentidadOauth extends Model {
    static associate(models) {
      IdentidadOauth.belongsTo(models.Usuario, {
        foreignKey: 'usuario_id',
        as: 'usuario',
      });
    }

    toJSON() {
      const datos = { ...this.get() };
      delete datos.proveedor_usuario_id;
      return datos;
    }
  }

  IdentidadOauth.init(
    {
      usuario_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      proveedor: {
        type: DataTypes.STRING(20),
        allowNull: false,
        validate: {
          isIn: [['google', 'github']],
        },
      },
      proveedor_usuario_id: {
        type: DataTypes.STRING(191),
        allowNull: false,
        validate: { notEmpty: true, len: [1, 191] },
      },
      correo_proveedor: {
        type: DataTypes.STRING(255),
        allowNull: true,
      },
    },
    {
      sequelize,
      modelName: 'IdentidadOauth',
      tableName: 'identidades_oauth',
      underscored: true,
      timestamps: true,
      createdAt: 'creado_en',
      updatedAt: 'actualizado_en',
    }
  );

  return IdentidadOauth;
};
