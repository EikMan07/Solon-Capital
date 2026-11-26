'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class ConsentimientoLegal extends Model {
    static associate(models) {
      ConsentimientoLegal.belongsTo(models.Usuario, { foreignKey: 'usuario_id', as: 'usuario' });
      ConsentimientoLegal.hasMany(models.CasoAsesoria, { foreignKey: 'consentimiento_id', as: 'casosAsesoria' });
    }
  }

  ConsentimientoLegal.init(
    {
      usuario_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      hash_usuario_anonimo: {
        type: DataTypes.STRING(64),
        allowNull: true,
      },
      tipo: {
        type: DataTypes.STRING(30),
        allowNull: false,
        validate: { isIn: [['terminos_privacidad', 'acompanamiento_asesor']] },
      },
      version_documento: {
        type: DataTypes.STRING(20),
        allowNull: false,
      },
      otorgado: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      otorgado_en: {
        type: DataTypes.DATE,
        allowNull: false,
      },
      revocado_en: {
        type: DataTypes.DATE,
        allowNull: true,
      },
    },
    {
      sequelize,
      modelName: 'ConsentimientoLegal',
      tableName: 'consentimientos_legales',
      underscored: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    }
  );

  return ConsentimientoLegal;
};
