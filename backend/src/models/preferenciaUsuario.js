'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class PreferenciaUsuario extends Model {
    static associate(models) {
      PreferenciaUsuario.belongsTo(models.Usuario, {
        foreignKey: 'usuario_id',
        as: 'usuario',
      });
    }
  }

  PreferenciaUsuario.init(
    {
      usuario_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        unique: true,
      },
      tema: {
        type: DataTypes.STRING(16),
        allowNull: false,
        defaultValue: 'dark',
        validate: {
          isIn: [['dark', 'light']],
        },
      },
      tamano_fuente: {
        type: DataTypes.STRING(16),
        allowNull: false,
        defaultValue: 'normal',
        validate: {
          isIn: [['pequeno', 'normal', 'grande']],
        },
      },
      daltonismo: {
        type: DataTypes.STRING(24),
        allowNull: false,
        defaultValue: 'ninguno',
        validate: {
          isIn: [[
            'ninguno',
            'protanopia',
            'protanomalia',
            'deuteranopia',
            'deuteranomalia',
            'tritanopia',
            'tritanomalia',
            'acromatopsia',
          ]],
        },
      },
      idioma: {
        type: DataTypes.STRING(8),
        allowNull: false,
        defaultValue: 'es',
        validate: {
          isIn: [['es', 'en', 'ja', 'pt', 'de']],
        },
      },
      cursor_interactivo: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      fondo_animado: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      efecto_spotlight: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      animaciones_interfaz: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      densidad_interfaz: {
        type: DataTypes.STRING(16),
        allowNull: false,
        defaultValue: 'comoda',
        validate: {
          isIn: [['comoda', 'compacta']],
        },
      },
      avatar_mime: {
        type: DataTypes.STRING(32),
        allowNull: true,
        validate: {
          isIn: [['image/jpeg', 'image/png', 'image/webp']],
        },
      },
      avatar_base64: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      mostrar_consejo_diario: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      ultimo_consejo_fecha: {
        type: DataTypes.DATEONLY,
        allowNull: true,
        defaultValue: null,
      },
      ultimo_consejo_indice: {
        type: DataTypes.INTEGER,
        allowNull: true,
        defaultValue: null,
        validate: {
          min: 0,
          max: 100,
        },
      },
    },
    {
      sequelize,
      modelName: 'PreferenciaUsuario',
      tableName: 'preferencias_usuario',
      underscored: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    }
  );

  return PreferenciaUsuario;
};
