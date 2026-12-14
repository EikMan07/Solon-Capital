'use strict';
require('dotenv').config();
const { z } = require('zod');

function parseBooleanEnv(value) {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (normalized === 'true') return true;
    if (normalized === 'false') return false;
  }
  return undefined;
}

const booleanStringSchema = z.preprocess(
  parseBooleanEnv,
  z.boolean({ required_error: 'Debe especificar un booleano ("true" o "false")' })
);

const dbEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().min(1).optional(),
  DATABASE_URL_TEST: z.string().min(1).optional(),
});

const envSchema = z.object({
  PUERTO: z.coerce.number().int().positive().default(5000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL es obligatoria'),
  DATABASE_URL_TEST: z.string().min(1).optional(),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET debe tener al menos 32 caracteres'),
  CSRF_SECRET: z.string().min(32, 'CSRF_SECRET debe tener al menos 32 caracteres'),
  JWT_ISSUER: z.string().min(1).default('solon-capital'),
  JWT_AUDIENCE: z.string().min(1).default('solon-capital-web'),
  JWT_EXPIRES_IN: z.string().min(1).default('25m'),
  COOKIE_SECURE: booleanStringSchema,
  COOKIE_SAMESITE: z.enum(['lax', 'strict', 'none']).default('lax'),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(1),
  FRONTEND_URL: z.string().url('FRONTEND_URL debe ser una URL valida'),
  CORS_ORIGIN: z.string().optional(),
  GROQ_API_KEY: z.string().min(1, 'GROQ_API_KEY es obligatoria'),
  GROQ_MODEL_VISION: z.string().min(1).default('qwen/qwen3.8-27b'),
  GROQ_MODEL_TEXT: z.string().min(1).default('openai/gpt-oss-120b'),
  GROQ_MODEL_SEARCH: z.string().min(1).default('openai/gpt-oss-120b'),
  SERPER_API_KEY: z.string().trim().optional().default(''),
  TAVILY_API_KEY: z.string().trim().optional().default(''),
  BCCR_TOKEN: z.string().min(1, 'BCCR_TOKEN es obligatorio'),
  BCCR_EMAIL: z.string().email('BCCR_EMAIL debe ser un correo valido'),
  N8N_WEBHOOK_SECRET: z.string().min(16, 'N8N_WEBHOOK_SECRET debe tener al menos 16 caracteres'),
  N8N_WF1_URL: z.string().url('N8N_WF1_URL debe ser una URL valida'),
  N8N_WF3_URL: z.string().url('N8N_WF3_URL debe ser una URL valida'),
  BREVO_API_KEY: z.string().trim().optional().default(''),
  BREVO_SENDER_EMAIL: z.union([z.string().trim().email('BREVO_SENDER_EMAIL debe ser un correo valido'), z.literal('')]).optional().default(''),
  BREVO_SENDER_NAME: z.string().trim().optional().default('Solon Capital'),
  RESEND_API_KEY: z.string().trim().optional().default(''),
  EMAIL_API_KEY: z.string().trim().optional().default(''),
  EMAIL_FROM: z.string().trim().optional().default(''),
  GOOGLE_CLIENT_ID: z.string().trim().optional().default(''),
  GOOGLE_CLIENT_SECRET: z.string().trim().optional().default(''),
  GITHUB_CLIENT_ID: z.string().trim().optional().default(''),
  GITHUB_CLIENT_SECRET: z.string().trim().optional().default(''),
}).superRefine((data, ctx) => {
  if (data.NODE_ENV === 'production' && !data.COOKIE_SECURE) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['COOKIE_SECURE'],
      message: 'En produccion (NODE_ENV=production) COOKIE_SECURE debe ser true',
    });
  }
  if (data.NODE_ENV === 'test' && !data.DATABASE_URL_TEST) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['DATABASE_URL_TEST'],
      message: 'DATABASE_URL_TEST es obligatoria cuando NODE_ENV=test',
    });
  }
  if (data.CORS_ORIGIN && data.CORS_ORIGIN.trim().length > 0) {
    const items = data.CORS_ORIGIN.split(',').map((item) => item.trim()).filter(Boolean);
    for (const item of items) {
      if (item === '*') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['CORS_ORIGIN'],
          message: 'CORS_ORIGIN no puede usar comodin (*)',
        });
        continue;
      }
      try {
        const parsed = new URL(item);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          throw new Error('Protocolo invalido');
        }
      } catch (_err) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['CORS_ORIGIN'],
          message: `CORS_ORIGIN contiene una URL invalida: ${item}`,
        });
      }
    }
  }
});

let cachedEnv = null;

function validarEntorno(rawEnv = process.env) {
  const normalizedEnv =
    rawEnv && typeof rawEnv === 'object'
      ? { ...rawEnv, PUERTO: rawEnv.PUERTO ?? rawEnv.PORT }
      : rawEnv;
  const result = envSchema.safeParse(normalizedEnv);
  if (!result.success) {
    const detalles = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Configuracion de entorno invalida: ${detalles}`);
  }
  cachedEnv = result.data;
  return cachedEnv;
}

function obtenerConfigBd(rawEnv = process.env) {
  const parsed = dbEnvSchema.parse(rawEnv);
  const envName = parsed.NODE_ENV;
  const url = envName === 'test' ? parsed.DATABASE_URL_TEST : parsed.DATABASE_URL;
  return { envName, url };
}

function getEnv() {
  if (!cachedEnv) {
    return validarEntorno(process.env);
  }
  return cachedEnv;
}

function obtenerOrigenesPermitidos(env = getEnv()) {
  const origenes = new Set();
  if (env.FRONTEND_URL) {
    origenes.add(new URL(env.FRONTEND_URL).origin);
  }
  if (env.CORS_ORIGIN) {
    for (const item of env.CORS_ORIGIN.split(',')) {
      const limpio = item.trim();
      if (limpio) {
        origenes.add(new URL(limpio).origin);
      }
    }
  }
  return Array.from(origenes);
}

function leerVariableOauth(clave, env = getEnv()) {
  if (process.env[clave] !== undefined) {
    return String(process.env[clave] || '').trim();
  }
  return String(env?.[clave] || '').trim();
}

function obtenerCredencialesOauth(proveedor, env = getEnv()) {
  if (proveedor === 'google') {
    return {
      clientId: leerVariableOauth('GOOGLE_CLIENT_ID', env),
      clientSecret: leerVariableOauth('GOOGLE_CLIENT_SECRET', env),
    };
  }
  if (proveedor === 'github') {
    return {
      clientId: leerVariableOauth('GITHUB_CLIENT_ID', env),
      clientSecret: leerVariableOauth('GITHUB_CLIENT_SECRET', env),
    };
  }
  return { clientId: '', clientSecret: '' };
}

function obtenerProveedoresOauthActivos(env = getEnv()) {
  const google = obtenerCredencialesOauth('google', env);
  const github = obtenerCredencialesOauth('github', env);
  return {
    google: Boolean(google.clientId && google.clientSecret),
    github: Boolean(github.clientId && github.clientSecret),
  };
}

module.exports = {
  validarEntorno,
  obtenerConfigBd,
  obtenerOrigenesPermitidos,
  obtenerCredencialesOauth,
  obtenerProveedoresOauthActivos,
  getEnv,
  parseBooleanEnv,
};
