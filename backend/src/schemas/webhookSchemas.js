'use strict';

const { z } = require('zod');

const sincronizarBccrWebhookSchema = z
  .object({
    origen: z.string().trim().min(1).max(40).optional(),
  })
  .strict();

module.exports = {
  sincronizarBccrWebhookSchema,
};
