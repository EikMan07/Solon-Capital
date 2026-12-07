'use strict';
require('dotenv').config();

function requiresSsl(urlValue, isProduction) {
  if (isProduction) return true;
  if (!urlValue) return false;
  return /supabase\.co|pooler\.supabase\.com|neon\.tech|sslmode=require/i.test(urlValue);
}

const commonDefine = {
  underscored: true,
  timestamps: true,
};

const devSsl = requiresSsl(process.env.DATABASE_URL, false)
  ? { ssl: { require: true, rejectUnauthorized: false } }
  : {};

const testSsl = requiresSsl(process.env.DATABASE_URL_TEST, false)
  ? { ssl: { require: true, rejectUnauthorized: false } }
  : {};

module.exports = {
  development: {
    use_env_variable: 'DATABASE_URL',
    dialect: 'postgres',
    logging: false,
    define: commonDefine,
    dialectOptions: devSsl,
  },
  test: {
    use_env_variable: 'DATABASE_URL_TEST',
    dialect: 'postgres',
    logging: false,
    define: commonDefine,
    dialectOptions: testSsl,
  },
  production: {
    use_env_variable: 'DATABASE_URL',
    dialect: 'postgres',
    logging: false,
    define: commonDefine,
    pool: {
      max: 5,
      min: 0,
      acquire: 30000,
      idle: 10000,
    },
    dialectOptions: {
      ssl: {
        require: true,
        rejectUnauthorized: false,
      },
    },
  },
};
