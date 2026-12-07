# Guia de Despliegue en Produccion — Solon Capital

Documento operativo de referencia para desplegar **Solon Capital** en infraestructura gestionada siguiendo la topologia aprobada en [ADR-0003](../adr/0003-donde-viven-los-datos.md):

* **Base de Datos:** Supabase PostgreSQL (3FN en esquema `public` + esquema `n8n`)
* **Backend API:** Render Web Service (Node.js 20 LTS + Express)
* **Frontend SPA:** Vercel (React + Vite con proxy mismo origen `/api/:path*`)
* **Automatizacion sin PII:** n8n Docker en Railway + Cron diario en GitHub Actions

> [!IMPORTANT]
> **Regla de secretos y URLs:** No guardes llaves reales, tokens ni contrasenas en este repositorio. Toda variable sensible se carga unicamente en los paneles de configuracion de Supabase, Render, Vercel, Railway y GitHub Actions. Reemplaza todos los marcadores `REEMPLAZAR-...` al momento de ejecutar el despliegue real.

---

## 1. Base de Datos en Supabase PostgreSQL (Session Pooler IPv4)

### 1.1 Restriccion IPv4 critica con Render y Railway
El nivel gratuito/estandar de salida de Render y Railway utiliza conectividad **IPv4**. La cadena de conexion directa de Supabase (`db.<proyecto>.supabase.co:5432`) puede resolver unicamente hacia direcciones IPv6 y fallar con `ENETUNREACH`.

Por ese motivo, tanto **Render (`DATABASE_URL`)** como **Railway (`DB_POSTGRESDB_HOST`)** deben utilizar obligatoriamente la cadena del **Session Pooler IPv4 (puerto `5432`)** desde *Supabase Dashboard -> Connect -> Session pooler*:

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

* `npm run db:migrate:prod` aplica todas las migraciones reversibles sobre `public`.
* `npm run db:seed:prod` carga **unicamente** los 3 seeders referenciales/normativos (`20261126000001-parametros-y-tipos-cambio.js`, `20261126000002-comercios-y-catalogo-cr.js`, `20261126000003-documentos-rag-cr.js`).
* El seeder demo `20261126000004-usuarios-demo-4-roles.js` **nunca** debe ejecutarse en produccion y contiene una guarda interna que aborta inmediatamente si `NODE_ENV === 'production'`.

---

## 2. Backend Express en Render

### 2.1 Parametros del servicio en Render
* **Tipo:** Web Service
* **Root Directory:** `backend`
* **Runtime:** Node 20 LTS (`"engines": { "node": ">=20.0.0" }`)
* **Build Command:** `npm ci`
* **Start Command:** `npm start` (`node src/index.js`)
* **Health Check Path:** `/api/health`

Render inyecta automaticamente la variable `PORT` (por defecto `10000`). El modulo `backend/src/config/env.js` toma `rawEnv.PUERTO ?? rawEnv.PORT`, por lo que Express escucha en el puerto asignado por la plataforma sin configuracion extra.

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
| `FRONTEND_URL` | `https://REEMPLAZAR-PROYECTO.vercel.app` | URL canonica de Vercel sin `/` final |
| `CORS_ORIGIN` | `https://REEMPLAZAR-PROYECTO.vercel.app` | Opcional: lista separada por coma si existe dominio adicional (prohibido `*`) |
| `GROQ_API_KEY` | `REEMPLAZAR-GROQ-API-KEY` | Consumo exclusivo desde servidor |
| `GROQ_MODEL_VISION` | `qwen/qwen3.8-27b` | Extraccion estructurada desde RAM |
| `GROQ_MODEL_TEXT` | `openai/gpt-oss-120b` | Explicabilidad y auditoria textual |
| `GROQ_MODEL_SEARCH` | `openai/gpt-oss-120b` | Respaldo/busqueda |
| `BCCR_TOKEN` | `REEMPLAZAR-TOKEN-BCCR` | SDDE indicadores 317/318 |
| `BCCR_EMAIL` | `REEMPLAZAR-CORREO-BCCR` | Correo registrado en BCCR |
| `N8N_WEBHOOK_SECRET` | Secreto aleatorio `>= 32` caracteres | Compartido con Railway n8n y GitHub Secrets |
| `N8N_WF1_URL` | `https://REEMPLAZAR-N8N.up.railway.app/webhook/solon-onboarding` | URL publica de produccion de WF1 |
| `N8N_WF3_URL` | `https://REEMPLAZAR-N8N.up.railway.app/webhook/solon-baja-ley8968` | URL publica de produccion de WF3 |
| `EMAIL_API_KEY` | `REEMPLAZAR-RESEND-API-KEY` | API HTTPS puerto 443 |
| `EMAIL_FROM` | `Solon Capital <REEMPLAZAR-REMITENTE-VERIFICADO>` | Remitente verificado en Resend |

