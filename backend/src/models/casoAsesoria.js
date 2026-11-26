'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class CasoAsesoria extends Model {
    static associate(models) {
      CasoAsesoria.belongsTo(models.Usuario, { foreignKey: 'usuario_id', as: 'deudor' });
      CasoAsesoria.belongsTo(models.Usuario, { foreignKey: 'asesor_id', as: 'asesor' });
      CasoAsesoria.belongsTo(models.AnalisisCredito, { foreignKey: 'analisis_id', as: 'analisis' });
      CasoAsesoria.belongsTo(models.ConsentimientoLegal, { foreignKey: 'consentimiento_id', as: 'consentimiento' });
    }
  }

  CasoAsesoria.init(
    {
      usuario_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      analisis_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      asesor_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      consentimiento_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      estado: {
        type: DataTypes.STRING(24),
        allowNull: false,
        defaultValue: 'abierto',
        validate: { isIn: [['abierto', 'en_revision', 'cerrado_asesor', 'revocado_usuario']] },
      },
      recomendacion_asesor: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
    },
    {
      sequelize,
      modelName: 'CasoAsesoria',
      tableName: 'casos_asesoria',
      underscored: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    }
  );

  return CasoAsesoria;
};
