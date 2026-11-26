'use strict';

function formatearErroresZod(zodError) {
  return zodError.issues.map((issue) => ({
    campo: issue.path.length > 0 ? issue.path.join('.') : 'root',
    mensaje: issue.message,
  }));
}

/**
 * Middleware de validacion Zod en el borde HTTP para body, params y query.
 */
function validar({ body, params, query } = {}) {
  return function validacionZodMiddleware(req, res, next) {
    const objetivos = [
      { clave: 'params', schema: params },
      { clave: 'query', schema: query },
      { clave: 'body', schema: body },
    ];

    for (const { clave, schema } of objetivos) {
      if (!schema) continue;
      const resultado = schema.safeParse(req[clave]);
      if (!resultado.success) {
        return res.status(400).json({
          error: {
            codigo: 'VALIDATION_ERROR',
            mensaje: 'Datos de entrada invalidos.',
            detalles: formatearErroresZod(resultado.error),
          },
        });
      }
      req[clave] = resultado.data;
    }

    return next();
  };
}

module.exports = {
  validar,
};
