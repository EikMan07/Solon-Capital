'use strict';

const { z } = require('zod');

const cambiarRolSchema = z
  .object({
    rol: z.enum(['deudor', 'asesor_financiero', 'administrador', 'auditor_gobernanza']),
  })
  .strict();

const actualizarParametroSchema = z
  .object({
    clave: z.string().trim().min(2, 'Clave minima 2 caracteres').max(60),
    valor: z.string().trim().min(1, 'Valor requerido').max(120),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.clave === 'variacion_cambiaria_alerta_pct') {
      const num = Number(data.valor);
      if (!Number.isFinite(num) || num <= 0 || num > 100) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['valor'],
          message: 'variacion_cambiaria_alerta_pct debe ser un porcentaje numerico > 0 y <= 100',
        });
      }
    }
  });

module.exports = {
  cambiarRolSchema,
  actualizarParametroSchema,
};
