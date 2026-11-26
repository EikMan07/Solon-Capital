# Workflows n8n sin PII — Solón Capital

Infraestructura reproducible de orquestación asíncrona (**WF1**, **WF2**, **WF3**) desplegada en contenedor Docker (`n8nio/n8n:1.80.3`) sobre **Railway** y conectada al esquema separado `n8n` en **Neon PostgreSQL**.

## Principios de Privacidad (ADR-0003 y Ley N.º 8968)

- **Cero PII en n8n**: Express envía todos los correos transaccionales directamente mediante **Resend API HTTPS (puerto 443)**. Ninguno de los 3 workflows recibe, procesa ni almacena direcciones electrónicas, nombres, teléfonos ni cédulas.
- **Retención mínima**: `EXECUTIONS_DATA_SAVE_ON_SUCCESS=none`, `EXECUTIONS_DATA_PRUNE=true`, `EXECUTIONS_DATA_MAX_AGE=1` (1 hora).
- **Autenticación máquina-a-máquina**: cada webhook verifica en tiempo de ejecución que la cabecera `X-N8N-Secret` coincida con `N8N_WEBHOOK_SECRET` (HTTP `401` si falta o no coincide).

## 1. Preparar el esquema `n8n` en Neon PostgreSQL

Ejecutar una sola vez sobre la base de datos de Neon antes del primer arranque:

```sql
CREATE SCHEMA IF NOT EXISTS n8n;
```

## 2. Arranque local o despliegue en Railway

1. Copiar `.env.example` a `.env` dentro de `workflows-n8n/` (ignorado automáticamente por `.gitignore`) y completar los valores reales de Neon, `N8N_ENCRYPTION_KEY`, `BACKEND_URL` y `N8N_WEBHOOK_SECRET`.
2. En local:

```bash
cd workflows-n8n
docker compose up -d
```

3. En **Railway**: crear un servicio Docker apuntando a `workflows-n8n/docker-compose.yml` (o la imagen `n8nio/n8n:1.80.3`) con exactamente las mismas variables de entorno y puerto `5678`.

## 3. Importar y activar los 3 workflows

En la interfaz web de n8n (`Import from File...`):

1. Importar `01-onboarding-gobernanza.json` (`POST /webhook/solon-onboarding`) y activarlo.
2. Importar `02-sincronizacion-bccr-alerta.json` (`POST /webhook/solon-bccr-diario`) y activarlo.
3. Importar `03-baja-anonimizada-ley8968.json` (`POST /webhook/solon-baja-ley8968`) y activarlo.

## 4. Conectar URLs de producción

- En **Render** (Backend Express):
  - `N8N_WF1_URL` = URL de producción del webhook de WF1 (`/webhook/solon-onboarding`)
  - `N8N_WF3_URL` = URL de producción del webhook de WF3 (`/webhook/solon-baja-ley8968`)
  - `N8N_WEBHOOK_SECRET` = mismo secreto configurado en n8n
- En **GitHub Repository Secrets** (para `.github/workflows/cron-bccr-diario.yml`):
  - `N8N_WF2_WEBHOOK_URL` = URL de producción del webhook de WF2 (`/webhook/solon-bccr-diario`)
  - `N8N_WEBHOOK_SECRET` = mismo secreto compartido
