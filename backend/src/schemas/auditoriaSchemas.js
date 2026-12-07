'use strict';

const { z } = require('zod');

const reporteCumplimientoSchema = z.preprocess(
  (val) => (val === undefined || val === null ? {} : val),
  z
    .object({
      idioma: z.enum(['es', 'en', 'ja', 'pt', 'de']).optional().default('es'),
    })
    .strict()
);

module.exports = {
  reporteCumplimientoSchema,
};
