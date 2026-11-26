'use strict';

const { validarEntorno } = require('./config/env');
const { validarConfiguracionCookies } = require('./utils/cookies');

const env = validarEntorno();
validarConfiguracionCookies();

const { sequelize } = require('./models');
const app = require('./app');

async function iniciarServidor() {
  try {
    await sequelize.authenticate();
    app.listen(env.PUERTO, () => {
      console.info(`[Solon Capital] Servidor escuchando en puerto ${env.PUERTO} (${env.NODE_ENV})`);
    });
  } catch (err) {
    console.error('[Solon Capital] Error critico al iniciar servidor:', err?.message || 'desconocido');
    process.exit(1);
  }
}

iniciarServidor();
