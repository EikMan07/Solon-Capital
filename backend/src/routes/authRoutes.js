'use strict';

const express = require('express');
const authMiddleware = require('../middlewares/authMiddleware');
const { verificarCsrf } = require('../middlewares/csrf');
const { rateLimitAuth } = require('../middlewares/rateLimitMiddleware');
const { validar } = require('../middlewares/validaciones');
const { registroSchema, loginSchema } = require('../schemas/authSchemas');
const authController = require('../controllers/authController');

const router = express.Router();

router.post('/registro', rateLimitAuth, validar({ body: registroSchema }), authController.registro);
router.post('/login', rateLimitAuth, validar({ body: loginSchema }), authController.login);
router.get('/yo', authMiddleware, authController.yo);
router.get('/me', authMiddleware, authController.yo);
router.post('/logout', authMiddleware, verificarCsrf, authController.logout);

module.exports = router;
