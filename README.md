# Solón Capital

Plataforma web responsiva (PC y móvil) de análisis determinista de endeudamiento y defensa financiera del consumidor en Costa Rica.

* **Autor:** Eiker Manuel Abarca Murillo (`@EikMan07`)
* **Programa académico:** FWD Costa Rica
* **Fuente de verdad técnica (`spec-anchored`):** [docs/designs/solon-capital.md](docs/designs/solon-capital.md)
* **Identidad visual (Libro de Marca v3.0):** Paleta helénica-fintech **Mar Egeo, Mármol Pentélico y Oro Ático** (`#070B14`, `#0F2942`, `#1B5E8A`, `#38BDF8`, `#C99A3B`, `#E0B44E`, `#F4F6F9`, cero tonos verde esmeralda) y tipografías `Sora`, `Inter`, `JetBrains Mono` y `Newsreader`.

---

## Despliegue en Producción (v1.0.0)

Entorno productivo verificado en vivo el `2026-12-07` sobre infraestructura HTTPS gestionada:

| Recurso | Proveedor / Ubicación | Enlace Verificado | Estado |
| :--- | :--- | :--- | :--- |
| **Aplicación Web (Frontend SPA)** | Vercel (rewrite mismo origen `/api/:path*`) | https://solon-capital.vercel.app | Operativo (`HTTP 200`) |
| **API Backend Health Check** | Render (Oregon US West) | https://solon-capital-api.onrender.com/api/health | Operativo (`200 {"status":"ok","db":"up"}`) |
| **Orquestador n8n `1.80.3` Health Check** | Render (Oregon US West, `docker.io/n8nio/n8n:1.80.3`) | https://solon-capital-n8n.onrender.com/healthz | Operativo (`200 {"status":"ok"}`) |
| **Repositorio GitHub** | GitHub (`main`, `develop`, tag `v1.0.0`) | https://github.com/EikMan07/Solon-Capital | Sincronizado |
| **Mockups Oficiales (`22` capturas)** | Documentación del repositorio (desktop y móvil) | [docs/entregables/mockups.md](docs/entregables/mockups.md) | Verificado |
| **Guía de Despliegue en Producción** | Documentación operativa (Supabase + Render + Vercel) | [docs/entregables/guia-despliegue-produccion.md](docs/entregables/guia-despliegue-produccion.md) | Actualizada (`v1.0.0`) |

> [!NOTE]
> **Arranque en frío (*cold start*) en plan gratuito de Render:** tanto el servicio de API (`solon-capital-api.onrender.com`) como el orquestador n8n (`solon-capital-n8n.onrender.com`) se suspenden tras periodos de inactividad; la primera petición HTTPS puede tardar entre **30 y 50 segundos** mientras el contenedor se reactiva.

---

## Arquitectura y Stack Tecnológico

