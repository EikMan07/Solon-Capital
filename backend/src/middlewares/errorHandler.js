'use strict';

const multer = require('multer');
const { AppError } = require('../utils/errors');
const { enmascararPii } = require('../utils/piiMasker');

function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  if (err instanceof multer.MulterError) {
    const esPeso = err.code === 'LIMIT_FILE_SIZE';
    return res.status(esPeso ? 413 : 400).json({
      error: {
        codigo: esPeso ? 'ARCHIVO_DEMASIADO_GRANDE' : 'ERROR_CARGA_ARCHIVO',
        mensaje: esPeso
          ? 'La imagen supera el limite maximo permitido de 1.5 MB.'
          : 'Error al procesar el archivo adjunto.',
      },
    });
  }

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: {
        codigo: err.codigo,
        mensaje: err.message,
        ...(err.detalles ? { detalles: err.detalles } : {}),
      },
    });
  }

  if (err?.name === 'ZodError') {
    const detalles = err.issues?.map((i) => ({
      campo: i.path?.join('.') || 'root',
      mensaje: i.message,
    }));
    return res.status(400).json({
      error: {
        codigo: 'VALIDATION_ERROR',
        mensaje: 'Datos de entrada invalidos.',
        ...(detalles ? { detalles } : {}),
      },
    });
  }

  if (err?.name === 'SequelizeUniqueConstraintError' || err?.code === '23505') {
    return res.status(409).json({
      error: {
        codigo: 'DUPLICADO',
        mensaje: 'El registro ya existe en el sistema.',
      },
    });
  }

  if (
    err?.name === 'SequelizeValidationError' ||
    err?.name === 'SequelizeForeignKeyConstraintError' ||
    err?.code === '23503'
  ) {
    return res.status(400).json({
      error: {
        codigo: 'REFERENCIA_INVALIDA',
        mensaje: 'Los datos o la referencia ingresada no son validos.',
      },
    });
  }

  const mensajeSanitizado = enmascararPii(err?.message || 'Error interno inesperado');
  console.error('[Error 500 Inesperado]:', mensajeSanitizado);

  const isProd = process.env.NODE_ENV === 'production';
  const cuerpo = {
    error: {
      codigo: 'INTERNAL_ERROR',
      mensaje: isProd ? 'Ocurrio un inconveniente interno en el servidor.' : mensajeSanitizado,
    },
  };

  if (!isProd && err?.stack) {
    cuerpo.error.stack = enmascararPii(err.stack);
  }

  return res.status(500).json(cuerpo);
}

module.exports = errorHandler;
