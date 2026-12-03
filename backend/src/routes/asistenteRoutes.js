'use strict';

const express = require('express');
const authMiddleware = require('../middlewares/authMiddleware');
const authorizeRoles = require('../middlewares/authorizeRoles');
const { verificarCsrf } = require('../middlewares/csrf');
const { rateLimitIa } = require('../middlewares/rateLimitMiddleware');
const { validar } = require('../middlewares/validaciones');
const { conversarAsistenteSchema } = require('../schemas/asistenteSchemas');
const asistenteController = require('../controllers/asistenteController');

const router = express.Router();

router.get(
  '/contexto',
  authMiddleware,
  authorizeRoles('deudor'),
  asistenteController.obtenerContexto
);

router.post(
  '/conversar',
  authMiddleware,
  authorizeRoles('deudor'),
  verificarCsrf,
  rateLimitIa,
  validar({ body: conversarAsistenteSchema }),
  asistenteController.conversar
);

module.exports = router;
