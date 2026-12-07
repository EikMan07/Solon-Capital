'use strict';

const fs = require('fs');
const path = require('path');
const { sincronizarBccrWebhookSchema } = require('../../src/schemas/webhookSchemas');

const REPO_ROOT = path.resolve(__dirname, '../../..');
const WORKFLOWS_DIR = path.join(REPO_ROOT, 'workflows-n8n');
const CRON_YML_PATH = path.join(REPO_ROOT, '.github/workflows/cron-bccr-diario.yml');

const WORKFLOW_FILES = [
  '01-onboarding-gobernanza.json',
  '02-sincronizacion-bccr-alerta.json',
  '03-baja-anonimizada-ley8968.json',
];

describe('Contratos n8n sin PII, Docker Compose y Cron GitHub Actions (Fase 4)', () => {
  test('Los 3 workflows JSON son importables en n8n v1, con trazabilidad exitosa sin PII y validacion X-N8N-Secret', () => {
    for (const archivo of WORKFLOW_FILES) {
      const ruta = path.join(WORKFLOWS_DIR, archivo);
      expect(fs.existsSync(ruta)).toBe(true);

      const crudo = fs.readFileSync(ruta, 'utf8');
      const wf = JSON.parse(crudo);

      expect(typeof wf.name).toBe('string');
      expect(wf.active).toBe(false);
      expect(wf.settings).toEqual(
        expect.objectContaining({
          executionOrder: 'v1',
          saveDataSuccessExecution: 'all',
          saveDataErrorExecution: 'all',
          timezone: 'America/Costa_Rica',
        })
      );

      expect(Array.isArray(wf.nodes)).toBe(true);
      expect(wf.nodes.length).toBeGreaterThanOrEqual(4);

      const nombresNodos = new Set(wf.nodes.map((n) => n.name));
      expect(wf.nodes.some((n) => n.type === 'n8n-nodes-base.webhook')).toBe(true);
      expect(crudo).toContain("x-n8n-secret");
      expect(crudo).toContain('N8N_WEBHOOK_SECRET');
      expect(crudo).toContain('401');

      // Validar que todas las conexiones apunten a nodos existentes
      for (const origen of Object.keys(wf.connections || {})) {
        expect(nombresNodos.has(origen)).toBe(true);
        const ramas = wf.connections[origen].main || [];
        for (const rama of ramas) {
          for (const enlace of rama) {
            expect(nombresNodos.has(enlace.node)).toBe(true);
          }
        }
      }
    }
  });

  test('Los 3 workflows exigen notEmpty sobre $env.N8N_WEBHOOK_SECRET con combinador and (fail-closed)', () => {
    for (const archivo of WORKFLOW_FILES) {
      const wf = JSON.parse(fs.readFileSync(path.join(WORKFLOWS_DIR, archivo), 'utf8'));
      const nodoIf = wf.nodes.find((n) => n.name === 'Validar X-N8N-Secret' && n.type === 'n8n-nodes-base.if');
      expect(nodoIf).toBeDefined();

      const conditionsObj = nodoIf.parameters?.conditions;
      expect(conditionsObj?.combinator).toBe('and');
      expect(Array.isArray(conditionsObj?.conditions)).toBe(true);
      expect(conditionsObj.conditions.length).toBeGreaterThanOrEqual(2);

      const condNotEmpty = conditionsObj.conditions.find(
        (c) =>
          c.leftValue === '={{ $env.N8N_WEBHOOK_SECRET }}' &&
          c.operator?.type === 'string' &&
          c.operator?.operation === 'notEmpty'
      );
      expect(condNotEmpty).toBeDefined();

      const condEquals = conditionsObj.conditions.find(
        (c) =>
          c.leftValue === "={{ $json.headers['x-n8n-secret'] }}" &&
          c.rightValue === '={{ $env.N8N_WEBHOOK_SECRET }}' &&
          c.operator?.type === 'string' &&
          c.operator?.operation === 'equals'
      );
      expect(condEquals).toBeDefined();
    }
  });

  test('WF2 apunta exactamente a /api/webhooks/n8n/sincronizar-bccr y cumple webhookSchemas.js', () => {
    const wf2 = JSON.parse(
      fs.readFileSync(path.join(WORKFLOWS_DIR, '02-sincronizacion-bccr-alerta.json'), 'utf8')
    );

    const nodoHttp = wf2.nodes.find((n) => n.type === 'n8n-nodes-base.httpRequest');
    expect(nodoHttp).toBeDefined();
    expect(nodoHttp.parameters.method).toBe('POST');
    expect(nodoHttp.parameters.url).toContain('/api/webhooks/n8n/sincronizar-bccr');

    const bodyStr = String(nodoHttp.parameters.jsonBody || '').replace(/^=/, '');
    const bodyObj = JSON.parse(bodyStr);
    expect(sincronizarBccrWebhookSchema.safeParse(bodyObj).success).toBe(true);
  });

  test('Cero PII y cero envio de correos o secretos reales en workflows, Compose, .env.example y GitHub Cron', () => {
    const patronesProhibidos = [
      /\bemail\b/i,
      /\bcorreo\b/i,
      /\bnombre\b/i,
      /\bcedula\b/i,
      /\bpassword\b/i,
      /\bpassword_hash\b/i,
      /nodemailer/i,
      /resend\.com/i,
      /\bsmtp\b/i,
      /gsk_[a-zA-Z0-9]{12,}/,
      /re_[a-zA-Z0-9]{12,}/,
    ];

    for (const archivo of WORKFLOW_FILES) {
      const contenido = fs.readFileSync(path.join(WORKFLOWS_DIR, archivo), 'utf8');
      for (const patron of patronesProhibidos) {
        expect(contenido).not.toMatch(patron);
      }
    }

    const compose = fs.readFileSync(path.join(WORKFLOWS_DIR, 'docker-compose.yml'), 'utf8');
    expect(compose).toContain('DB_POSTGRESDB_SCHEMA: n8n');
    expect(compose).toContain('EXECUTIONS_DATA_SAVE_ON_SUCCESS: all');
    expect(compose).toContain('EXECUTIONS_DATA_PRUNE: "true"');
    expect(compose).toContain('EXECUTIONS_DATA_MAX_AGE: 1');
    expect(compose).toContain('N8N_BLOCK_ENV_ACCESS_IN_NODE: "false"');
    expect(compose).toContain('GENERIC_TIMEZONE: America/Costa_Rica');
    expect(compose).toContain('http://localhost:5678/healthz');
    expect(compose).not.toMatch(/gsk_|re_|postgres:\/\/\w+:\w+@/);

    const envExample = fs.readFileSync(path.join(WORKFLOWS_DIR, '.env.example'), 'utf8');
    expect(envExample).toContain('DB_POSTGRESDB_SCHEMA=n8n');
    expect(envExample).not.toMatch(/gsk_[a-zA-Z0-9]{10,}|re_[a-zA-Z0-9]{10,}/);

    const cronYml = fs.readFileSync(CRON_YML_PATH, 'utf8');
    expect(cronYml).toContain("cron: '0 14 * * *'");
    expect(cronYml).toContain('workflow_dispatch:');
    expect(cronYml).toContain('N8N_WF2_WEBHOOK_URL');
    expect(cronYml).toContain('X-N8N-Secret');
    expect(sincronizarBccrWebhookSchema.safeParse({ origen: 'github_actions_cron' }).success).toBe(true);
    expect(cronYml).not.toMatch(/gsk_[a-zA-Z0-9]{10,}|re_[a-zA-Z0-9]{10,}/);
  });
});
