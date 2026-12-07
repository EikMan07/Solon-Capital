# Guia de Despliegue en Produccion — Solon Capital (v1.0.0)

Documento operativo de referencia del despliegue real verificado el `2026-12-07` para **Solon Capital** sobre infraestructura gestionada siguiendo la politica de datos de [ADR-0003](../adr/0003-donde-viven-los-datos.md):

* **Base de Datos:** Supabase PostgreSQL (`15` tablas de dominio + `SequelizeMeta` = `16` tablas en `public`, `9` migraciones reversibles, mas esquema aislado `n8n`, Session Pooler IPv4 `:5432`)
* **Backend API:** Render Web Service en Oregon US West (Node.js 20 LTS + Express) — `https://solon-capital-api.onrender.com` (`GET /api/health` -> `200 {"status":"ok","db":"up"}`)
* **Frontend SPA:** Vercel (React + Vite con proxy mismo origen `/api/:path*`) — `https://solon-capital.vercel.app`
* **Automatizacion sin PII:** Render Web Service Docker en Oregon US West (`docker.io/n8nio/n8n:1.80.3`) — `https://solon-capital-n8n.onrender.com` (`GET /healthz` -> `200 {"status":"ok"}`) + Cron diario BCCR en GitHub Actions (`.github/workflows/cron-bccr-diario.yml`)

> [!IMPORTANT]
> **Regla de secretos:** No guardes llaves reales, tokens ni contrasenas en este repositorio. Toda variable sensible se carga unicamente en los paneles de configuracion de Supabase, Render, Vercel y GitHub Actions. Manten los marcadores `REEMPLAZAR-...` en cualquier copia documental y sustituye los secretos solo en las variables de entorno del proveedor.

---

## 1. Base de Datos en Supabase PostgreSQL (Session Pooler IPv4)

### 1.1 Restriccion IPv4 critica con Render
El nivel gratuito/estandar de salida de Render (tanto para el Backend Express como para el contenedor Docker de n8n) utiliza conectividad **IPv4**. La cadena de conexion directa de Supabase (`db.<proyecto>.supabase.co:5432`) puede resolver unicamente hacia direcciones IPv6 y fallar con `ENETUNREACH`.

Por ese motivo, tanto el **Backend en Render (`DATABASE_URL`)** como **n8n en Render (`DB_POSTGRESDB_HOST`)** utilizan obligatoriamente el **Session Pooler IPv4 (puerto `5432`)** desde *Supabase Dashboard -> Connect -> Session pooler*:

```text
postgres://postgres.REEMPLAZAR-PROYECTO:REEMPLAZAR-PASSWORD@aws-0-REEMPLAZAR-REGION.pooler.supabase.com:5432/postgres?sslmode=require
```

Notas clave:
1. Mantener el puerto **`5432` (Session mode)** y no `6543` (Transaction mode) para garantizar compatibilidad total con migraciones `sequelize-cli` y esquema `n8n`.
2. `backend/src/config/config.js` habilita `ssl: { require: true, rejectUnauthorized: false }` de forma automatica cuando `NODE_ENV=production` o cuando la URL apunta a `*.supabase.co` o `*.pooler.supabase.com`, manteniendo `pool` acotado (`max: 5, min: 0, acquire: 30000, idle: 10000`).

### 1.2 Preparar el esquema aislado para n8n
Antes de iniciar el contenedor de n8n, abrir **SQL Editor** en Supabase y ejecutar una sola vez:

```sql
CREATE SCHEMA IF NOT EXISTS n8n;
```

### 1.3 Ejecutar migraciones y seeders oficiales de produccion
Desde una terminal local apuntando temporalmente a la URL del Session Pooler IPv4 (sin guardar esa URL en archivos del repositorio):

```powershell
$env:NODE_ENV="production"
$env:DATABASE_URL="postgres://postgres.REEMPLAZAR-PROYECTO:REEMPLAZAR-PASSWORD@aws-0-REEMPLAZAR-REGION.pooler.supabase.com:5432/postgres?sslmode=require"
cd backend
npm run db:migrate:prod
npm run db:seed:prod
```

* `npm run db:migrate:prod` aplica todas las `9` migraciones reversibles sobre `public` (`15` tablas de dominio + `SequelizeMeta`).
* `npm run db:seed:prod` carga **unicamente** los 3 seeders referenciales/normativos (`20261126000001-parametros-y-tipos-cambio.js`, `20261126000002-comercios-y-catalogo-cr.js`, `20261126000003-documentos-rag-cr.js`).
* El seeder demo `20261126000004-usuarios-demo-4-roles.js` **nunca** debe ejecutarse en produccion y contiene una guarda interna que aborta inmediatamente si `NODE_ENV === 'production'`.
* Para provisionar cuentas limpias de los 4 roles institucionales en defensa sin almacenar credenciales en el repositorio, utilizar el script CLI `npm run db:seed:defensa` (`backend/scripts/crear-cuentas-defensa.js`) inyectando correos y contrasenas exclusivamente por variables de entorno locales en tiempo de ejecucion.