| Capa | Tecnología Principal | Responsabilidad |
| :--- | :--- | :--- |
| **Frontend** | React 19, Vite 6, React Router 7, Framer Motion 14, Lucide React, `react-markdown`, `browser-image-compression` (**Vercel**) | Interfaz dual oscuro/claro, arquitectura `frontend-react-structure`, proxy mismo origen `/api/:path*`, sesión en memoria sin almacenamiento web, i18n en 5 idiomas y 7 filtros SVG de daltonismo |
| **Backend** | Node.js 20 LTS (CommonJS), Express 4.21, Sequelize v6.37, Zod 3.24, `bcryptjs`, `jsonwebtoken`, `helmet`, `express-rate-limit`, `multer` (**Render, Oregon US West**) | API REST desacoplada, motor financiero determinista, autenticación JWT en cookie `__Host-sid`, CSRF HMAC, RBAC de 4 roles e integración externa |
| **Base de Datos** | **Supabase PostgreSQL** (`esquema public` + `esquema n8n`), Session Pooler IPv4 (`:5432`), migraciones y seeders `sequelize-cli` | 17 tablas de dominio + `SequelizeMeta` (`18` tablas en `public`) en 3FN mediante 11 migraciones reversibles (`20261126000001`–`20261213000001`), restricciones `CHECK` (sin `ENUM`) e índices GIN para RAG |
| **Inteligencia Artificial** | Groq API (`groq-sdk`): `qwen/qwen3.8-27b` (visión), `openai/gpt-oss-120b` (texto y búsqueda web) | 8 agentes auditados en `bitacora_agentes_ia` más Asistente Financiero Personal; toda matemática financiera corre en código determinista |
| **Automatización y Correo** | n8n Docker (`docker.io/n8nio/n8n:1.80.3`) en **Render (Oregon US West)** + esquema `n8n` en Supabase, GitHub Actions (`cron-bccr-diario.yml`), **Brevo API v3 HTTPS** (respaldo Resend) | 3 workflows activos (`01-onboarding-gobernanza`, `02-sincronizacion-bccr-alerta`, `03-baja-anonimizada-ley8968`) con cero PII, validación fail-closed y retención mínima (`1 h`), más envío transaccional directo desde Express |
| **Integraciones CR** | Banco Central de Costa Rica (SDDE BCCR 317/318) y Ministerio de Hacienda (`api.hacienda.go.cr/fe/ae`) | Cotización oficial compra/venta USD con cascada de resiliencia en 4 niveles (`bccrService.js`: BCCR -> Hacienda -> `open.er-api.com` -> caché PostgreSQL `<= 72 h`) y validación tributaria por cédula jurídica con degradación `[DATO POR VALIDAR]` |

---

## Estructura del Repositorio

```text
Solon-Capital/
├── backend/                  # API Express, migraciones 3FN, modelos Sequelize, motor determinista y pruebas Jest
├── frontend/                 # SPA React 19 + Vite 6 (vistas públicas, 4 roles autenticados, i18n y accesibilidad)
├── workflows-n8n/            # Docker Compose n8n + WF1 Onboarding, WF2 Cron BCCR y WF3 Baja Ley N. 8968 (cero PII)
├── docs/
│   ├── adr/                  # ADRs aceptados (0001-modelo-y-proveedor-de-ia, 0002-que-decide-la-ia, 0003-donde-viven-los-datos)
│   ├── designs/              # Especificación arquitectónica maestra (solon-capital.md)
│   ├── entregables/          # Diagrama ER 3FN, Diccionario de Datos 3FN, Mockups oficiales y guías de entrega
│   └── gobernanza/           # Inventario de datos (Ley N. 8968) y registro de riesgos OWASP LLM / Web
├── .github/                  # Workflows de Governance Pack, cron BCCR diario y verificación automática
├── AGENTS.md                 # Reglas del proyecto y skills obligatorias (.agents/skills/)
├── CHANGELOG.md              # Registro histórico bajo Keep a Changelog
└── SECURITY.md               # Controles implementados OWASP Top 10:2025, OWASP LLM y Ley N. 8968
```

---

## Funcionalidades Implementadas