---

## 3. Frontend React + Vite en Vercel

### 3.1 Actualizar el rewrite mismo origen antes de desplegar
La sesion autenticada utiliza la cookie `__Host-sid` (`HttpOnly`, `Secure`, `SameSite=Lax`, sin atributo `Domain`). Para que el navegador la envie sin fricciones de terceros en `/api/*`, **Vercel** reescribe todas las llamadas `/api/:path*` hacia Render en [frontend/vercel.json](../../frontend/vercel.json):

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "rewrites": [
    {
      "source": "/api/:path*",
      "destination": "https://REEMPLAZAR-URL-RENDER.onrender.com/api/:path*"
    },
    {
      "source": "/(.*)",
      "destination": "/index.html"
    }
  ]
}
```

Antes de publicar en produccion real, reemplazar `https://REEMPLAZAR-URL-RENDER.onrender.com` por el dominio real asignado por Render.

### 3.2 Parametros del proyecto en Vercel
* **Root Directory:** `frontend`
* **Framework Preset:** `Vite`
* **Build Command:** `npm run build`
* **Output Directory:** `dist`
* **Variable de entorno (opcional):** `VITE_API_BASE_URL=/api`

---

## 4. Automatizacion n8n (Railway) y Cron Diario BCCR (GitHub Actions)

1. Crear el servicio Docker en **Railway** con imagen `n8nio/n8n:1.80.3` y variables basadas en [workflows-n8n/.env.example](../../workflows-n8n/.env.example), usando **Supabase Session Pooler IPv4 (`:5432`)**, `DB_POSTGRESDB_SCHEMA=n8n`, `EXECUTIONS_DATA_SAVE_ON_SUCCESS=none` y `EXECUTIONS_DATA_MAX_AGE=1`.
2. Importar y activar en la consola de n8n:
   * `01-onboarding-gobernanza.json` (`/webhook/solon-onboarding`)
   * `02-sincronizacion-bccr-alerta.json` (`/webhook/solon-bccr-diario`)
   * `03-baja-anonimizada-ley8968.json` (`/webhook/solon-baja-ley8968`)
3. En GitHub (*Settings -> Secrets and variables -> Actions*), registrar:
   * `N8N_WF2_WEBHOOK_URL` = URL de produccion de WF2 en Railway
   * `N8N_WEBHOOK_SECRET` = mismo secreto configurado en Render y n8n
4. Verificar `.github/workflows/cron-bccr-diario.yml` ejecutando un disparo manual (`workflow_dispatch`).

---

## 5. Checklist de Smoke Test Post-Despliegue

Una vez asignadas las URLs reales y completado el despliegue en vivo, validar en orden:

1. `GET https://REEMPLAZAR-PROYECTO.vercel.app/api/health` responde `HTTP 200` con conectividad PostgreSQL (`database: ok`).
2. `POST /api/auth/registro` con una cuenta temporal de prueba (`*@solon.test`), confirmando recepcion de cookie `__Host-sid` (`HttpOnly`, `Secure`, `SameSite=Lax`) y token CSRF en cabecera/respuesta.
3. Flujo de creacion de analisis crediticio + verificacion en `/api/auth/yo` tras recargar la pestana (restauracion de sesion en memoria sin `localStorage`).
4. `POST /api/cuenta` o `DELETE /api/cuenta` sobre esa cuenta temporal de prueba para validar supresion fisica Ley N.º 8968 y no dejar cuentas de prueba en produccion.
5. Disparo manual de WF2 en GitHub Actions confirmando actualizacion BCCR (`GET /api/parametros` / tipo de cambio) con cero PII en ejecuciones de n8n.
