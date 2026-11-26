'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class SolicitudEliminacion extends Model {
    static associate() {
      // Sin usuario_id ni email para cumplir supresión efectiva bajo Ley N.º 8968.
    }
  }

  SolicitudEliminacion.init(
    {
      hash_usuario_anonimo: {
        type: DataTypes.STRING(64),
        allowNull: false,
      },
      estado: {
        type: DataTypes.STRING(30),
        allowNull: false,
        defaultValue: 'completada',
        validate: { isIn: [['completada', 'completada_sin_correo']] },
      },
      webhook_n8n_enviado: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      ejecutada_en: {
        type: DataTypes.DATE,
        allowNull: false,
      },
    },
    {
      sequelize,
      modelName: 'SolicitudEliminacion',
      tableName: 'solicitudes_eliminacion',
      underscored: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    }
  );

  return SolicitudEliminacion;
};
