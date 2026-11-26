'use strict';

const { z } = require('zod');

const actualizarPerfilSchema = z
  .object({
    moneda_preferida: z.enum(['CRC', 'USD']).optional(),
    ingreso_neto_mensual: z.number().positive('El ingreso neto mensual debe ser mayor a 0').finite().optional(),
    gastos_fijos_mensuales: z.number().min(0, 'Los gastos fijos no pueden ser negativos').finite().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Debe enviar al menos un campo de perfil para actualizar',
  });

const crearDeudaSchema = z
  .object({
    descripcion: z.string().trim().min(2, 'Descripcion minimo 2 caracteres').max(160),
    cuota_mensual: z.number().positive('La cuota mensual debe ser mayor a 0').finite(),
    moneda: z.enum(['CRC', 'USD']),
    activa: z.boolean().optional().default(true),
  })
  .strict();

const actualizarDeudaSchema = z
  .object({
    descripcion: z.string().trim().min(2, 'Descripcion minimo 2 caracteres').max(160).optional(),
    cuota_mensual: z.number().positive('La cuota mensual debe ser mayor a 0').finite().optional(),
    moneda: z.enum(['CRC', 'USD']).optional(),
    activa: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Debe enviar al menos un campo de deuda para actualizar',
  });

const idParamSchema = z
  .object({
    id: z.coerce.number().int().positive('El identificador debe ser un entero positivo'),
  })
  .strict();

module.exports = {
  actualizarPerfilSchema,
  crearDeudaSchema,
  actualizarDeudaSchema,
  idParamSchema,
};
