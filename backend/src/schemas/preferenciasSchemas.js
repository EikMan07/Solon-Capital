'use strict';

const { z } = require('zod');

const TEMAS = ['dark', 'light'];
const TAMANOS_FUENTE = ['pequeno', 'normal', 'grande'];
const TIPOS_DALTONISMO = [
  'ninguno',
  'protanopia',
  'protanomalia',
  'deuteranopia',
  'deuteranomalia',
  'tritanopia',
  'tritanomalia',
  'acromatopsia',
];
const IDIOMAS = ['es', 'en', 'ja', 'pt', 'de'];
const DENSIDADES = ['comoda', 'compacta'];

const actualizarPerfilBasicoSchema = z
  .object({
    nombre_completo: z
      .string()
      .trim()
      .min(2, 'El nombre completo debe tener al menos 2 caracteres.')
      .max(120, 'El nombre completo no puede superar los 120 caracteres.'),
  })
  .strict();

const actualizarPreferenciasSchema = z
  .object({
    tema: z.enum(TEMAS).optional(),
    tamano_fuente: z.enum(TAMANOS_FUENTE).optional(),
    daltonismo: z.enum(TIPOS_DALTONISMO).optional(),
    idioma: z.enum(IDIOMAS).optional(),
    cursor_interactivo: z.boolean().optional(),
    fondo_animado: z.boolean().optional(),
    efecto_spotlight: z.boolean().optional(),
    animaciones_interfaz: z.boolean().optional(),
    densidad_interfaz: z.enum(DENSIDADES).optional(),
    mostrar_consejo_diario: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Debe enviar al menos una preferencia para actualizar.',
  });

const registrarConsejoDiarioVistoSchema = z
  .object({
    indice: z.number().int().min(0).max(100).optional(),
  })
  .strict();

module.exports = {
  TEMAS,
  TAMANOS_FUENTE,
  TIPOS_DALTONISMO,
  IDIOMAS,
  DENSIDADES,
  actualizarPerfilBasicoSchema,
  actualizarPreferenciasSchema,
  registrarConsejoDiarioVistoSchema,
};
