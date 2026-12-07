'use strict';

const express = require('express');
const authMiddleware = require('../middlewares/authMiddleware');
const authorizeRoles = require('../middlewares/authorizeRoles');
const { verificarCsrf } = require('../middlewares/csrf');
const { validar } = require('../middlewares/validaciones');
const { uploadAvatar, validarMagicBytesAvatar } = require('../middlewares/uploadMiddleware');
const {
  actualizarPerfilBasicoSchema,
  actualizarPreferenciasSchema,
  registrarConsejoDiarioVistoSchema,
} = require('../schemas/preferenciasSchemas');
const usuarioController = require('../controllers/usuarioController');

const router = express.Router();

router.use(
  authMiddleware,
  authorizeRoles('deudor', 'asesor_financiero', 'administrador', 'auditor_gobernanza')
);

router.get('/preferencias', usuarioController.obtenerPreferencias);
router.patch(
  '/perfil',
  verificarCsrf,
  validar({ body: actualizarPerfilBasicoSchema }),
  usuarioController.actualizarPerfilBasico
);
router.patch(
  '/preferencias',
  verificarCsrf,
  validar({ body: actualizarPreferenciasSchema }),
  usuarioController.actualizarPreferencias
);
router.put(
  '/avatar',
  verificarCsrf,
  uploadAvatar,
  validarMagicBytesAvatar,
  usuarioController.subirAvatar
);
router.delete('/avatar', verificarCsrf, usuarioController.eliminarAvatar);
router.post(
  '/consejo-diario/visto',
  verificarCsrf,
  validar({ body: registrarConsejoDiarioVistoSchema }),
  usuarioController.marcarConsejoDiarioVisto
);

module.exports = router;
