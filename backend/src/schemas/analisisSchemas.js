'use strict';

const { z } = require('zod');

const CEDULA_JURIDICA_REGEX = /^(?:3-\d{3}-\d{6}|3\d{9})$/;

const analisisIdParamSchema = z
  .object({
    id: z.coerce.number().int('El identificador de analisis debe ser entero').positive('El identificador de analisis debe ser positivo'),
  })
  .strict();

function aplicarRefinamientoFinanciero(schema) {
  return schema.superRefine((data, ctx) => {
    if (data.prima >= data.precio_contado) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['prima'],
        message: 'La prima debe ser menor al precio de contado',
      });
    }

    if (data.tiene_tasa_escalonada) {
      if (data.tasa_escalonada_anual === undefined || data.tasa_escalonada_anual === null) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['tasa_escalonada_anual'],
          message: 'Debe indicar tasa_escalonada_anual cuando tiene_tasa_escalonada es true',
        });
      }
      if (data.mes_inicio_escalonada === undefined || data.mes_inicio_escalonada === null) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['mes_inicio_escalonada'],
          message: 'Debe indicar mes_inicio_escalonada cuando tiene_tasa_escalonada es true',
        });
      } else if (data.mes_inicio_escalonada <= 1 || data.mes_inicio_escalonada >= data.plazo_meses) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['mes_inicio_escalonada'],
          message: 'mes_inicio_escalonada debe ser mayor a 1 y menor a plazo_meses',
        });
      }
    }
  });
}

const camposOfertaBaseSchema = z
  .object({
    nombre_producto: z.string().trim().min(2, 'Nombre del producto requerido').max(180),
    comercio_nombre: z.string().trim().min(1).max(120).nullable().optional(),
    cedula_juridica: z
      .string()
      .trim()
      .regex(CEDULA_JURIDICA_REGEX, 'Cedula juridica invalida (esperado 3-XXX-XXXXXX o 3XXXXXXXXX)')
      .nullable()
      .optional(),
    moneda: z.enum(['CRC', 'USD']),
    precio_contado: z.number().positive('El precio de contado debe ser mayor a 0').finite(),
    prima: z.number().min(0, 'La prima no puede ser negativa').finite().default(0),
    cuota: z.number().positive('La cuota debe ser mayor a 0').finite(),
    periodicidad: z.enum(['semanal', 'quincenal', 'mensual']),
    plazo_meses: z
      .number()
      .int('El plazo en meses debe ser entero')
      .positive('El plazo debe ser mayor a 0')
      .max(480, 'El plazo en meses no puede exceder 480 meses'),
    tasa_anual_nominal: z.number().min(0, 'La tasa no puede ser negativa').max(500).finite().nullable().optional(),
    tiene_tasa_escalonada: z.boolean().default(false),
    tasa_escalonada_anual: z
      .number()
      .min(0, 'La tasa escalonada no puede ser negativa')
      .max(500)
      .finite()
      .nullable()
      .optional(),
    mes_inicio_escalonada: z.number().int().min(2, 'El mes de inicio debe ser mayor a 1').nullable().optional(),
  })
  .strict();

const calcularAnalisisSchema = aplicarRefinamientoFinanciero(camposOfertaBaseSchema);
const actualizarAnalisisSchema = aplicarRefinamientoFinanciero(camposOfertaBaseSchema);

const auditarClausulasSchema = z
  .object({
    texto_clausulas: z
      .string()
      .trim()
      .min(10, 'El texto de clausulas debe tener al menos 10 caracteres')
      .max(4000, 'El texto de clausulas no puede exceder 4000 caracteres'),
  })
  .strict();

const simularAmortizacionSchema = z
  .object({
    abono_extra_mensual: z.coerce
      .number({ invalid_type_error: 'El abono extra mensual debe ser numerico' })
      .positive('El abono extra mensual debe ser mayor a 0')
      .finite(),
    penalizacion_anticipada_pct: z.coerce
      .number({ invalid_type_error: 'La penalizacion anticipada debe ser numerica' })
      .finite()
      .min(0, 'La penalizacion no puede ser negativa')
      .max(50, 'La penalizacion no puede superar el 50%')
      .optional()
      .default(0),
  })
  .strict();

module.exports = {
  analisisIdParamSchema,
  calcularAnalisisSchema,
  actualizarAnalisisSchema,
  auditarClausulasSchema,
  simularAmortizacionSchema,
};
