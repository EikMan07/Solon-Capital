'use strict';

const { z } = require('zod');

const solicitarAsesoriaSchema = z
  .object({
    analisis_id: z.coerce.number().int().positive('analisis_id debe ser un entero positivo'),
    consentimiento_aceptado: z.literal(true, {
      errorMap: () => ({
        message: 'Debe otorgar consentimiento expreso para compartir el analisis con un asesor financiero',
      }),
    }),
    version_documento: z.string().trim().min(1).max(20).optional().default('v1.0'),
  })
  .strict();

const recomendarCasoSchema = z
  .object({
    recomendacion_asesor: z
      .string()
      .trim()
      .min(15, 'La recomendacion debe tener al menos 15 caracteres')
      .max(3000, 'La recomendacion no puede exceder 3000 caracteres'),
    estado: z.enum(['en_revision', 'cerrado_asesor']).optional().default('cerrado_asesor'),
  })
  .strict();

module.exports = {
  solicitarAsesoriaSchema,
  recomendarCasoSchema,
};
