'use strict';

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const cookieParser = require('cookie-parser');

const { getEnv } = require('./config/env');
const { sequelize } = require('./models');
const loggerMiddleware = require('./middlewares/loggerMiddleware');
const { rateLimitGlobal } = require('./middlewares/rateLimitMiddleware');
const { verificarOrigen } = require('./middlewares/csrf');
const errorHandler = require('./middlewares/errorHandler');
const { NotFoundError } = require('./utils/errors');

const authRoutes = require('./routes/authRoutes');
const perfilRoutes = require('./routes/perfilRoutes');
const deudasRoutes = require('./routes/deudasRoutes');
const analisisRoutes = require('./routes/analisisRoutes');

const env = getEnv();
const app = express();

// 1. Proxy y cabeceras de seguridad, CORS, compresion y cookies
app.set('trust proxy', env.TRUST_PROXY_HOPS);
app.use(
  helmet({
    contentSecurityPolicy: {
      useDefaults: true,
    },
  })
);
app.use(
  cors({
    origin: env.FRONTEND_URL,
    credentials: true,
  })
);
app.use(compression());
app.use(cookieParser());

// 2. Auditoria HTTP sin PII, rate limit global y healthcheck publico
app.use(loggerMiddleware);
app.use(rateLimitGlobal);

app.get('/api/health', async (req, res) => {
  try {
    await sequelize.query('SELECT 1');
    return res.status(200).json({ status: 'ok', db: 'up' });
  } catch (err) {
    return res.status(503).json({ status: 'error', db: 'down' });
  }
});

// 3. Parseo JSON acotado
app.use(express.json({ limit: '100kb' }));

// Punto de montaje Fase 3: webhooks maquina-a-maquina (/api/webhooks/n8n/* con X-N8N-Secret) ANTES de verificarOrigen.

// 4. Verificacion de origen para rutas web mutables
app.use(verificarOrigen);

// 5. Rutas de negocio Fase 2
app.use('/api/auth', authRoutes);
app.use('/api/perfil', perfilRoutes);
app.use('/api/deudas', deudasRoutes);
app.use('/api/analisis', analisisRoutes);

// 6. Manejador 404 y manejador centralizado de errores
app.use((req, res, next) => {
  next(new NotFoundError(`Ruta no encontrada: ${req.method} ${req.originalUrl}`, 'RUTA_NO_ENCONTRADA'));
});
app.use(errorHandler);

module.exports = app;
