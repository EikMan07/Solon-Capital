'use strict';

const { UnauthorizedError, ForbiddenError } = require('../utils/errors');

function authorizeRoles(...rolesPermitidos) {
  return function verificarRolMiddleware(req, res, next) {
    if (!req.usuario) {
      return next(new UnauthorizedError('Autenticacion requerida.', 'TOKEN_AUSENTE'));
    }
    if (!rolesPermitidos.includes(req.usuario.rol)) {
      return next(new ForbiddenError('No tienes permisos para realizar esta accion.', 'ROL_NO_AUTORIZADO'));
    }
    return next();
  };
}

module.exports = authorizeRoles;
module.exports.authorizeRoles = authorizeRoles;
