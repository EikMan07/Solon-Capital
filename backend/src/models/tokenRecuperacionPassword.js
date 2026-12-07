'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class TokenRecuperacionPassword extends Model {
    static associate(models) {
      TokenRecuperacionPassword.belongsTo(models.Usuario, {
        foreignKey: 'usuario_id',
        as: 'usuario',
      });
    }
  }

  TokenRecuperacionPassword.init(
    {
      usuario_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      token_hash: {
        type: DataTypes.STRING(64),
        allowNull: false,
        unique: true,
      },
      expira_en: {
        type: DataTypes.DATE,
        allowNull: false,
      },
      usado_en: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      creado_en: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
    },
    {
      sequelize,
      modelName: 'TokenRecuperacionPassword',
      tableName: 'tokens_recuperacion_password',
      underscored: true,
      timestamps: false,
    }
  );

  return TokenRecuperacionPassword;
};
