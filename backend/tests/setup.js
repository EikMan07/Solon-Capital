'use strict';

require('dotenv').config();
const crypto = require('crypto');

function generarSecretoPrueba(bytes = 32) {
  return crypto.randomBytes(bytes).toString('hex');
}

process.env.SOLON_TEST_DB_CONFIGURED = process.env.DATABASE_URL_TEST ? 'true' : 'false';
process.env.NODE_ENV = 'test';
process.env.PUERTO = process.env.PUERTO || '5001';
process.env.DATABASE_URL =
  process.env.DATABASE_URL || 'postgres://postgres:postgres@127.0.0.1:5432/solon_capital_test';
process.env.DATABASE_URL_TEST =
  process.env.DATABASE_URL_TEST || 'postgres://postgres:postgres@127.0.0.1:5432/solon_capital_test';
process.env.JWT_SECRET = process.env.JWT_SECRET || generarSecretoPrueba(32);
process.env.CSRF_SECRET = process.env.CSRF_SECRET || generarSecretoPrueba(32);
process.env.JWT_ISSUER = 'solon-capital';
process.env.JWT_AUDIENCE = 'solon-capital-web';
process.env.JWT_EXPIRES_IN = '25m';
process.env.COOKIE_SECURE = 'false';
process.env.COOKIE_SAMESITE = 'lax';
process.env.TRUST_PROXY_HOPS = '1';
process.env.FRONTEND_URL = 'http://localhost:5173';
process.env.GROQ_API_KEY = process.env.GROQ_API_KEY || generarSecretoPrueba(24);
process.env.GROQ_MODEL_VISION = 'meta-llama/llama-4-scout-17b-16e-instruct';
process.env.GROQ_MODEL_TEXT = 'llama-3.3-70b-versatile';
process.env.GROQ_MODEL_SEARCH = 'compound-beta';
process.env.BCCR_TOKEN = process.env.BCCR_TOKEN || generarSecretoPrueba(16);
process.env.BCCR_EMAIL = 'pruebas@solon.test';
process.env.N8N_WEBHOOK_SECRET = process.env.N8N_WEBHOOK_SECRET || generarSecretoPrueba(24);
process.env.N8N_WF1_URL = 'https://n8n.solon.test/webhook/wf1';
process.env.N8N_WF3_URL = 'https://n8n.solon.test/webhook/wf3';
process.env.EMAIL_API_KEY = process.env.EMAIL_API_KEY || generarSecretoPrueba(24);
process.env.EMAIL_FROM = 'Solon Capital <noreply@solon.test>';