* **Control de Acceso de 4 Roles (RBAC estricto):** rutas y vistas separadas para `deudor`, `asesor_financiero`, `administrador` y `auditor_gobernanza`, con validación en servidor (`authorizeRoles`) y frontend (`PrivateRoute` / `RoleRoute`), además de pantallas dedicadas `401`, `403`, `404` y `429`.
* **Motor Financiero Determinista (`motorFinancieroService.js`):** cálculo exacto de costo total real, intereses totales, TNA y TEA mediante TIR implícita, tasas escalonadas, amortización con abonos extra y penalización anticipada (`penalizacion_anticipada_pct`), Excedente Libre Residual y los 4 tramos continuos de DTI (`<= 25.00%`, `25.01%–35.00%`, `35.01%–50.00%`, `> 50.00%`).
* **Escáner y Ciclo de Vida de Análisis de Crédito:** extracción de etiquetas en memoria RAM (`0 s` de persistencia en disco/BD), recalibración determinista con preservación de tasa implícita, edición completa (`PATCH /api/analisis/:id`) con limpieza selectiva de simulaciones/comparaciones y eliminación segura (`DELETE /api/analisis/:id`) con confirmación orbital y revocación auditada en `consentimientos_legales`.
* **Comparador de Comercios Anti-SSRF y Fail-Closed (`Agente 3`):** extracción literal de URLs desde `executed_tools`, verificación HTTP en vivo con resolución DNS anti-SSRF, bloqueo de listados genéricos y buscadores (`esUrlListadoGenerico`, `detectarHtmlListadoGenerico`), taxonomía de Costa Rica y filtro fail-closed por categoría evitando cruces por marca compartida ni accesorios, respaldado por 12 fichas individuales (PDP) reales verificadas en `catalogo_precios_referenciales`.
* **Asistente Financiero Personal y Consejero Legal RAG (`Agente 5`):** contexto financiero en tiempo real respetando monedas `CRC`/`USD` y deudas activas, simulaciones interactivas de capacidad de pago y búsqueda legal en 2 pasos sobre `documentos_rag` (FTS en español con índice GIN) en modo fail-closed sin inventar citas.
* **Gestión de Deudas y Panel por Moneda:** registro, edición, pagos de abono con avance sobre `saldo_inicial`, archivado automático al liquidar saldo, buscador y filtros en tiempo real, y visualización inteligente de cuotas según la moneda real de las obligaciones vigentes.
* **Centro de Perfil Global, Primer Ingreso y Accesibilidad:** preferencia persistida en `preferencias_usuario` con tema claro/oscuro, `1,292` claves i18n en paridad en `5` idiomas (`es`, `en`, `ja`, `pt`, `de`), `7` filtros SVG reales de daltonismo, `3` tamaños de fuente, densidad, Pantalla Ceremonial de Primer Ingreso con busto real de Solón de Atenas y `12` máximas filosóficas, sección editorial «Historia y legado de Solón» en portada con superficie sólida opaca, esqueletos aeroespaciales, ocultamiento del texto de rol al titular (`deudor`), Consejo Diario de Filosofía Financiera, Bóveda de Solón Canvas v3.0 y avatar opcional (`<= 512 KB`, firma binaria verificada).
* **Orquestación sin PII y Derecho al Olvido (Ley N.º 8968):** baja definitiva atómica (`DELETE /api/cuenta`) habilitada en el centro global `/perfil` para los 4 roles (con protección `HTTP 409` al último administrador activo), supresión en cascada y anonimización criptográfica SHA-256 en bitácoras y consentimientos notificada de forma anónima con trazabilidad en vivo a WF3 en n8n, además de aviso legal ampliado (`LegalPage.jsx`) en 5 secciones bajo la Ley N.º 8968 y límites de IA.
* **Recuperación de Contraseña sin Enumeración y Correos Ejecutivos v3.0 (Brevo API v3):** flujo completo `/api/auth/olvide-password` y `/api/auth/restablecer-password` (`/recuperar-password` y `/restablecer-password`) con hash SHA-256 en `tokens_recuperacion_password`, vigencia de 30 minutos de un solo uso, respuesta neutra anti-enumeración, incremento de `token_version` y plantillas HTML ejecutivas v3.0 enviadas vía HTTPS mediante Brevo API v3.
* **Acceso OAuth 2.0 + PKCE `S256` con Google y GitHub:** inicio de sesión y alta directa bajo mismo origen mediante cookie `HttpOnly` firmada (`__Host-oauth_tx`/`oauth_tx`), intercambio con `AbortController` (`8000 ms`), exigencia de correo verificado en el proveedor, vínculo en tabla 3FN `identidades_oauth` sin almacenar avatares de terceros y soporte de baja definitiva Ley N.º 8968 para cuentas sin contraseña local.

---

## Guía de Instalación y Ejecución Local

### Requisitos Previos
* Node.js 20 LTS o superior y npm
* PostgreSQL 15+ local (bases de datos `solon_capital_dev` y `solon_capital_test`)
* Opcional para flujos asíncronos: Docker Desktop / Docker Compose (`workflows-n8n/`)

