'use strict';
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { Sequelize, DataTypes } = require('sequelize');
const allConfigs = require('../config/config');

const env = process.env.NODE_ENV || 'development';
const config = allConfigs[env] || allConfigs.development;
const dbUrl = config.use_env_variable ? process.env[config.use_env_variable] : null;

const sequelizeOptions = {
  dialect: config.dialect || 'postgres',
  logging: config.logging ?? false,
  define: config.define || { underscored: true, timestamps: true },
  dialectOptions: config.dialectOptions || {},
};

const sequelize = dbUrl
  ? new Sequelize(dbUrl, sequelizeOptions)
  : new Sequelize('solon_capital_offline', 'postgres', null, sequelizeOptions);

const db = {};

fs.readdirSync(__dirname)
  .filter(
    (file) =>
      file.indexOf('.') !== 0 &&
      file !== 'index.js' &&
      file.endsWith('.js') &&
      !file.includes('.template')
  )
  .sort()
  .forEach((file) => {
    const model = require(path.join(__dirname, file))(sequelize, DataTypes);
    db[model.name] = model;
  });

Object.keys(db).forEach((modelName) => {
  if (typeof db[modelName].associate === 'function') {
    db[modelName].associate(db);
  }
});

db.sequelize = sequelize;
db.Sequelize = Sequelize;

module.exports = db;
