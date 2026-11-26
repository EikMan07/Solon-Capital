'use strict';

const express = require('express');
const authMiddleware = require('../middlewares/authMiddleware');
const authorizeRoles = require('../middlewares/authorizeRoles');
const { verificarCsrf } = require('../middlewares/csrf');
const { validar } = require('../middlewares/validaciones');
const { crearDeudaSchema, actualizarDeudaSchema, idParamSchema } = require('../schemas/perfilSchemas');
const perfilController = require('../controllers/perfilController');

const router = express.Router();

router.use(authMiddleware, authorizeRoles('deudor'));

router.get('/', perfilController.listarDeudas);
router.post('/', verificarCsrf, validar({ body: crearDeudaSchema }), perfilController.crearDeuda);
router.put(
  '/:id',
  verificarCsrf,
  validar({ params: idParamSchema, body: actualizarDeudaSchema }),
  perfilController.actualizarDeuda
);
router.delete('/:id', verificarCsrf, validar({ params: idParamSchema }), perfilController.eliminarDeuda);

module.exports = router;
