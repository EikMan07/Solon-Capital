'use strict';

const express = require('express');
const authMiddleware = require('../middlewares/authMiddleware');
const authorizeRoles = require('../middlewares/authorizeRoles');
const { verificarCsrf } = require('../middlewares/csrf');
const { rateLimitIa } = require('../middlewares/rateLimitMiddleware');
const { validar } = require('../middlewares/validaciones');
const { idParamSchema } = require('../schemas/perfilSchemas');
const { cambiarRolSchema, actualizarParametroSchema } = require('../schemas/adminSchemas');
const adminController = require('../controllers/adminController');

const router = express.Router();

router.use(authMiddleware, authorizeRoles('administrador'));

router.get('/usuarios', adminController.listarUsuarios);
router.patch(
  '/usuarios/:id/rol',
  verificarCsrf,
  validar({ params: idParamSchema, body: cambiarRolSchema }),
  adminController.cambiarRol
);
router.get('/parametros', adminController.listarParametros);
router.put(
  '/parametros',
  verificarCsrf,
  validar({ body: actualizarParametroSchema }),
  adminController.actualizarParametro
);
router.post('/bccr/sincronizar', verificarCsrf, adminController.sincronizarBccr);
router.post('/reporte-ejecutivo', verificarCsrf, rateLimitIa, adminController.generarReporteEjecutivo);

module.exports = router;
