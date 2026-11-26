'use strict';

const { z } = require('zod');

const eliminarCuentaSchema = z
  .object({
    password: z
      .string()
      .min(1, 'La contrasena actual es requerida para confirmar la eliminacion')
      .max(200)
      .refine((val) => Buffer.byteLength(val, 'utf8') <= 72, {
        message: 'La contrasena no puede exceder 72 bytes UTF-8',
      }),
  })
  .strict();

module.exports = {
  eliminarCuentaSchema,
};