---

## 2. Backend Express en Render

### 2.1 Parametros del servicio en Render
* **Tipo:** Web Service (`Oregon US West`)
* **URL publica verificada:** `https://solon-capital-api.onrender.com`
* **Root Directory:** `backend`
* **Runtime:** Node 20 LTS (`"engines": { "node": ">=20.0.0" }`)
* **Build Command:** `npm ci`
* **Start Command:** `npm start` (`node src/index.js`)
* **Health Check Path:** `/api/health` (`200 {"status":"ok","db":"up"}`)

Render inyecta automaticamente la variable `PORT` (por defecto `10000`). El modulo `backend/src/config/env.js` toma `rawEnv.PUERTO ?? rawEnv.PORT`, por lo que Express escucha en el puerto asignado por la plataforma sin configuracion extra. En el plan gratuito de Render, el contenedor puede requerir entre **30 y 50 segundos** de arranque en frio tras un periodo de inactividad.

### 2.2 Variables de entorno requeridas en Render
Configurar en *Environment Variables*:

| Variable | Valor / Formato en Produccion | Notas |
| :--- | :--- | :--- |
| `NODE_ENV` | `production` | Activa SSL, cookies `__Host-sid` y validaciones estrictas |
| `DATABASE_URL` | `postgres://postgres.REEMPLAZAR-PROYECTO:REEMPLAZAR-PASSWORD@aws-0-REEMPLAZAR-REGION.pooler.supabase.com:5432/postgres?sslmode=require` | Session Pooler IPv4 obligatorio (`:5432`) |
| `JWT_SECRET` | Secreto aleatorio `>= 32` caracteres | Generar con CSPRNG (`openssl rand -hex 32`) |
| `CSRF_SECRET` | Secreto aleatorio `>= 32` caracteres distinto de `JWT_SECRET` | Firma HMAC del token CSRF |
| `JWT_ISSUER` | `solon-capital` | Emisor esperado del token |
| `JWT_AUDIENCE` | `solon-capital-web` | Audiencia esperada del token |
| `JWT_EXPIRES_IN` | `25m` | Ventana de sesion deslizante |
| `COOKIE_SECURE` | `true` | Obligatorio cuando `NODE_ENV=production` |
| `COOKIE_SAMESITE` | `lax` | Habilita cookie `__Host-sid` mismo origen tras rewrite |
| `TRUST_PROXY_HOPS` | `2` | Cadena Cloudflare/CDN + proxy de Render para IP real |
| `FRONTEND_URL` | `https://solon-capital.vercel.app` | URL canonica de produccion en Vercel sin `/` final |
| `CORS_ORIGIN` | `https://solon-capital.vercel.app` | Lista separada por coma si existe dominio adicional (prohibido `*`) |
| `GROQ_API_KEY` | `REEMPLAZAR-GROQ-API-KEY` | Consumo exclusivo desde servidor |
| `GROQ_MODEL_VISION` | `meta-llama/llama-4-scout-17b-16e-instruct` | Extraccion estructurada desde RAM |
| `GROQ_MODEL_TEXT` | `openai/gpt-oss-120b` | Explicabilidad y auditoria textual |
| `GROQ_MODEL_SEARCH` | `openai/gpt-oss-120b` | Respaldo/busqueda |
| `BCCR_TOKEN` | `REEMPLAZAR-TOKEN-BCCR` | SDDE indicadores 317/318 (respaldado por cascada en 4 niveles en `bccrService.js`) |
| `BCCR_EMAIL` | `REEMPLAZAR-CORREO-BCCR` | Correo registrado en BCCR |
| `N8N_WEBHOOK_SECRET` | Secreto aleatorio `>= 32` caracteres | Compartido con Render n8n y GitHub Repository Secrets |
| `N8N_WF1_URL` | `https://solon-capital-n8n.onrender.com/webhook/solon-onboarding` | URL publica de produccion de WF1 en Render |
| `N8N_WF3_URL` | `https://solon-capital-n8n.onrender.com/webhook/solon-baja-ley8968` | URL publica de produccion de WF3 en Render |
| `EMAIL_API_KEY` | `REEMPLAZAR-RESEND-API-KEY` | API HTTPS puerto 443 |
| `EMAIL_FROM` | `Solon Capital <REEMPLAZAR-REMITENTE-VERIFICADO>` | Remitente verificado en Resend |

---

## 3. Frontend React + Vite en Vercel

