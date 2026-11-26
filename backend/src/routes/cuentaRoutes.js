'use strict';

const express = require('express');
const authMiddleware = require('../middlewares/authMiddleware');
const { verificarCsrf } = require('../middlewares/csrf');
const { validar } = require('../middlewares/validaciones');
const { eliminarCuentaSchema } = require('../schemas/cuentaSchemas');
const cuentaController = require('../controllers/cuentaController');

const router = express.Router();

router.delete(
  '/',
  authMiddleware,
  verificarCsrf,
  validar({ body: eliminarCuentaSchema }),
  cuentaController.eliminarCuenta
);

module.exports = router;
