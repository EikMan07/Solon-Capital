'use strict';

const { z } = require('zod');

function validarBytesPassword(minBytes, maxBytes) {
  return z.string().superRefine((valor, ctx) => {
    const bytes = Buffer.byteLength(valor, 'utf8');
    if (bytes < minBytes) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `La contrasena debe tener al menos ${minBytes} bytes UTF-8`,
      });
    }
    if (bytes > maxBytes) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `La contrasena no puede exceder ${maxBytes} bytes UTF-8`,
      });
    }
  });
}

const registroSchema = z
  .object({
    nombre: z.string().trim().min(2, 'Nombre minimo 2 caracteres').max(120, 'Nombre maximo 120 caracteres'),
    email: z.string().trim().toLowerCase().email('Correo electronico invalido').max(160),
    password: validarBytesPassword(8, 72),
    consentimiento_aceptado: z.literal(true, {
      errorMap: () => ({ message: 'Debe aceptar los terminos y politica de privacidad (Ley 8968)' }),
    }),
    version_documento: z.string().trim().min(1).max(20).optional().default('v1.0'),
  })
  .strict();

const loginSchema = z
  .object({
    email: z.string().trim().toLowerCase().email('Correo electronico invalido').max(160),
    password: validarBytesPassword(1, 72),
  })
  .strict();

const olvidePasswordSchema = z
  .object({
    correo: z.string().trim().toLowerCase().email('Correo electronico invalido').max(160),
  })
  .strict();

const restablecerPasswordSchema = z
  .object({
    token: z
      .string()
      .trim()
      .regex(/^[a-f0-9]{64}$/i, 'Token de recuperacion invalido'),
    nueva_password: validarBytesPassword(8, 72),
  })
  .strict();

module.exports = {
  registroSchema,
  loginSchema,
  olvidePasswordSchema,
  restablecerPasswordSchema,
};
