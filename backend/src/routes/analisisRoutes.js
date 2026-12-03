'use strict';

const express = require('express');
const authMiddleware = require('../middlewares/authMiddleware');
const authorizeRoles = require('../middlewares/authorizeRoles');
const { verificarCsrf } = require('../middlewares/csrf');
const { rateLimitIa } = require('../middlewares/rateLimitMiddleware');
const { validar } = require('../middlewares/validaciones');
const { uploadImagen, validarMagicBytesImagen } = require('../middlewares/uploadMiddleware');
const {
  analisisIdParamSchema,
  calcularAnalisisSchema,
  actualizarAnalisisSchema,
  auditarClausulasSchema,
  simularAmortizacionSchema,
} = require('../schemas/analisisSchemas');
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

router.get('/:id', validar({ params: analisisIdParamSchema }), analisisController.obtenerPorId);
router.patch(
  '/:id',
  verificarCsrf,
  rateLimitIa,
  validar({ params: analisisIdParamSchema, body: actualizarAnalisisSchema }),
  analisisController.actualizar
);
router.delete(
  '/:id',
  verificarCsrf,
  validar({ params: analisisIdParamSchema }),
  analisisController.eliminar
);
router.post(
  '/:id/resumen-salud',
  verificarCsrf,
  rateLimitIa,
  validar({ params: analisisIdParamSchema }),
  analisisController.resumenSalud
);
router.post(
  '/:id/auditar-clausulas',
  verificarCsrf,
  rateLimitIa,
  validar({ params: analisisIdParamSchema, body: auditarClausulasSchema }),
  analisisController.auditarClausulas
);
router.post(
  '/:id/comparar-precios',
  verificarCsrf,
  rateLimitIa,
  validar({ params: analisisIdParamSchema }),
  analisisController.compararPrecios
);
router.post(
  '/:id/simular-amortizacion',
  verificarCsrf,
  rateLimitIa,
  validar({ params: analisisIdParamSchema, body: simularAmortizacionSchema }),
  analisisController.simularAmortizacion
);

module.exports = router;
