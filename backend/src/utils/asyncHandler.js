'use strict';

/**
 * Envuelve controladores async para delegar errores no capturados a next(err).
 */
function asyncHandler(fn) {
  return function asyncWrappedHandler(req, res, next) {
    return Promise.resolve(fn(req, res, next)).catch(next);
  };
}

module.exports = asyncHandler;
module.exports.asyncHandler = asyncHandler;
