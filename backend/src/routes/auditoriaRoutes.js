'use strict';

const express = require('express');
const authMiddleware = require('../middlewares/authMiddleware');
const authorizeRoles = require('../middlewares/authorizeRoles');
const { verificarCsrf } = require('../middlewares/csrf');
const { rateLimitIa } = require('../middlewares/rateLimitMiddleware');
const { validar } = require('../middlewares/validaciones');
const { reporteCumplimientoSchema } = require('../schemas/auditoriaSchemas');
const auditoriaController = require('../controllers/auditoriaController');

const router = express.Router();

router.use(authMiddleware, authorizeRoles('auditor_gobernanza'));

router.get('/bitacora-ia', auditoriaController.listarBitacoraIa);
router.get('/consentimientos', auditoriaController.listarConsentimientos);
router.get('/eliminaciones', auditoriaController.listarSolicitudesEliminacion);
router.post(
  '/reporte-cumplimiento',
  verificarCsrf,
  rateLimitIa,
  validar({ body: reporteCumplimientoSchema }),
  auditoriaController.generarReporteCumplimiento
);

module.exports = router;
