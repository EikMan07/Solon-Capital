'use strict';

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const cookieParser = require('cookie-parser');

const { getEnv, obtenerOrigenesPermitidos } = require('./config/env');
const { sequelize } = require('./models');
const loggerMiddleware = require('./middlewares/loggerMiddleware');
const { rateLimitGlobal } = require('./middlewares/rateLimitMiddleware');
const { verificarOrigen } = require('./middlewares/csrf');
const errorHandler = require('./middlewares/errorHandler');
const { NotFoundError } = require('./utils/errors');

const authRoutes = require('./routes/authRoutes');
const perfilRoutes = require('./routes/perfilRoutes');
const usuarioRoutes = require('./routes/usuarioRoutes');
const deudasRoutes = require('./routes/deudasRoutes');
const analisisRoutes = require('./routes/analisisRoutes');
const cuentaRoutes = require('./routes/cuentaRoutes');
const ragRoutes = require('./routes/ragRoutes');
const asistenteRoutes = require('./routes/asistenteRoutes');
const asesoriaRoutes = require('./routes/asesoriaRoutes');
const adminRoutes = require('./routes/adminRoutes');
const auditoriaRoutes = require('./routes/auditoriaRoutes');
const webhooksRoutes = require('./routes/webhooksRoutes');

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
const origenesPermitidos = new Set(obtenerOrigenesPermitidos(env));
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || origenesPermitidos.has(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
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

// 3. Parseo JSON acotado y webhooks maquina-a-maquina (ANTES de verificarOrigen)
app.use(express.json({ limit: '100kb' }));
app.use('/api/webhooks/n8n', webhooksRoutes);

// 4. Verificacion de origen para rutas web mutables
app.use(verificarOrigen);

// 5. Rutas de negocio
app.use('/api/auth', authRoutes);
app.use('/api/perfil', perfilRoutes);
app.use('/api/usuario', usuarioRoutes);
app.use('/api/deudas', deudasRoutes);
app.use('/api/analisis', analisisRoutes);
app.use('/api/cuenta', cuentaRoutes);
app.use('/api/rag', ragRoutes);
app.use('/api/asistente', asistenteRoutes);
app.use('/api/asesoria', asesoriaRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/auditoria', auditoriaRoutes);

// 6. Manejador 404 y manejador centralizado de errores
app.use((req, res, next) => {
  next(new NotFoundError(`Ruta no encontrada: ${req.method} ${req.originalUrl}`, 'RUTA_NO_ENCONTRADA'));
});
app.use(errorHandler);

module.exports = app;
