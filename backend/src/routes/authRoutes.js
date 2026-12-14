'use strict';

const express = require('express');
const authMiddleware = require('../middlewares/authMiddleware');
const { verificarCsrf } = require('../middlewares/csrf');
const { rateLimitAuth } = require('../middlewares/rateLimitMiddleware');
const { validar } = require('../middlewares/validaciones');
const {
  registroSchema,
  loginSchema,
  olvidePasswordSchema,
  restablecerPasswordSchema,
} = require('../schemas/authSchemas');
const authController = require('../controllers/authController');

const router = express.Router();

router.post('/registro', rateLimitAuth, validar({ body: registroSchema }), authController.registro);
router.post('/login', rateLimitAuth, validar({ body: loginSchema }), authController.login);
router.post(
  '/olvide-password',
  rateLimitAuth,
  validar({ body: olvidePasswordSchema }),
  authController.olvidePassword
);
router.post(
  '/restablecer-password',
  rateLimitAuth,
  validar({ body: restablecerPasswordSchema }),
  authController.restablecerPassword
);
router.get('/yo', authMiddleware, authController.yo);
router.get('/me', authMiddleware, authController.yo);
router.post('/logout', authMiddleware, verificarCsrf, authController.logout);

router.get('/oauth/proveedores', authController.oauthProveedores);
router.get('/oauth/:proveedor', rateLimitAuth, authController.oauthIniciar);
router.get('/oauth/:proveedor/callback', rateLimitAuth, authController.oauthCallback);

module.exports = router;
