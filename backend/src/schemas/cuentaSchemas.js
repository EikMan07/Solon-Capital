'use strict';

const { z } = require('zod');

const campoPasswordOpcional = z
  .string()
  .min(1, 'La contrasena actual es requerida para confirmar la eliminacion')
  .max(200)
  .refine((val) => Buffer.byteLength(val, 'utf8') <= 72, {
    message: 'La contrasena no puede exceder 72 bytes UTF-8',
  })
  .optional();

const eliminarCuentaSchema = z
  .object({
    password: campoPasswordOpcional,
    password_actual: campoPasswordOpcional,
    confirmacion_texto: z
      .string()
      .trim()
      .min(1, 'Debe ingresar la palabra de confirmacion')
      .max(40)
      .optional(),
  })
  .strict()
  .refine(
    (datos) => Boolean(datos.password || datos.password_actual || datos.confirmacion_texto),
    {
      message: 'Debe proporcionar su contrasena actual o confirmacion explicita.',
    }
  );

module.exports = {
  eliminarCuentaSchema,
};