### 1. Configurar Backend y Base de Datos

```bash
cd backend
npm install
cp .env.example .env
# Completar DATABASE_URL, DATABASE_URL_TEST, JWT_SECRET, CSRF_SECRET y llaves de API reales en backend/.env
npm run db:migrate
npm run db:seed
npm run dev
```

* API local disponible en `http://localhost:5000` (health check en `GET /api/health`).
* La contraseña del seeder de prueba (`20261126000004-usuarios-demo-4-roles.js`) se inyecta exclusivamente mediante `DEMO_USERS_PASSWORD` en `backend/.env` local (nunca en producción ni en el repositorio).

### Variables de Entorno

Lista completa de variables requeridas por capa (sin exponer valores reales):

| Capa | Variable | Propósito | Obligatoria |
| :--- | :--- | :--- | :---: |
| **Backend** | `PUERTO` / `PORT`, `NODE_ENV` | Puerto HTTP local o inyectado por Render (`development`, `test`, `production`) | Sí |
| **Backend** | `DATABASE_URL`, `DATABASE_URL_TEST` | Conexión PostgreSQL (en nube: Supabase Session Pooler IPv4 `:5432`) | Sí |
| **Backend** | `JWT_SECRET`, `CSRF_SECRET` | Claves criptográficas aleatorias (`>= 32` caracteres) para sesión y CSRF HMAC | Sí |
| **Backend** | `JWT_ISSUER`, `JWT_AUDIENCE`, `JWT_EXPIRES_IN` | Emisor (`solon-capital`), audiencia (`solon-capital-web`) y expiración deslizante (`25m`) | Sí |
| **Backend** | `COOKIE_SECURE`, `COOKIE_SAMESITE`, `TRUST_PROXY_HOPS` | Endurecimiento de cookie `__Host-sid` (`true`, `lax`, `2` en Render) | Sí |
| **Backend** | `FRONTEND_URL`, `CORS_ORIGIN` | Origen canónico de Vercel y lista opcional sin comodín (`*`) | Sí |
| **Backend** | `GROQ_API_KEY`, `GROQ_MODEL_VISION`, `GROQ_MODEL_TEXT`, `GROQ_MODEL_SEARCH` | Credencial de Groq Cloud y modelos (`qwen/qwen3.8-27b` y `openai/gpt-oss-120b`) | Sí |
| **Backend** | `BCCR_TOKEN`, `BCCR_EMAIL` | Credenciales para indicadores SDDE `317`/`318` del BCCR | Sí |
| **Backend** | `N8N_WEBHOOK_SECRET`, `N8N_WF1_URL`, `N8N_WF3_URL` | Secreto compartido fail-closed y webhooks `WF1`/`WF3` en Render n8n | Sí |
| **Backend** | `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, `BREVO_SENDER_NAME` | Proveedor principal HTTPS Brevo API v3 (`https://api.brevo.com/v3/smtp/email`) | Recomendado |
| **Backend** | `RESEND_API_KEY`, `EMAIL_API_KEY`, `EMAIL_FROM` | Respaldo opcional HTTPS de Resend API y remitente | Opcional |
| **Backend** | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | Credenciales opcionales para acceso OAuth 2.0 + PKCE `S256` mediante Google y GitHub | Opcional |
| **Backend** | `DEMO_USERS_PASSWORD` | Contraseña local (`>= 8` caracteres) para el seeder demo de desarrollo | Solo local |
| **Frontend** | `VITE_API_BASE_URL` | Ruta base del cliente API (`/api` tras proxy local/Vercel) | Opcional |
| **n8n** | `N8N_HOST`, `N8N_PORT`, `N8N_PROTOCOL`, `WEBHOOK_URL`, `N8N_ENCRYPTION_KEY`, `GENERIC_TIMEZONE` | Arranque de n8n `1.80.3` y cifrado de configuración | Sí |
| **n8n** | `DB_TYPE`, `DB_POSTGRESDB_HOST`, `DB_POSTGRESDB_PORT`, `DB_POSTGRESDB_DATABASE`, `DB_POSTGRESDB_USER`, `DB_POSTGRESDB_PASSWORD`, `DB_POSTGRESDB_SCHEMA`, `DB_POSTGRESDB_SSL_ENABLED` | Persistencia aislada de n8n en esquema `n8n` (Supabase Session Pooler `:5432`) | Sí |
| **n8n** | `EXECUTIONS_DATA_SAVE_ON_SUCCESS`, `EXECUTIONS_DATA_SAVE_ON_ERROR`, `EXECUTIONS_DATA_PRUNE`, `EXECUTIONS_DATA_MAX_AGE`, `N8N_BLOCK_ENV_ACCESS_IN_NODE`, `BACKEND_URL`, `N8N_WEBHOOK_SECRET` | Retención cero en éxito (`1 h` en error) y enlace seguro con Backend API | Sí |

