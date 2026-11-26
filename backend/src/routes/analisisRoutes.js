'use strict';

const express = require('express');
const authMiddleware = require('../middlewares/authMiddleware');
const authorizeRoles = require('../middlewares/authorizeRoles');
const { verificarCsrf } = require('../middlewares/csrf');
const { rateLimitIa } = require('../middlewares/rateLimitMiddleware');
const { validar } = require('../middlewares/validaciones');
const { uploadImagen, validarMagicBytesImagen } = require('../middlewares/uploadMiddleware');
const { idParamSchema } = require('../schemas/perfilSchemas');
const { calcularAnalisisSchema, auditarClausulasSchema, simularAmortizacionSchema } = require('../schemas/analisisSchemas');
const analisisController = require('../controllers/analisisController');

const router = express.Router();

router.use(authMiddleware, authorizeRoles('deudor'));

// Rutas estaticas antes de :id
router.post(
  '/escanear',
  verificarCsrf,
  rateLimitIa,
  uploadImagen,
  validarMagicBytesImagen,
  analisisController.escanear
);
router.post('/calcular', verificarCsrf, validar({ body: calcularAnalisisSchema }), analisisController.calcular);
router.get('/', analisisController.listar);

router.get('/:id', validar({ params: idParamSchema }), analisisController.obtenerPorId);
router.post(
  '/:id/resumen-salud',
  verificarCsrf,
  rateLimitIa,
  validar({ params: idParamSchema }),
  analisisController.resumenSalud
);
router.post(
  '/:id/auditar-clausulas',
  verificarCsrf,
  rateLimitIa,
  validar({ params: idParamSchema, body: auditarClausulasSchema }),
  analisisController.auditarClausulas
);
router.post(
  '/:id/comparar-precios',
  verificarCsrf,
  rateLimitIa,
  validar({ params: idParamSchema }),
  analisisController.compararPrecios
);
router.post(
  '/:id/simular-amortizacion',
  verificarCsrf,
  rateLimitIa,
  validar({ params: idParamSchema, body: simularAmortizacionSchema }),
  analisisController.simularAmortizacion
);

module.exports = router;
