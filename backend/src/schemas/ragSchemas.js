'use strict';

const { z } = require('zod');

const consultarRagSchema = z
  .object({
    pregunta: z
      .string()
      .trim()
      .min(5, 'La pregunta debe tener al menos 5 caracteres')
      .max(600, 'La pregunta no puede exceder 600 caracteres'),
  })
  .strict();

module.exports = {
  consultarRagSchema,
};
