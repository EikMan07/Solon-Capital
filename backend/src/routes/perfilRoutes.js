'use strict';

const express = require('express');
const authMiddleware = require('../middlewares/authMiddleware');
const authorizeRoles = require('../middlewares/authorizeRoles');
const { verificarCsrf } = require('../middlewares/csrf');
const { validar } = require('../middlewares/validaciones');
const { actualizarPerfilSchema } = require('../schemas/perfilSchemas');
const perfilController = require('../controllers/perfilController');

const router = express.Router();

router.use(authMiddleware, authorizeRoles('deudor'));

router.get('/', perfilController.obtenerPerfil);
router.put('/', verificarCsrf, validar({ body: actualizarPerfilSchema }), perfilController.actualizarPerfil);

module.exports = router;
