'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class BitacoraAgenteIa extends Model {
    static associate(models) {
      BitacoraAgenteIa.belongsTo(models.Usuario, { foreignKey: 'usuario_id', as: 'usuario' });
    }
  }

  BitacoraAgenteIa.init(
    {
      usuario_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
      },
      hash_usuario_anonimo: {
        type: DataTypes.STRING(64),
        allowNull: true,
      },
      codigo_agente: {
        type: DataTypes.STRING(40),
        allowNull: false,
      },
      modelo_groq: {
        type: DataTypes.STRING(80),
        allowNull: false,
      },
      latencia_ms: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      tokens_entrada: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      tokens_salida: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      estado: {
        type: DataTypes.STRING(20),
        allowNull: false,
        validate: { isIn: [['exito', 'error', 'rate_limit', 'degradado']] },
      },
      resumen_sin_pii: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
    },
    {
      sequelize,
      modelName: 'BitacoraAgenteIa',
      tableName: 'bitacora_agentes_ia',
      underscored: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    }
  );

  return BitacoraAgenteIa;
};