### 2. Configurar Frontend

```bash
cd frontend
npm install
npm run dev
```

* Interfaz local disponible en `http://localhost:5173` (con proxy local `/api` configurado en `vite.config.js`).

### 3. Configurar Workflows n8n (Opcional en Local)

Consultar [workflows-n8n/README.md](workflows-n8n/README.md) para levantar `docker compose up -d` en el puerto `5678`, crear el esquema `n8n` en PostgreSQL e importar los archivos `01-onboarding-gobernanza.json`, `02-sincronizacion-bccr-alerta.json` y `03-baja-anonimizada-ley8968.json`.

---

## Pruebas, Cobertura y Auditorías

```bash
# Governance Pack (ADRs, inventario Ley N. 8968, riesgos y reglas)
node .github/governance-pack/verificar-pack.mjs

# Suite Jest + Supertest con cobertura (>= 85% ramas en módulos críticos)
cd backend && npm test -- --coverage

# Suite Vitest + React Testing Library Frontend
cd ../frontend && npm run test:coverage

# Compilación de producción Frontend
npm run build

# Auditorías estáticas de arquitectura BD y seguridad OWASP Top 10
cd .. && node .agents/skills/backend-postgres-guardian/scripts/lint-backend.js backend
node .agents/skills/seguridad-web-express/scripts/audit-web-security.mjs backend
node .agents/skills/seguridad-web-express/scripts/audit-web-security.mjs frontend/src
```

---

## Documentación de Entregables

* **Anteproyecto Académico Completo (Markdown y PDF):** [docs/entregables/anteproyecto-solon-capital.md](docs/entregables/anteproyecto-solon-capital.md) y [docs/entregables/anteproyecto-solon-capital.pdf](docs/entregables/anteproyecto-solon-capital.pdf)
* **Libro de Marca v3.0 (HEX, RGB, CMYK y tipografía):** [docs/entregables/libro-de-marca-v3.md](docs/entregables/libro-de-marca-v3.md)
* **Cronograma del Proyecto (Hitos 3, 9 y 15 de diciembre):** [docs/entregables/cronograma-proyecto.md](docs/entregables/cronograma-proyecto.md)
* **Documentación de los 8 Agentes IA e Integraciones Externas:** [docs/entregables/documentacion-agentes-y-apis.md](docs/entregables/documentacion-agentes-y-apis.md)
* **Diagrama Entidad-Relación (DER 3FN):** [docs/entregables/diagrama-er.md](docs/entregables/diagrama-er.md)
* **Diccionario de Datos 3FN:** [docs/entregables/diccionario-de-datos-3fn.md](docs/entregables/diccionario-de-datos-3fn.md)
* **Mockups Oficiales de Escritorio y Móvil (`22` capturas):** [docs/entregables/mockups.md](docs/entregables/mockups.md) y visor interactivo en [docs/entregables/mockups/galeria-mockups.html](docs/entregables/mockups/galeria-mockups.html)
* **Guía de Despliegue en Producción (Supabase + Render API/n8n + Vercel + GitHub Actions):** [docs/entregables/guia-despliegue-produccion.md](docs/entregables/guia-despliegue-produccion.md)

