'use strict';

const express = require('express');
const authMiddleware = require('../middlewares/authMiddleware');
const authorizeRoles = require('../middlewares/authorizeRoles');
const { verificarCsrf } = require('../middlewares/csrf');
const { rateLimitIa } = require('../middlewares/rateLimitMiddleware');
const { validar } = require('../middlewares/validaciones');
const { idParamSchema } = require('../schemas/perfilSchemas');
const { solicitarAsesoriaSchema, recomendarCasoSchema } = require('../schemas/asesoriaSchemas');
const asesoriaController = require('../controllers/asesoriaController');

const router = express.Router();

router.use(authMiddleware);

router.post(
  '/solicitar',
  authorizeRoles('deudor'),
  verificarCsrf,
  validar({ body: solicitarAsesoriaSchema }),
  asesoriaController.solicitar
);
router.get(
  '/casos',
  authorizeRoles('deudor', 'asesor_financiero'),
  asesoriaController.listarCasos
);
router.post(
  '/casos/:id/revocar',
  authorizeRoles('deudor'),
  verificarCsrf,
  validar({ params: idParamSchema }),
  asesoriaController.revocar
);
router.patch(
  '/casos/:id/recomendar',
  authorizeRoles('asesor_financiero'),
  verificarCsrf,
  validar({ params: idParamSchema, body: recomendarCasoSchema }),
  asesoriaController.recomendar
);
router.post(
  '/casos/:id/borrador-ia',
  authorizeRoles('asesor_financiero'),
  verificarCsrf,
  rateLimitIa,
  validar({ params: idParamSchema }),
  asesoriaController.generarBorradorIa
);

module.exports = router;
