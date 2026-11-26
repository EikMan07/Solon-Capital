'use strict';

const express = require('express');
const authMiddleware = require('../middlewares/authMiddleware');
const authorizeRoles = require('../middlewares/authorizeRoles');
const { verificarCsrf } = require('../middlewares/csrf');
const { rateLimitIa } = require('../middlewares/rateLimitMiddleware');
const { validar } = require('../middlewares/validaciones');
const { consultarRagSchema } = require('../schemas/ragSchemas');
const ragController = require('../controllers/ragController');

const router = express.Router();

router.post(
  '/consultar',
  authMiddleware,
  authorizeRoles('deudor'),
  verificarCsrf,
  rateLimitIa,
  validar({ body: consultarRagSchema }),
  ragController.consultar
);

module.exports = router;
