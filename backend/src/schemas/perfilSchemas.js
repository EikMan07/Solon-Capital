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
    plazo_total_meses: z.number().int().min(1).max(600).nullable().optional(),
    meses_restantes: z.number().int().min(0).max(600).nullable().optional(),
    saldo_pendiente: z.number().finite().min(0).max(999999999999.99).nullable().optional(),
  })
  .strict();

const actualizarDeudaSchema = z
  .object({
    descripcion: z.string().trim().min(2, 'Descripcion minimo 2 caracteres').max(160).optional(),
    cuota_mensual: z.number().positive('La cuota mensual debe ser mayor a 0').finite().optional(),
    moneda: z.enum(['CRC', 'USD']).optional(),
    activa: z.boolean().optional(),
    plazo_total_meses: z.number().int().min(1).max(600).nullable().optional(),
    meses_restantes: z.number().int().min(0).max(600).nullable().optional(),
    saldo_pendiente: z.number().finite().min(0).max(999999999999.99).nullable().optional(),
    archivada: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Debe enviar al menos un campo de deuda para actualizar',
  });

const registrarPagoDeudaSchema = z.preprocess(
  (val) => (val === undefined || val === null ? {} : val),
  z
    .object({
      monto_pago: z.number().finite().positive().max(999999999999.99).optional(),
    })
    .strict()
);

const idParamSchema = z
  .object({
    id: z.coerce.number().int().positive('El identificador debe ser un entero positivo'),
  })
  .strict();

module.exports = {
  actualizarPerfilSchema,
  crearDeudaSchema,
  actualizarDeudaSchema,
  registrarPagoDeudaSchema,
  idParamSchema,
};
