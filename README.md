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
| **Base de Datos** | **Supabase PostgreSQL** (`esquema public` + `esquema n8n`), Session Pooler IPv4 (`:5432`), migraciones y seeders `sequelize-cli` | 15 tablas de dominio + `SequelizeMeta` (`16` tablas en `public`) en 3FN mediante 9 migraciones reversibles (`20261126000001`–`20261204000001`), restricciones `CHECK` (sin `ENUM`) e índices GIN para RAG |
| **Inteligencia Artificial** | Groq API (`groq-sdk`): `meta-llama/llama-4-scout-17b-16e-instruct`, `openai/gpt-oss-120b` (`compound-beta` para búsqueda web) | 8 agentes auditados en `bitacora_agentes_ia` más Asistente Financiero Personal; toda matemática financiera corre en código determinista |
| **Automatización y Correo** | n8n Docker (`docker.io/n8nio/n8n:1.80.3`) en **Render (Oregon US West)** + esquema `n8n` en Supabase, GitHub Actions (`cron-bccr-diario.yml`), Resend API HTTPS | 3 workflows activos (`01-onboarding-gobernanza`, `02-sincronizacion-bccr-alerta`, `03-baja-anonimizada-ley8968`) con cero PII y retención mínima (`1 h`), más envío transaccional directo desde Express |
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
* **Centro de Perfil Global, Primer Ingreso Unisex y Accesibilidad:** preferencia persistida en `preferencias_usuario` con tema claro/oscuro, 5 idiomas completos (`es`, `en`, `ja`, `pt`, `de`), 7 filtros SVG reales de daltonismo, 3 tamaños de fuente, densidad, experiencia de primer ingreso unisex con 12 máximas filosóficas de Solón de Atenas, ocultamiento del texto de rol al titular (`deudor`), Consejo Diario de Filosofía Financiera, Bóveda de Solón Canvas v3.0 (fondo fijo con reactividad focalizada en el círculo orbital) y avatar opcional (`<= 512 KB`, firma binaria verificada).
* **Orquestación sin PII y Derecho al Olvido (Ley N.º 8968):** baja definitiva atómica (`DELETE /api/cuenta`) con supresión en cascada y anonimización criptográfica SHA-256 en bitácoras y consentimientos, notificada de forma anónima a WF3 en n8n.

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
* Credenciales de prueba locales documentadas en los seeders (`*@solon.test`, exclusivamente para desarrollo local).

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
* **Despliegue Final a Producción — Versión `v1.0.0` (completado y verificado el `2026-12-07`):**
  * **Infraestructura activa HTTPS:** Frontend en **Vercel** (`https://solon-capital.vercel.app`), API Backend en **Render** (`https://solon-capital-api.onrender.com/api/health`), Base de Datos **Supabase PostgreSQL 3FN** (Session Pooler IPv4 `:5432`, `15` tablas de dominio en `public` + esquema separado `n8n`) y Orquestador **n8n `1.80.3`** en **Render** (`https://solon-capital-n8n.onrender.com/healthz`).
  * **Automatización verificada sin PII:** `3` workflows activos en n8n (`01-onboarding-gobernanza`, `02-sincronizacion-bccr-alerta` y `03-baja-anonimizada-ley8968`) y **Cron diario BCCR** en GitHub Actions (`.github/workflows/cron-bccr-diario.yml`) validado de punta a punta con respuesta `HTTP 200`.
  * **Pruebas Backend (Jest + Supertest):** `16/16` suites y `99/99` pruebas aprobadas sobre PostgreSQL real, con cobertura de ramas `>= 85%` en módulos críticos (`motorFinancieroService.js` `89.93%`, `piiMasker.js` `96.77%`, `comparadorComerciosAgent.js` `87.61%`), más pruebas de resiliencia en 4 niveles de `bccrService.js`.
  * **Pruebas Frontend (Vitest + React Testing Library):** `8/8` archivos y `51/51` pruebas aprobadas (`0` advertencias `act()`), i18n completo en `5` idiomas y compilación de producción Vite en verde (`2,262` módulos).
  * **Operación y Auditorías de Seguridad:** `4` roles institucionales con provisión de cuentas limpias de defensa mediante CLI (`npm run db:seed:defensa`) sin credenciales en el repositorio, `0` errores en `lint-backend.js`, `0` alertas en `audit-web-security.mjs` (`backend/` y `frontend/src/`) y Governance Pack verificado en verde.
