'use strict';

const express = require('express');
const webhookAuthMiddleware = require('../middlewares/webhookAuthMiddleware');
const { validar } = require('../middlewares/validaciones');
const { sincronizarBccrWebhookSchema } = require('../schemas/webhookSchemas');
const webhooksController = require('../controllers/webhooksController');

const router = express.Router();

router.post(
  '/sincronizar-bccr',
  webhookAuthMiddleware,
  validar({ body: sincronizarBccrWebhookSchema }),
  webhooksController.sincronizarBccr
);

module.exports = router;