### 3.1 Rewrite mismo origen en produccion
La sesion autenticada utiliza la cookie `__Host-sid` (`HttpOnly`, `Secure`, `SameSite=Lax`, sin atributo `Domain`). Para que el navegador la envie sin fricciones de terceros en `/api/*`, **Vercel** (`https://solon-capital.vercel.app`) reescribe todas las llamadas `/api/:path*` hacia Render en [frontend/vercel.json](../../frontend/vercel.json):

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "rewrites": [
    {
      "source": "/api/:path*",
      "destination": "https://solon-capital-api.onrender.com/api/:path*"
    },
    {
      "source": "/(.*)",
      "destination": "/index.html"
    }
  ]
}
```

### 3.2 Parametros del proyecto en Vercel
* **URL publica verificada:** `https://solon-capital.vercel.app`
* **Root Directory:** `frontend`
* **Framework Preset:** `Vite`
* **Build Command:** `npm run build`
* **Output Directory:** `dist`
* **Variable de entorno (opcional):** `VITE_API_BASE_URL=/api`

---

## 4. Automatizacion n8n (Render Docker) y Cron Diario BCCR (GitHub Actions)

1. Crear un **Web Service Docker** en **Render (Oregon US West)** usando la imagen oficial **`docker.io/n8nio/n8n:1.80.3`** (`https://solon-capital-n8n.onrender.com`, health check `/healthz` -> `200 {"status":"ok"}`).
2. Configurar las variables basadas en [workflows-n8n/.env.example](../../workflows-n8n/.env.example) apuntando a **Supabase Session Pooler IPv4 (`:5432`)**:
   * `DB_TYPE=postgresdb`, `DB_POSTGRESDB_SCHEMA=n8n`, `DB_POSTGRESDB_PORT=5432`, `DB_POSTGRESDB_SSL_ENABLED=true`
   * `BACKEND_URL=https://solon-capital-api.onrender.com`
   * `N8N_WEBHOOK_SECRET` = mismo secreto compartido con Render API y GitHub Actions (sin exponer su valor)
   * `EXECUTIONS_DATA_SAVE_ON_SUCCESS=none`, `EXECUTIONS_DATA_PRUNE=true`, `EXECUTIONS_DATA_MAX_AGE=1` y `N8N_BLOCK_ENV_ACCESS_IN_NODE=false`
3. Importar y activar en la consola de n8n (`https://solon-capital-n8n.onrender.com`):
   * `01-onboarding-gobernanza.json` (`https://solon-capital-n8n.onrender.com/webhook/solon-onboarding`)
   * `02-sincronizacion-bccr-alerta.json` (`https://solon-capital-n8n.onrender.com/webhook/solon-bccr-diario`)
   * `03-baja-anonimizada-ley8968.json` (`https://solon-capital-n8n.onrender.com/webhook/solon-baja-ley8968`)
4. En GitHub (*Settings -> Secrets and variables -> Actions*), registrar los secretos exactos (sin exponer valores en el repositorio):
   * `N8N_WF2_WEBHOOK_URL` = `https://solon-capital-n8n.onrender.com/webhook/solon-bccr-diario`
   * `N8N_WEBHOOK_SECRET` = mismo secreto configurado en Render API y Render n8n
5. Verificar `.github/workflows/cron-bccr-diario.yml` mediante disparo manual (`workflow_dispatch`) y programacion diaria (`0 14 * * *` / `8:00 a. m.` CST); validado en vivo en GitHub Actions con respuesta `HTTP 200`.

> [!NOTE]
> Al igual que la API Backend, el contenedor n8n en el plan gratuito de Render puede requerir entre **30 y 50 segundos** de arranque en frio tras un periodo de inactividad.

---

## 5. Checklist de Smoke Test Post-Despliegue (Verificado `2026-12-07`)

Validacion ejecutada sobre los endpoints reales de produccion `v1.0.0`:

1. `GET https://solon-capital.vercel.app` responde `HTTP 200` sirviendo la SPA React + Vite y reescribiendo `/api/:path*` en mismo origen.
2. `GET https://solon-capital-api.onrender.com/api/health` y `GET https://solon-capital.vercel.app/api/health` responden `HTTP 200` con conectividad Supabase PostgreSQL (`{"status":"ok","db":"up"}`).
3. `GET https://solon-capital-n8n.onrender.com/healthz` responde `HTTP 200` (`{"status":"ok"}`) con los 3 workflows sin PII activos sobre el esquema `n8n`.
4. Flujo autenticado sobre `https://solon-capital.vercel.app` verificando cookie `__Host-sid` (`HttpOnly`, `Secure`, `SameSite=Lax`), token CSRF HMAC, restauracion de sesion en memoria via `/api/auth/yo` sin `localStorage` y supresion definitiva Ley N.º 8968 (`DELETE /api/cuenta`) sobre cuentas temporales de prueba.
5. Disparo de `.github/workflows/cron-bccr-diario.yml` hacia `N8N_WF2_WEBHOOK_URL` confirmado en verde (`HTTP 200`) con actualizacion del tipo de cambio en `tipos_cambio` y cero PII en ejecuciones de n8n.
