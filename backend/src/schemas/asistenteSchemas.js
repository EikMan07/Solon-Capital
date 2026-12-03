'use strict';

const { z } = require('zod');

const itemHistorialSchema = z
  .object({
    rol: z.enum(['usuario', 'asistente']),
    contenido: z
      .string()
      .trim()
      .min(1, 'Cada turno del historial debe contener texto.')
      .max(1500, 'Cada turno del historial no puede superar 1500 caracteres.'),
  })
  .strict();

const conversarAsistenteSchema = z
  .object({
    mensaje: z
      .string()
      .trim()
      .min(3, 'El mensaje debe tener al menos 3 caracteres.')
      .max(1200, 'El mensaje no puede exceder 1200 caracteres.'),
    historial: z
      .array(itemHistorialSchema)
      .max(6, 'Solo se permiten hasta 6 turnos previos en el historial.')
      .optional()
      .default([]),
  })
  .strict();

module.exports = {
  conversarAsistenteSchema,
  itemHistorialSchema,
};