---

## Estado de Entregas (Hitos FWD Costa Rica)

* **Primer Avance y Endurecimiento Arquitectónico (completado y verificado):**
  * Governance Pack completo (`AGENTS.md`, `ADRs 0001–0003`, inventario de datos Ley N.º 8968 y registro de riesgos OWASP LLM / Web).
  * Base de datos PostgreSQL 3FN en `9` migraciones reversibles (`15` tablas de dominio + `SequelizeMeta`) y seeders con `12` PDPs reales de Costa Rica (`db:migrate:prod` y `db:seed:prod`).
  * `22` mockups oficiales desktop y móvil documentados en [docs/entregables/mockups.md](docs/entregables/mockups.md) junto con DER 3FN y Diccionario de Datos 3FN.
* **Despliegue Final y Cierre Pre-Defensa (Bloques 1–3 y Pulido Editorial) — Versión `v1.1.0` (verificado el `2026-12-08`):**
  * **Infraestructura activa HTTPS:** Frontend en **Vercel** (`https://solon-capital.vercel.app`), API Backend en **Render** (`https://solon-capital-api.onrender.com/api/health`), Base de Datos **Supabase PostgreSQL 3FN** (Session Pooler IPv4 `:5432`, `16` tablas de dominio + `SequelizeMeta` en `public` mediante `10` migraciones reversibles + esquema separado `n8n`) y Orquestador **n8n `1.80.3`** en **Render** (`https://solon-capital-n8n.onrender.com/healthz`).
  * **Automatización, Trazabilidad y Correo Transaccional v3.0:** `3` workflows activos en n8n (`01-onboarding-gobernanza`, `02-sincronizacion-bccr-alerta` y `03-baja-anonimizada-ley8968`) con trazabilidad en vivo y validación fail-closed `notEmpty` + `and` sobre `$env.N8N_WEBHOOK_SECRET`, **Cron diario BCCR** en GitHub Actions (`.github/workflows/cron-bccr-diario.yml`) y proveedor principal **Brevo API v3 HTTPS** (`emailService.js`, respaldo Resend) con correos ejecutivos v3.0.
  * **Pruebas Backend (Jest + Supertest):** `21/21` suites (`127/127` pruebas aprobadas en total, incluidas `12/12` suites unitarias con `83/83` pruebas) y **`0` advertencias de *open handles*** (`--detectOpenHandles`), cobertura de ramas `>= 85%` en módulos críticos (`motorFinancieroService.js` `89.93%`, `piiMasker.js` `96.77%`, `comparadorComerciosAgent.js` `87.61%`), más cobertura completa de `adminService.js` (`100%` stmts / `96.15%` ramas), `haciendaService.js` (`98.61%` stmts / `92%` ramas), `extractorEtiquetasAgent.js` (`100%` stmts / `85.71%` ramas), `reportesEjecutivosAgent.js` (`100%`), `bccrService.js` y `emailService.js`.
  * **Pruebas Frontend (Vitest + React Testing Library):** `10/10` archivos y `59/59` pruebas aprobadas (`0` advertencias `act()`), totalizando **`186` pruebas automatizadas** en el repositorio, con paridad i18n de **`1,292` claves** en `5` idiomas (`es`, `en`, `ja`, `pt`, `de`), Pantalla Ceremonial de Primer Ingreso, sección editorial «Historia y legado de Solón» con superficie sólida dual en portada, esqueletos aeroespaciales y compilación de producción Vite en verde (`2,271` módulos).
  * **Operación y Auditorías de Seguridad:** `4` roles institucionales con provisión de cuentas limpias de defensa mediante CLI (`npm run db:seed:defensa`) y `DEMO_USERS_PASSWORD` desacoplada para desarrollo, `0` errores en `lint-backend.js`, `0` alertas en `audit-web-security.mjs` (`backend/` y `frontend/src/`) y Governance Pack verificado en verde (`11` ítems de datos).
