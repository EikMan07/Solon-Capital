'use strict';
const { Model } = require('sequelize');
const bcrypt = require('bcryptjs');

const SALT_ROUNDS = 12;

module.exports = (sequelize, DataTypes) => {
  class Usuario extends Model {
    static associate(models) {
      Usuario.hasMany(models.DeudaActual, { foreignKey: 'usuario_id', as: 'deudas' });
      Usuario.hasMany(models.AnalisisCredito, { foreignKey: 'usuario_id', as: 'analisisCreditos' });
      Usuario.hasMany(models.ConsentimientoLegal, { foreignKey: 'usuario_id', as: 'consentimientos' });
      Usuario.hasMany(models.CasoAsesoria, { foreignKey: 'usuario_id', as: 'casosComoDeudor' });
      Usuario.hasMany(models.CasoAsesoria, { foreignKey: 'asesor_id', as: 'casosAsignados' });
      Usuario.hasMany(models.BitacoraAgenteIa, { foreignKey: 'usuario_id', as: 'ejecucionesIa' });
      Usuario.hasMany(models.ParametroSistema, { foreignKey: 'actualizado_por', as: 'parametrosActualizados' });
      Usuario.hasOne(models.PreferenciaUsuario, { foreignKey: 'usuario_id', as: 'preferencias' });
      Usuario.hasMany(models.TokenRecuperacionPassword, {
        foreignKey: 'usuario_id',
        as: 'tokensRecuperacion',
      });
      Usuario.hasMany(models.IdentidadOauth, {
        foreignKey: 'usuario_id',
        as: 'identidades_oauth',
      });
    }

    async verificarPassword(passwordPlano) {
      if (!this.password_hash) {
        return false;
      }
      return bcrypt.compare(passwordPlano, this.password_hash);
    }

    toJSON() {
      const datos = { ...this.get() };
      delete datos.password_hash;
      return datos;
    }
  }

  Usuario.init(
    {
      rol: {
        type: DataTypes.STRING(24),
        allowNull: false,
        defaultValue: 'deudor',
        validate: {
          isIn: [['deudor', 'asesor_financiero', 'administrador', 'auditor_gobernanza']],
        },
      },
      nombre: {
        type: DataTypes.STRING(120),
        allowNull: false,
        validate: { notEmpty: true, len: [2, 120] },
      },
      email: {
        type: DataTypes.STRING(160),
        allowNull: false,
        unique: true,
        validate: { isEmail: true },
      },
      password_hash: {
        type: DataTypes.STRING(100),
        allowNull: true,
      },
      token_version: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 1,
        validate: { min: 1 },
      },
      moneda_preferida: {
        type: DataTypes.STRING(3),
        allowNull: false,
        defaultValue: 'CRC',
        validate: { isIn: [['CRC', 'USD']] },
      },
      ingreso_neto_mensual: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true,
        validate: { min: 0.01 },
      },
      gastos_fijos_mensuales: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0,
        validate: { min: 0 },
      },
    },
    {
      sequelize,
      modelName: 'Usuario',
      tableName: 'usuarios',
      underscored: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
      defaultScope: {
        attributes: { exclude: ['password_hash'] },
      },
      scopes: {
        conPassword: {
          attributes: {},
        },
      },
      hooks: {
        beforeCreate: async (usuario) => {
          if (typeof usuario.password_hash === 'string' && usuario.password_hash.length > 0) {
            usuario.password_hash = await bcrypt.hash(usuario.password_hash, SALT_ROUNDS);
          }
        },
        beforeUpdate: async (usuario) => {
          if (
            usuario.changed('password_hash') &&
            typeof usuario.password_hash === 'string' &&
            usuario.password_hash.length > 0
          ) {
            usuario.password_hash = await bcrypt.hash(usuario.password_hash, SALT_ROUNDS);
          }
        },
      },
    }
  );

  return Usuario;
};
