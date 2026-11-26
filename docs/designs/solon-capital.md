# Solón Capital

*   **Author:** Eiker Manuel Abarca Murillo (@EikMan07)
*   **Status:** Proposed
*   **Date:** 2026-11-25

--------------------------------------------------------------------------------

## Overview

Solón Capital es una página web responsiva para navegadores modernos de escritorio (PC) y móvil (compatibles con HTML5 y captura de cámara), enfocada en el análisis de endeudamiento y la defensa financiera del consumidor en Costa Rica. Una persona puede subir una cotización o fotografiar una etiqueta de crédito para conocer, mediante cálculo determinista en código, el costo total real, los intereses acumulados, la Tasa Interna de Retorno (TIR) implícita cuando el comercio omite la tasa, el impacto de tasas escalonadas, escenarios de abonos extra a capital, su tramo de relación deuda-ingreso (**DTI**, *Debt-to-Income*) en cuatro niveles y su **Excedente Libre Residual** en colones (CRC) o dólares (USD).

El proyecto es una entrega individual (1 desarrollador full-stack) para el programa académico **FWD Costa Rica** con dos fechas fijas: **jueves 3 de diciembre de 2026** (Hito 1: gobernanza, documentación académica, base de datos PostgreSQL en Tercera Forma Normal [3FN] y backend núcleo) y **miércoles 9 de diciembre de 2026** (Hito 2: 8 agentes de IA sobre Groq API, 3 workflows en n8n sin PII, frontend React responsivo para 4 roles, pruebas Jest y despliegue público HTTPS).

## The Problem

En Costa Rica, comercios minoristas de electrodomésticos, muebles y tecnología, junto con entidades financieras, comercializan créditos destacando cuotas semanales, quincenales o mensuales bajas mientras omiten el costo total a pagar, el interés compuesto, los sobreprecios frente al valor de contado en otros comercios y las tasas escalonadas (tasas promocionales iniciales que aumentan posteriormente, por ejemplo a 36%–40% anual). Sectores asalariados, incluido el sector docente, enfrentan sobreendeudamiento agravado por deudas en dólares expuestas al tipo de cambio.

Las alternativas actuales fallan en el momento de decisión:

*   Las hojas de cálculo y calculadoras bancarias exigen dominio de fórmulas financieras, conocer una tasa que la etiqueta física suele omitir y transcribir todos los campos manualmente.
*   Buscar precios manualmente no cuantifica la diferencia frente al costo financiero total del crédito ni verifica el estado tributario del emisor ante el Ministerio de Hacienda.
*   Los modelos de lenguaje (LLM) de uso general sin motor matemático determinista ni verificación de URL pueden cometer errores aritméticos, fabricar enlaces comerciales inexistentes y no incorporan controles de cumplimiento para la **Ley N.º 8968** (Ley de Protección de la Persona frente al Tratamiento de sus Datos Personales de Costa Rica), el **NIST AI RMF** (*AI Risk Management Framework*) ni **OWASP Top 10 LLM**.

Solón Capital separa de forma explícita las responsabilidades de código e IA: toda la aritmética financiera se ejecuta en código determinista, mientras los modelos de Groq (`groq-sdk`) extraen datos, explican cifras, auditan cláusulas textuales, comparan precios verificados y responden consultas normativas sin emitir puntajes ni decisiones crediticias vinculantes. El sistema segrega 4 roles (Deudor, Asesor Financiero con consentimiento explícito revocable, Administrador y Auditor de Gobernanza) y automatiza tareas secundarias en n8n sin transferir datos personales (PII).

## Goals

*   **Cálculo determinista de deuda y capacidad de pago**: Calcular en código el costo total real, intereses totales, despeje numérico de TIR implícita (reportando Tasa Nominal Anual [TNA] y Tasa Efectiva Anual [TEA]), proyección de tasas escalonadas, ahorro por abonos extra a capital, clasificación en 4 tramos de DTI (`<= 25.00%` Saludable, `> 25.00% y <= 35.00%` Precaución, `> 35.00% y <= 50.00%` Riesgo Alto, `> 50.00%` Sobreendeudamiento Crítico) y **Excedente Libre Residual** en CRC o USD con el tipo de cambio del **Banco Central de Costa Rica (BCCR)**.
*   **Extracción asistida sin datos fabricados**: Comprimir fotografías en el navegador (`<= 1024px`, `< 1 MB` JPEG), exigir confirmación humana ante campos esenciales faltantes o de baja confianza (`[DATO POR VALIDAR]`), descartar la imagen en memoria al terminar la solicitud sin persistirla y ofrecer respaldo de ingreso manual si Groq falla o responde HTTP `429`.
*   **Comparación verificable y validación tributaria con degradación controlada**: Mostrar precios alternativos de contado solo cuando provengan de URLs `https://` presentes en los resultados de herramienta (`executed_tools`) de Groq o del catálogo referencial SQL; consultar al Ministerio de Hacienda con caché previo y degradar sin bloquear el análisis ante fallos o timeouts (`> 4 s`), reservando `[DATO POR VALIDAR]` a los tres casos definidos en el Plan Técnico.
*   **Cuatro roles segregados, 8 agentes auditados y 3 workflows en n8n sin PII**: Aplicar autenticación con `bcryptjs` + JWT en cookie `HttpOnly` con revocación en servidor (`token_version`) y autorización en servidor y frontend para los 4 roles; auditar los 8 agentes en `bitacora_agentes_ia` y ejecutar los 3 workflows de n8n con cero PII.
*   **Gobernanza formal (Gate 0) y cumplimiento de la Ley N.º 8968**: Completar el **Governance Pack** ya inicializado en la raíz (`gustmach-star/governance-pack-template`: [AGENTS.md](../../AGENTS.md), ADRs [0001](../adr/0001-modelo-y-proveedor-de-ia.md)–[0003](../adr/0003-donde-viven-los-datos.md), [inventario-de-datos.md](../gobernanza/inventario-de-datos.md), [registro-de-riesgos.md](../gobernanza/registro-de-riesgos.md) y `.github/PULL_REQUEST_TEMPLATE.md`) antes de codificar, declarar las skills activas en `.agents/skills/` y ejecutar bajas de cuenta atómicas (borrado físico en `usuarios` + anonimización irreversible de bitácoras).
*   **Cumplimiento puntual de los dos hitos individuales**:
    *   *Hito 1 (3 de diciembre de 2026)*: Gate 0 de Gobernanza, fuentes de entregables académicos (Anteproyecto con Requerimientos Funcionales/No Funcionales [RF/RNF] e Historias de Usuario [HU], Libro de Marca, mockups escritorio/móvil, Diagrama Entidad-Relación [DER] y diccionario 3FN), esquema PostgreSQL de 14 tablas en 4 migraciones con seeders y backend Express núcleo (auth, RBAC, BCCR, Hacienda, motor financiero + pruebas unitarias y Agentes 1 y 6).
    *   *Hito 2 (9 de diciembre de 2026)*: Los 8 agentes operativos, 3 workflows en n8n operativos y exportados en JSON, frontend React responsivo (~12 páginas totales / 9 vistas autenticadas), suite Jest + Supertest (`npm test`), Plan de Producción de 18 apartados y despliegue público HTTPS.

## Non-Goals

*   **Conexión bancaria directa**: Sin Open Banking, lectura de cuentas bancarias ni acceso automático a correos personales del usuario.
*   **Web scraping headless**: Sin Puppeteer, Playwright ni raspado HTML contra sitios de comercios.
*   **Aplicaciones móviles nativas**: Sin compilación para App Store o Google Play; la entrega es una página web responsiva compatible con navegadores modernos de escritorio y móvil (`capture="environment"`).
*   **Intermediación, puntuación crediticia o pagos**: Sin puntajes de crédito vinculantes, colocación de préstamos, consultas a burós ni pasarelas de pago.
*   **Soporte multi-idioma o multi-país**: Interfaz, corpus documental y APIs estatales limitados a español y Costa Rica.
*   **Comunicación en tiempo real y CMS editorial RAG**: Sin chat por WebSockets con asesores y sin interfaz CRUD visual de documentos RAG en v1 (las 15–20 fichas se gestionan mediante seeder versionado).
*   **Edición interactiva de imágenes y contratos extensos**: Sin herramienta de recorte/censura manual en `<canvas>` y sin procesamiento de contratos PDF de múltiples páginas (entrada limitada a 1 imagen `<= 1 MB` o fragmentos textuales de hasta `4,000` caracteres).

## Open Questions

Ninguna pregunta abierta. Las decisiones operativas, proveedores concretos de despliegue (Vercel, Render, Neon, Railway, Resend HTTPS y GitHub Actions) y reglas matemáticas quedan especificadas en la sección `Technical Plan (Architecture)`.

## Critical User Journeys (CUJs)

### CUJ 1: Registro, escaneo de etiqueta/cotización y diagnóstico determinista (incluye WF1 y Agente 2)

*   **Given**: Un visitante nuevo se registra como `deudor` aceptando Términos y Política de Privacidad (Express persiste usuario + consentimiento en una transacción SQL, envía el correo de bienvenida vía API HTTPS de Resend y notifica un payload anonimizado al Workflow 1 de n8n), y completa su ingreso neto mensual, gastos fijos y deudas actuales en CRC o USD. Existe al menos un tipo de cambio válido en `tipos_cambio`.
*   **When**: El usuario sube un archivo desde PC o toma una foto desde móvil marcando la casilla obligatoria de privacidad (sin nombre, cédula ni teléfono visibles), pulsa analizar, revisa los campos extraídos y opcionalmente pega cláusulas contractuales (`<= 4,000` caracteres).
*   **Then**:
    1.  El navegador comprime la foto (`<= 1024px`, `< 1 MB` JPEG) con `browser-image-compression` antes de enviarla a `POST /api/analisis/escanear`.
    2.  El Agente 1 extrae campos financieros en JSON con nivel de confianza (`alta`, `media`, `baja`) tratando el contenido como dato no confiable (OWASP LLM01) y descarta la imagen en memoria al terminar la solicitud. Si Groq falla o devuelve HTTP `429`, la interfaz habilita el formulario manual.
    3.  Los campos con confianza `baja` se muestran marcados como `[DATO POR VALIDAR]`. El usuario debe confirmar o completar los cuatro campos esenciales no despejables (`precio_contado`, `cuota`, `periodicidad`, `plazo_meses`; `prima` toma `0.00` por defecto). Si falta solo `tasa_anual_nominal`, el motor determinista despeja la TIR implícita etiquetada como `"Tasa implícita calculada"`.
    4.  `POST /api/analisis/calcular` ejecuta el motor determinista (`< 200 ms`), consulta el estado tributario en caché de `comercios_conocidos` (TTL 7 días) o en vivo en Hacienda (timeout `4 s`; si falla o falta cédula jurídica, marca `[DATO POR VALIDAR]`) y persiste el análisis con su tramo DTI, Excedente Libre Residual y bandera `deficit_flujo`.
    5.  En paralelo tras guardar el análisis, el frontend invoca `POST /api/analisis/:id/resumen-salud` (Agente 6, con plantilla determinista de respaldo si Groq falla). Si el usuario pega cláusulas en el detalle, `POST /api/analisis/:id/auditar-clausulas` (Agente 2) devuelve un JSON estructurado señalando penalizaciones por pago anticipado o tasas escalonadas sin emitir dictamen legal vinculante.

### CUJ 2: Comparación de precios de contado verificados y simulación de abono extra a capital

*   **Given**: Un `deudor` dispone de un análisis calculado para un producto específico.
*   **When**: Solicita comparar precios de contado y luego simula un abono extra mensual a capital.
*   **Then**:
    1.  `POST /api/analisis/:id/comparar-precios` (Agente 3) consulta `compound-beta` y conserva únicamente resultados cuya URL `https://` aparezca literalmente en los metadatos `executed_tools` devueltos por Groq. Si no hay resultados verificados o falla la API, consulta `catalogo_precios_referenciales` marcando `[DATO POR VALIDAR]` cualquier registro con más de 30 días desde `verificado_en`.
    2.  `POST /api/analisis/:id/simular-amortizacion` recalcula en el motor determinista los `meses_reducidos` e `intereses_ahorrados` exactos y el Agente 4 redacta recomendaciones concretas sin alterar cifras.

### CUJ 3: Solicitud voluntaria (opt-in) de revisión por Asesor Financiero y revocación

*   **Given**: Un `deudor` obtiene un diagnóstico en el tramo **Sobreendeudamiento Crítico** (`DTI > 50.00%`).
*   **When**: El usuario acepta explícitamente solicitar acompañamiento confidencial; un `asesor_financiero` revisa el caso y registra una recomendación; el deudor consulta esa recomendación y luego revoca el permiso.
*   **Then**:
    1.  Sin consentimiento activo (`tipo = 'acompanamiento_asesor'`, `otorgado = true`, `revocado_en IS NULL`), ningún `asesor_financiero` ve el caso (`403`/`404`).
    2.  Al aceptar, Express crea el consentimiento y el registro en `casos_asesoria`; el asesor publica una recomendación asíncrona consultable por el deudor en `GET /api/asesoria/casos`.
    3.  Al revocar (`POST /api/asesoria/casos/:id/revocar`), el caso pasa a `revocado_usuario` y el asesor pierde acceso en la siguiente petición.

### CUJ 4: Consulta educativa con RAG en PostgreSQL

*   **Given**: La tabla `documentos_rag` contiene 15–20 fichas normativas y financieras de Costa Rica (Ley N.º 7472, Ley N.º 8968, amortización y tasas escalonadas) pobladas vía seeder e indexadas con `TSVECTOR` en español.
*   **When**: Un `deudor` envía una pregunta a `POST /api/rag/consultar`.
*   **Then**:
    1.  PostgreSQL busca hasta 3 fragmentos en dos pasos (`websearch_to_tsquery` y, si devuelve 0 filas, fallback `OR` ordenado por `ts_rank_cd`).
    2.  Si se recuperan fragmentos, el Agente 5 responde citando código y título exactos de cada ficha. Si ambos pasos devuelven 0 filas, responde en modo *fail-closed* informando que el corpus no cubre la consulta sin inventar normativa.

### CUJ 5: Sincronización diaria del BCCR y alerta cambiaria (WF2 sin PII)

*   **Given**: Existen usuarios con deudas activas en USD y GitHub Actions dispara diariamente a las `8:00 a. m. CST (UTC-6)` (`14:00 UTC`) el webhook del Workflow 2 en n8n.
*   **When**: WF2 invoca `POST /api/webhooks/n8n/sincronizar-bccr` (autenticado con `X-N8N-Secret`).
*   **Then**:
    1.  Express consulta los indicadores `317` (compra) y `318` (venta) del BCCR (timeout `4 s`) y hace `UPSERT` en `tipos_cambio` usando la fecha en zona `America/Costa_Rica`.
    2.  Si la variación diaria supera `parametros_sistema.variacion_cambiaria_alerta_pct`, Express envía las alertas por correo directamente a los deudores con deuda USD vía API HTTPS de Resend y devuelve a n8n únicamente conteos anonimizados (`{ fecha, compra_usd, venta_usd, variacion_pct, alertas_enviadas }`).
    3.  Si el BCCR falla, se conserva el último registro válido y, cuando su antigüedad supere `72 horas calendario`, los análisis lo etiquetan como `[DATO POR VALIDAR]` con su fecha oficial.

### CUJ 6: Baja definitiva de cuenta, anonimización y auditoría Ley N.º 8968 (WF3)

*   **Given**: Un `deudor` autenticado tiene análisis, consentimientos y registros en `bitacora_agentes_ia`.
*   **When**: Solicita la baja definitiva (`DELETE /api/cuenta`) confirmando su contraseña actual; luego un `auditor_gobernanza` revisa cumplimiento y ejecuta el Agente 8.
*   **Then**:
    1.  Express valida la contraseña con `bcryptjs`, guarda temporalmente el correo en memoria RAM del request y ejecuta una transacción ACID en PostgreSQL: actualiza `bitacora_agentes_ia` y `consentimientos_legales` (`usuario_id = NULL`, `hash_usuario_anonimo = hash`), inserta una nueva fila en `solicitudes_eliminacion` (sin columna `usuario_id`, estado inicial `'completada'`) y ejecuta `DELETE FROM usuarios WHERE id = ...` (activando `CASCADE` sobre deudas, análisis, simulaciones, comparaciones y casos de asesoría).
    2.  Tras el `COMMIT`, Express intenta enviar el correo de confirmación de baja vía API HTTPS de Resend usando la variable en RAM (timeout `4 s`; si falla, actualiza `solicitudes_eliminacion.estado = 'completada_sin_correo'` sin revertir la baja), limpia la variable en memoria y elimina la cookie de sesión.
    3.  Cualquier petición posterior con ese JWT recibe `401 Unauthorized` al no existir la fila en `usuarios`.
    4.  Express invoca el Workflow 3 de n8n enviando únicamente `{ solicitud_id, hash_anonimo, fecha_baja }` (cero PII) y marca `webhook_n8n_enviado = true` si responde HTTP `2xx` (con 1 reintento inline de `2 s`).
    5.  El `auditor_gobernanza` consulta métricas anonimizadas (`GET`) y genera el reporte del Agente 8 (`POST /api/auditoria/reporte-cumplimiento`, solo lectura sobre datos de negocio).

### CUJ 7: Administración de roles, parámetros, sincronización BCCR manual y reporte ejecutivo

*   **Given**: Un `administrador` autenticado accede a su panel.
*   **When**: Cambia el rol de otro usuario, actualiza `variacion_cambiaria_alerta_pct`, ejecuta sincronización manual del BCCR o solicita el reporte ejecutivo del Agente 7.
*   **Then**:
    1.  Express impide degradar o eliminar al último `administrador` activo del sistema (`409 Conflict`), e incrementa `token_version` del usuario modificado para revocar sesiones previas con el rol antiguo.
    2.  El Agente 7 procesa únicamente agregados SQL anonimizados y genera el resumen ejecutivo sin exponer perfiles individuales.

--------------------------------------------------------------------------------

## Technical Plan (Architecture)

### 1. Topología del Sistema y Proveedores Cerrados

Para eliminar decisiones abiertas de infraestructura, cada componente queda asignado a un único proveedor concreto con HTTPS público:

| Componente | Proveedor Fijado | Configuración Clave |
| :--- | :--- | :--- |
| Frontend Web (PC y móvil) | **Vercel** | React + Vite, rewrite `/api/:path*` hacia Render (`vercel.json`) y `server.proxy` local en `vite.config.js`. |
| Backend API | **Render** | Node.js 20 LTS (CommonJS) + Express, `TRUST_PROXY_HOPS=2`, endpoint `GET /api/health` con ping periódico anti-reposo durante evaluación. |
| Base de Datos SQL (3FN) | **Neon** | PostgreSQL administrado con SSL obligatorio en producción; esquema `public` para la app y esquema `n8n` para persistencia de n8n. |
| Orquestación Asíncrona | **Railway** | Contenedor Docker oficial de n8n conectado al esquema `n8n` en Neon + `N8N_ENCRYPTION_KEY`, `EXECUTIONS_DATA_SAVE_ON_SUCCESS=none` y `EXECUTIONS_DATA_PRUNE=true` (`1 h`). |
| Proveedor de IA (8 Agentes) | **Groq API** | `groq-sdk` solo desde servidor (`GROQ_API_KEY`) con IDs externalizados en variables de entorno. |
| Correo Transaccional | **Resend (API HTTPS 443)** | Invocado únicamente desde `emailService.js` mediante `fetch()` nativo (`EMAIL_API_KEY`, `EMAIL_FROM`), evitando bloqueo de puertos SMTP en PaaS. |
| Cron Diario BCCR | **GitHub Actions** | `.github/workflows/cron-bccr-diario.yml` a las `14:00 UTC` (`8:00 a. m. CST (UTC-6)`), autenticando contra WF2 con `X-N8N-Secret`. |

```text
+-----------------------------------------------------------------------+
|  Navegador PC / Móvil — React + Vite (Vercel HTTPS)                   |
|  - browser-image-compression (<= 1024px, < 1 MB JPEG) + checkbox PII  |
|  - AuthContext solo en memoria + temporizador inactividad 25 min      |
|  - apiClient (credentials: 'include', X-CSRF-Token, manejo 401)       |
+-----------------------------------+-----------------------------------+
                                    | HTTPS mismo origen (/api/* via Vercel Rewrite)
                                    v
+-----------------------------------------------------------------------+
|  Backend Node.js 20 + Express (Render HTTPS, TRUST_PROXY_HOPS=2)      |
|  1. helmet -> cors(credentials) -> compression -> cookieParser        |
|  2. loggerMiddleware(sin PII) -> rateLimit(IP) -> GET /api/health     |
|  3. express.json(100kb) -> /api/webhooks/n8n/* (X-N8N-Secret)         |
|  4. verificarOrigen -> /api/auth/{login,registro} (rateLimit auth)    |
|  5. authMiddleware (JWT + BD + token_version + 8h cap + sliding 25m)  |
|  6. verificarCsrf (src/middlewares/csrf.js) -> rateLimit(usuario.id)  |
|  7. authorizeRoles -> validar(Zod) -> Controllers -> Services         |
|  8. 404 NotFoundError -> errorHandler(err, req, res, next)            |
+------+--------------------+---------------------+---------------------+
       |                    |                     |
       | SQL (3FN + GIN)    | HTTPS (GROQ_API_KEY)| HTTPS (timeout 4 s)
       v                    v                     v
+--------------+   +--------------------+   +---------------------------+
| PostgreSQL   |   | Groq API (groq-sdk)|   | Integraciones Externas    |
| (Neon)       |   | - llama-4-scout    |   | - Hacienda (fe/ae, TTL 7d)|
| 14 tablas    |   | - llama-3.3-70b    |   | - BCCR (317/318, UPSERT)  |
| 4 migraciones|   | - compound-beta    |   | - Resend API (HTTPS 443)  |
+--------------+   +--------------------+   | - n8n Railway (0 PII)     |
                                            +---------------------------+
```

**Proxy mismo origen y doble proxy (`Vercel -> Render`)**: El rewrite `/api/:path*` en `vercel.json` mantiene mismo origen para habilitar `__Host-sid` con `HttpOnly`, `Secure` y `SameSite=Lax` sin bloqueos de cookies de terceros en Safari/iOS y Firefox. Debido a los dos saltos de proxy (Vercel Edge + balanceador de Render), `app.set('trust proxy', env.TRUST_PROXY_HOPS)` se configura en `2` en producción (evitando que todos los usuarios compartan la IP de salida de Vercel) y las rutas autenticadas aplican `rateLimit` indexado por `req.usuario.id`.

### 2. Estructura del Backend y Alineación con `backend-postgres-guardian`

El backend utiliza **Node.js 20 LTS en CommonJS** y **Sequelize v6** como único ORM sobre PostgreSQL (`pg`, `pg-hstore`, `sequelize-cli`), inicializado a partir de las plantillas existentes en `.agents/skills/backend-postgres-guardian/assets/templates/` (ajustando el punto de entrada a `src/index.js` para mantener `src/app.js` exportable para Supertest, y usando las 4 migraciones por dominio en lugar de la migración suelta del scaffold).

Nombres exactos de módulos clave para cumplir `lint-backend.js` y `audit-web-security.mjs`:

*   `backend/src/config/env.js` y `backend/src/config/config.js`: validación Zod al arranque de `PUERTO`, `NODE_ENV`, `DATABASE_URL`, `DATABASE_URL_TEST`, `JWT_SECRET` (`>= 32` caracteres), `CSRF_SECRET` (`>= 32` caracteres), `JWT_ISSUER`, `JWT_AUDIENCE`, `JWT_EXPIRES_IN`, `COOKIE_SECURE`, `COOKIE_SAMESITE`, `TRUST_PROXY_HOPS`, `FRONTEND_URL`, `GROQ_API_KEY`, `GROQ_MODEL_VISION`, `GROQ_MODEL_TEXT`, `GROQ_MODEL_SEARCH`, `BCCR_TOKEN`, `BCCR_EMAIL`, `N8N_WEBHOOK_SECRET`, `N8N_WF1_URL`, `N8N_WF3_URL`, `EMAIL_API_KEY`, `EMAIL_FROM`.
*   `backend/src/middlewares/csrf.js`: reutiliza `csrf.template.js` (`verificarOrigen`, `generarTokenCsrf`, `verificarCsrf` sobre `${usuarioId}:${timestamp}`). `verificarOrigen` corre globalmente para rutas web mutables (tras montar `/api/webhooks/n8n/*`), mientras `verificarCsrf` corre **después** de `authMiddleware`.
*   `backend/src/middlewares/validaciones.js`: middleware genérico de validación Zod (`body`, `params`, `query`) con política `.strict()` (rechaza propiedades desconocidas con HTTP `400` canónico para prevenir *mass assignment*).
*   `backend/src/utils/cookies.js`: deriva `secure` desde `env.COOKIE_SECURE` (sin literal `secure: false` que dispara alerta `S-01` en `audit-web-security.mjs`).
*   `backend/src/utils/piiMasker.js`: enmascara en **cargas textuales y logs** correos electrónicos, teléfonos costarricenses (`[245678]\d{3}-?\d{4}`), nombres recibidos del perfil activo y cédulas físicas de 9 dígitos (`[1-9]-?\d{4}-?\d{4}`), **preservando explícitamente cédulas jurídicas de 10 dígitos (`3-\d{3}-\d{6}` / `3\d{9}`)** necesarias para consultar al Ministerio de Hacienda.
*   `backend/src/middlewares/errorHandler.js`: firma cuádruple `(err, req, res, next)`; mapea `MulterError` (`LIMIT_FILE_SIZE` -> `413`, MIME/magic-bytes inválidos -> `400`) y oculta `stack` en producción.

### 3. Modelo de Datos Relacional en 3FN (14 Tablas, 4 Migraciones por Dominio)

Convención uniforme en PostgreSQL y Sequelize: nombres de tabla y columna en `snake_case` con `underscored: true` y timestamps estándar `created_at` / `updated_at` (satisfaciendo `lint-backend.js`). Toda clave primaria usa `INTEGER GENERATED BY DEFAULT AS IDENTITY` (`SERIAL`), cada FK lleva índice explícito, dinero usa `DECIMAL(12,2)` (excepción documentada sobre `DECIMAL(10,2)` por montos en CRC), tasas usan `DECIMAL(7,4)`/`DECIMAL(10,4)` y fechas `TIMESTAMPTZ`.

Se consolida el esquema de 16 a **14 tablas** sin perder 3FN: los 4 roles fijos viven en `usuarios.rol` (`CHECK`) eliminando un `JOIN` en cada petición de `authMiddleware`, y los 3 campos escalares 1:1 del perfil financiero viven en `usuarios` (`NULL` para roles no deudores), simplificando el borrado físico de la Ley N.º 8968.

#### Migración `001_usuarios_y_deudas.js`

1.  **`usuarios`**: `id` PK, `rol` `VARCHAR(24) NOT NULL DEFAULT 'deudor' CHECK (rol IN ('deudor','asesor_financiero','administrador','auditor_gobernanza'))`, `nombre` `VARCHAR(120) NOT NULL`, `email` `VARCHAR(160) UNIQUE NOT NULL`, `password_hash` `VARCHAR(100) NOT NULL`, `token_version` `INTEGER NOT NULL DEFAULT 1`, `moneda_preferida` `VARCHAR(3) NOT NULL DEFAULT 'CRC' CHECK (moneda_preferida IN ('CRC','USD'))`, `ingreso_neto_mensual` `DECIMAL(12,2) NULL CHECK (ingreso_neto_mensual > 0)`, `gastos_fijos_mensuales` `DECIMAL(12,2) NOT NULL DEFAULT 0 CHECK (gastos_fijos_mensuales >= 0)`, `created_at`, `updated_at`.
    *   *Nota de privacidad y ORM*: `email` alinea directamente con las plantillas de `backend-postgres-guardian`. Sin cédula del deudor. `ingreso_neto_mensual` y `gastos_fijos_mensuales` son datos sensibles (condición socioeconómica, art. 3 Ley N.º 8968) justificados en `ADR-0003`. El hook `beforeUpdate` en `usuario.js` verifica `if (usuario.changed('password_hash'))` antes de hashear con `bcryptjs` (12 rondas), evitando doble hash.
2.  **`deudas_actuales`**: `id` PK, `usuario_id` `INTEGER NOT NULL FK -> usuarios(id) ON DELETE CASCADE` (índice), `descripcion` `VARCHAR(160) NOT NULL`, `cuota_mensual` `DECIMAL(12,2) NOT NULL CHECK (cuota_mensual > 0)`, `moneda` `VARCHAR(3) NOT NULL CHECK (moneda IN ('CRC','USD'))`, `activa` `BOOLEAN NOT NULL DEFAULT true`, `created_at`, `updated_at`.

#### Migración `002_creditos_y_comercios.js`

3.  **`tipos_cambio`**: `id` PK, `fecha` `DATE UNIQUE NOT NULL`, `compra_usd` `DECIMAL(10,4) NOT NULL CHECK (compra_usd > 0)`, `venta_usd` `DECIMAL(10,4) NOT NULL CHECK (venta_usd > 0)`, `fuente` `VARCHAR(40) NOT NULL DEFAULT 'BCCR'`, `created_at`, `updated_at`.
4.  **`comercios_conocidos`**: `id` PK, `nombre_comercial` `VARCHAR(120) NOT NULL`, `razon_social` `VARCHAR(180) NOT NULL`, `identificacion_tributaria` `VARCHAR(20) UNIQUE NOT NULL`, `estado_tributario` `VARCHAR(40) NOT NULL`, `actividad_economica` `VARCHAR(200) NULL`, `ultima_consulta_hacienda` `TIMESTAMPTZ NULL`, `created_at`, `updated_at`.
5.  **`analisis_creditos`**: `id` PK, `usuario_id` `INTEGER NOT NULL FK -> usuarios(id) ON DELETE CASCADE` (índice), `comercio_id` `INTEGER NULL FK -> comercios_conocidos(id) ON DELETE SET NULL` (índice), `tipo_cambio_id` `INTEGER NOT NULL FK -> tipos_cambio(id) ON DELETE RESTRICT` (índice), `comercio_nombre_detectado` `VARCHAR(120) NULL`, `nombre_producto` `VARCHAR(180) NOT NULL`, `moneda` `VARCHAR(3) NOT NULL CHECK (moneda IN ('CRC','USD'))`, `precio_contado` `DECIMAL(12,2) NOT NULL CHECK (precio_contado > 0)`, `prima` `DECIMAL(12,2) NOT NULL DEFAULT 0 CHECK (prima >= 0)`, `cuota` `DECIMAL(12,2) NOT NULL CHECK (cuota > 0)`, `periodicidad` `VARCHAR(12) NOT NULL CHECK (periodicidad IN ('semanal','quincenal','mensual'))`, `plazo_meses` `INTEGER NOT NULL CHECK (plazo_meses > 0)`, `numero_cuotas` `INTEGER NOT NULL CHECK (numero_cuotas > 0)`, `tasa_anual_nominal` `DECIMAL(7,4) NOT NULL CHECK (tasa_anual_nominal >= 0)`, `tasa_efectiva_anual` `DECIMAL(7,4) NOT NULL CHECK (tasa_efectiva_anual >= 0)`, `es_tasa_implicita` `BOOLEAN NOT NULL DEFAULT false`, `tiene_tasa_escalonada` `BOOLEAN NOT NULL DEFAULT false`, `tasa_escalonada_anual` `DECIMAL(7,4) NULL`, `mes_inicio_escalonada` `INTEGER NULL CHECK (mes_inicio_escalonada > 1)`, `costo_total_real` `DECIMAL(12,2) NOT NULL`, `intereses_totales` `DECIMAL(12,2) NOT NULL`, `dti_porcentaje` `DECIMAL(6,2) NOT NULL`, `tramo_dti` `VARCHAR(30) NOT NULL CHECK (tramo_dti IN ('saludable','precaucion','riesgo_alto','sobreendeudamiento_critico'))`, `excedente_libre_residual` `DECIMAL(12,2) NOT NULL`, `deficit_flujo` `BOOLEAN NOT NULL DEFAULT false`, `estado_validacion_tributaria` `VARCHAR(24) NOT NULL CHECK (estado_validacion_tributaria IN ('verificado','inactivo','dato_por_validar'))`, `tipo_cambio_degradado` `BOOLEAN NOT NULL DEFAULT false`, `resumen_salud_ia` `TEXT NULL`, `auditoria_clausulas_ia` `JSONB NULL`, `created_at`, `updated_at`.
    *   *Instantánea inmutable*: las métricas calculadas reflejan el tipo de cambio y salario vigentes en `created_at` y no se recalculan retroactivamente.
6.  **`simulaciones_amortizacion`**: `id` PK, `analisis_id` `INTEGER NOT NULL FK -> analisis_creditos(id) ON DELETE CASCADE` (índice), `abono_extra_mensual` `DECIMAL(12,2) NOT NULL CHECK (abono_extra_mensual > 0)`, `meses_reducidos` `INTEGER NOT NULL CHECK (meses_reducidos >= 0)`, `intereses_ahorrados` `DECIMAL(12,2) NOT NULL CHECK (intereses_ahorrados >= 0)`, `estrategia_ia` `TEXT NULL`, `created_at`, `updated_at`.
7.  **`catalogo_precios_referenciales`**: `id` PK, `comercio_id` `INTEGER NOT NULL FK -> comercios_conocidos(id) ON DELETE RESTRICT` (índice), `nombre_producto` `VARCHAR(180) NOT NULL`, `categoria` `VARCHAR(80) NOT NULL`, `precio_contado` `DECIMAL(12,2) NOT NULL CHECK (precio_contado > 0)`, `moneda` `VARCHAR(3) NOT NULL CHECK (moneda IN ('CRC','USD'))`, `url_fuente` `TEXT NOT NULL CHECK (url_fuente ~ '^https://')`, `verificado_en` `TIMESTAMPTZ NOT NULL`, `created_at`, `updated_at`.
8.  **`comparaciones_precio`**: `id` PK, `analisis_id` `INTEGER NOT NULL FK -> analisis_creditos(id) ON DELETE CASCADE` (índice), `catalogo_id` `INTEGER NULL FK -> catalogo_precios_referenciales(id) ON DELETE SET NULL` (índice), `comercio_nombre` `VARCHAR(120) NOT NULL`, `precio_contado` `DECIMAL(12,2) NOT NULL CHECK (precio_contado > 0)`, `moneda` `VARCHAR(3) NOT NULL CHECK (moneda IN ('CRC','USD'))`, `url_fuente` `TEXT NOT NULL CHECK (url_fuente ~ '^https://')`, `origen` `VARCHAR(20) NOT NULL CHECK (origen IN ('busqueda_web','catalogo_sql'))`, `dato_por_validar` `BOOLEAN NOT NULL DEFAULT false`, `created_at`, `updated_at`.
    *   *Excepción 3FN documentada*: `comercio_nombre`, `precio_contado` y `url_fuente` se persisten como instantánea del precio observado al momento de comparar, tanto para resultados web (`catalogo_id IS NULL`) como para respaldos SQL (documentado en modelo/migración para `lint-backend.js`).

#### Migración `003_asesoria_y_rag.js`

9.  **`consentimientos_legales`**: `id` PK, `usuario_id` `INTEGER NULL FK -> usuarios(id) ON DELETE SET NULL` (índice), `hash_usuario_anonimo` `VARCHAR(64) NULL` (se puebla al anonimizar tras baja), `tipo` `VARCHAR(30) NOT NULL CHECK (tipo IN ('terminos_privacidad','acompanamiento_asesor'))`, `version_documento` `VARCHAR(20) NOT NULL`, `otorgado` `BOOLEAN NOT NULL DEFAULT true`, `otorgado_en` `TIMESTAMPTZ NOT NULL`, `revocado_en` `TIMESTAMPTZ NULL`, `created_at`, `updated_at`.
10. **`casos_asesoria`**: `id` PK, `usuario_id` `INTEGER NOT NULL FK -> usuarios(id) ON DELETE CASCADE` (índice), `analisis_id` `INTEGER NOT NULL FK -> analisis_creditos(id) ON DELETE CASCADE` (índice), `asesor_id` `INTEGER NULL FK -> usuarios(id) ON DELETE SET NULL` (índice), `consentimiento_id` `INTEGER NOT NULL FK -> consentimientos_legales(id) ON DELETE RESTRICT` (índice), `estado` `VARCHAR(24) NOT NULL DEFAULT 'abierto' CHECK (estado IN ('abierto','en_revision','cerrado_asesor','revocado_usuario'))`, `recomendacion_asesor` `TEXT NULL`, `created_at`, `updated_at`. Índice único parcial en `(analisis_id) WHERE estado IN ('abierto','en_revision')`.
11. **`documentos_rag`**: `id` PK, `codigo` `VARCHAR(32) UNIQUE NOT NULL`, `titulo` `VARCHAR(180) NOT NULL`, `categoria` `VARCHAR(80) NOT NULL`, `contenido_markdown` `TEXT NOT NULL`, `search_vector` `TSVECTOR GENERATED ALWAYS AS (to_tsvector('spanish', titulo || ' ' || contenido_markdown)) STORED` (índice `GIN`), `created_at`, `updated_at`. Corpus sembrado de 15–20 fichas (solo lectura en v1).

#### Migración `004_gobernanza_y_auditoria.js`

12. **`bitacora_agentes_ia`**: `id` PK, `usuario_id` `INTEGER NULL FK -> usuarios(id) ON DELETE SET NULL` (índice), `hash_usuario_anonimo` `VARCHAR(64) NULL`, `codigo_agente` `VARCHAR(40) NOT NULL`, `modelo_groq` `VARCHAR(80) NOT NULL`, `latencia_ms` `INTEGER NOT NULL`, `tokens_entrada` `INTEGER NOT NULL DEFAULT 0`, `tokens_salida` `INTEGER NOT NULL DEFAULT 0`, `estado` `VARCHAR(20) NOT NULL CHECK (estado IN ('exito','error','rate_limit','degradado'))`, `resumen_sin_pii` `TEXT NOT NULL`, `created_at`, `updated_at`.
13. **`solicitudes_eliminacion`**: `id` PK, `hash_usuario_anonimo` `VARCHAR(64) NOT NULL`, `estado` `VARCHAR(30) NOT NULL DEFAULT 'completada' CHECK (estado IN ('completada','completada_sin_correo'))`, `webhook_n8n_enviado` `BOOLEAN NOT NULL DEFAULT false`, `ejecutada_en` `TIMESTAMPTZ NOT NULL`, `created_at`, `updated_at`. Sin columna `usuario_id` ni `email`.
14. **`parametros_sistema`**: `clave` `VARCHAR(60) PK`, `valor` `VARCHAR(120) NOT NULL`, `descripcion` `VARCHAR(240) NOT NULL`, `actualizado_por` `INTEGER NULL FK -> usuarios(id) ON DELETE SET NULL` (índice), `created_at`, `updated_at`. Almacena únicamente umbrales escalares configurables (por ejemplo, `variacion_cambiaria_alerta_pct = '1.50'`); los 4 tramos de DTI son constantes fijas en código.

### 4. Motor Matemático Determinista (`motorFinancieroService.js`)

Funciones puras con redondeo `HALF_UP` a 2 decimales al finalizar cada métrica monetaria o porcentual:

*   `calcularNumeroCuotas(plazoMeses, periodicidad)`: `mensual -> plazoMeses`, `quincenal -> plazoMeses * 2`, `semanal -> Math.round(plazoMeses * 52 / 12)`.
*   `normalizarCuotaMensual(cuota, periodicidad)`: `mensual -> cuota`, `quincenal -> cuota * 2`, `semanal -> cuota * (52 / 12)`.
*   `calcularCostoTotal(precioContado, prima, cuota, numeroCuotas)`: `costo_total_real = prima + cuota * numeroCuotas`, `intereses_totales = costo_total_real - precioContado`.
*   `despejarTirImplicita(principal, cuota, numeroCuotas, periodosAnio)`: resuelve `P = C * (1 - (1 + r)^(-n)) / r` mediante bisección acotada (si `cuota * numeroCuotas <= principal`, retorna `{ tna: 0, tea: 0 }`). Reporta ambos indicadores: `tasa_anual_nominal = r * periodosAnio * 100` y `tasa_efectiva_anual = ((1 + r)^periodosAnio - 1) * 100`.
*   `proyectarTasaEscalonada(principal, plazoMeses, tasaInicialAnual, tasaEscalonadaAnual, mesInicioEscalonada)`: amortiza el saldo con la cuota promocional hasta `mesInicioEscalonada - 1` y recalcula la nueva cuota por anualidad ordinaria sobre el saldo remanente y los meses restantes con `tasaEscalonadaAnual`. Para evaluar el DTI y el Excedente Libre Residual ante una oferta escalonada se usa la **cuota escalonada (peor escenario)**.
*   `simularAbonoExtra(principal, plazoMeses, tasaInicialAnual, tasaEscalonadaAnual, mesInicioEscalonada, abonoExtraMensual)`: itera mes a mes descontando interés sobre saldo, amortización ordinaria y `abonoExtraMensual` íntegro a capital hasta saldo `0.00`, retornando `meses_reducidos` e `intereses_ahorrados`.
*   `calcularCapacidadPago({ ingresoNeto, gastosFijos, monedaPerfil, deudasActuales, nuevaCuotaMensual, monedaNuevaCuota, tipoCambio })`: exige `ingresoNeto > 0` (`ValidationError` `400` en caso contrario). Convierte deudas `USD -> CRC` multiplicando por `venta_usd` y `CRC -> USD` dividiendo entre `compra_usd` (criterio conservador). Calcula `dti_porcentaje = ((deudasMensuales + nuevaCuotaEquivalente) / ingresoNeto) * 100` redondeado a 2 decimales, clasifica en intervalos continuos sin huecos (`<= 25.00` `saludable`, `> 25.00 && <= 35.00` `precaucion`, `> 35.00 && <= 50.00` `riesgo_alto`, `> 50.00` `sobreendeudamiento_critico`), calcula `excedente_libre_residual = ingresoNeto - gastosFijos - deudasMensuales - nuevaCuotaEquivalente` y activa `deficit_flujo = excedente_libre_residual <= 0`.

### 5. Arquitectura Declarativa de los 8 Agentes de IA (`backend/src/services/ia/`)

Un cliente centralizado (`groqClient.js`) lee `GROQ_API_KEY`, `GROQ_MODEL_VISION` (`meta-llama/llama-4-scout-17b-16e-instruct`), `GROQ_MODEL_TEXT` (`llama-3.3-70b-versatile`) y `GROQ_MODEL_SEARCH` (`compound-beta`). Aplica `piiMasker.js` en toda entrada textual, escapa secuencias `<UNTRUSTED_DATA` / `</UNTRUSTED_DATA>` antes de envolver datos externos (OWASP LLM01), fija `temperature` y `max_tokens` acotados, valida cada salida con Zod, ejecuta máximo 1 reintento acotado (`<= 2 s`) ante HTTP `429` antes de degradar (*fail-fast*) y escribe en `bitacora_agentes_ia`.

Para evitar duplicación de código en los 6 agentes textuales manteniendo la modularidad exigida en `services/ia/`, `agentesConfig.js` declara `codigo_agente`, `systemPrompt`, `maxTokens` y el esquema Zod de salida de los Agentes 2, 4, 5, 6, 7 y 8, ejecutados por un corredor compartido en `groqClient.js` y expuestos a través de sus archivos de agente; solo los Agentes 1 y 3 implementan lógica especializada adicional:

| # | `codigo_agente` y Archivo en `services/ia/` | Modelo Env | Disparo y Contrato de Salida (Zod) |
| :--- | :--- | :--- | :--- |
| 1 | `AGENTE_1_EXTRACTOR` (`extractorEtiquetasAgent.js`) | `GROQ_MODEL_VISION` | Síncrono en `/escanear`. Entrada: buffer JPEG (`<= 1 MB`) en memoria (descartado al terminar). Salida: `{ nombre_producto, comercio_nombre, cedula_juridica, moneda, precio_contado, prima, cuota, periodicidad, plazo_meses, tasa_anual_nominal, confianza_campos: Record<string, 'alta'|'media'|'baja'>, campos_faltantes: string[] }`. Campos con `'baja'` se marcan `[DATO POR VALIDAR]`. Fallback: formulario manual. |
| 2 | `AGENTE_2_AUDITOR_CONTRATOS` (`auditorContratosAgent.js`) | `GROQ_MODEL_TEXT` | Bajo demanda en `/auditar-clausulas` (`texto <= 4,000` chars). Salida `JSONB`: `{ riesgo_penalizacion_anticipada: boolean, salto_tasa_detectado: boolean, tasas_detectadas: string[], alertas: string[], resumen_sin_dictamen: string }`. |
| 3 | `AGENTE_3_COMPARADOR` (`comparadorComerciosAgent.js`) | `GROQ_MODEL_SEARCH` | Bajo demanda en `/comparar-precios`. Intersecta literalmente URLs `^https://` devueltas en `executed_tools` (bloqueando IPs privadas); si no hay resultados verificados, consulta `catalogo_precios_referenciales` (`ILIKE` sobre `nombre_producto`/`categoria`, `LIMIT 5`) marcando `[DATO POR VALIDAR]` si `verificado_en > 30 días`. |
| 4 | `AGENTE_4_ESTRATEGA` (`estrategaAmortizacionAgent.js`) | `GROQ_MODEL_TEXT` | Bajo demanda en `/simular-amortizacion`. Recibe resultados exactos del motor y devuelve `{ recomendacion_principal, pasos_accionables: string[], advertencia_liquidez }`. |
| 5 | `AGENTE_5_CONSEJERO_RAG` (`consejeroRagAgent.js`) | `GROQ_MODEL_TEXT` | Bajo demanda en `/rag/consultar`. Recibe pregunta + hasta 3 fichas de PostgreSQL (`websearch_to_tsquery` -> fallback `OR`). Si 0 fichas, no llama a Groq (*fail-closed*). Salida: `{ respuesta_markdown, citas: [{ codigo, titulo }] }`. |
| 6 | `AGENTE_6_SALUD_FINANCIERA` (`saludFinancieraAgent.js`) | `GROQ_MODEL_TEXT` | Paralelo/bajo demanda en `/resumen-salud` tras guardar `/calcular` (reutiliza `analisis.resumen_salud_ia` si ya existe). Recibe solo métricas numéricas anónimas; respaldo determinista si Groq falla/429. |
| 7 | `AGENTE_7_REPORTES` (`reportesEjecutivosAgent.js`) | `GROQ_MODEL_TEXT` | Bajo demanda (`administrador`). Consume agregados SQL anónimos; salida: `{ resumen_ejecutivo, tendencias: string[], alertas_agregadas: string[] }`. |
| 8 | `AGENTE_8_CUMPLIMIENTO` (`cumplimientoLey8968Agent.js`) | `GROQ_MODEL_TEXT` | Bajo demanda (`auditor_gobernanza`). Consume métricas agregadas de bitácoras, consentimientos y eliminaciones; salida: `{ estado_general, hallazgos: string[], recomendaciones_gobernanza: string[] }`. |

### 6. Seguridad, Sesión, RBAC y Contratos API REST

*   **Autenticación y sesión reforzada**: Contraseñas hasheadas con `bcryptjs` (12 rondas), longitud validada de `8..72` bytes (evita truncamiento silencioso de `bcrypt`), login en tiempo constante con mensaje genérico y `rateLimit` en `/api/auth/*` (`10 req / 15 min` por IP). JWT (`HS256`, `iss`, `aud`, `expiresIn: '25m'`, payload `{ id, rol, tv, ssa }`) en cookie `__Host-sid` (producción) o `sid` (desarrollo) con `httpOnly: true`, `sameSite: 'lax'`, `path: '/'`, sin `domain` y `secure` derivado de `COOKIE_SECURE`.
*   **Revocación inmediata y límite absoluto**: En cada petición protegida, `authMiddleware` verifica el JWT, consulta `usuarios` en PostgreSQL por `id`, comprueba `usuario.token_version === payload.tv` y `now - payload.ssa <= 8 horas`, y re-firma JWT + cookie por 25 minutos más. `POST /api/auth/logout`, cambio de contraseña y cambio de rol incrementan `token_version`.
*   **Anti-CSRF y Anti-IDOR**: `verificarOrigen` valida `Origin`/`Referer === FRONTEND_URL` en métodos web mutables; `verificarCsrf` (`src/middlewares/csrf.js`, después de `authMiddleware`) valida `X-CSRF-Token` en tiempo constante. Toda ruta aplica `401` (sin identidad), `403` (sin rol o consentimiento) y `404` (recurso existente perteneciente a otro usuario).
*   **Baja atómica (`DELETE /api/cuenta`)**: Recibe `{ password }` en `req.body` (validado con `bcryptjs`), copia `email` en RAM temporal, ejecuta `BEGIN -> UPDATE bitacora_agentes_ia / consentimientos_legales (usuario_id = NULL, hash_usuario_anonimo) -> INSERT solicitudes_eliminacion (estado = 'completada') -> DELETE usuarios (CASCADE) -> COMMIT`, intenta enviar correo vía Resend HTTPS API (timeout `4 s`; si falla actualiza `estado = 'completada_sin_correo'` sin revertir), limpia RAM, limpia cookie con las mismas opciones exactas y dispara WF3 anonimizado (1 reintento inline `2 s`).
*   **Contratos REST unificados (`/api/*`)**:

| Método y Ruta | Acceso / Protección | Esquema / Respuesta Clave |
| :--- | :--- | :--- |
| `GET /api/health` | Pública | `200 { status: 'ok', db: 'up' }` |
| `POST /api/auth/registro`, `POST /api/auth/login` | Pública (`verificarOrigen`, rate-limit auth) | Zod `.strict()` (`email`, `password` 8..72B, `consentimiento_aceptado` en registro); emite cookie + `201`/`200 { usuario, csrfToken }` |
| `GET /api/auth/yo`, `POST /api/auth/logout` | Autenticada (`logout` + `verificarCsrf`) | `yo`: `200 { usuario, csrfToken }`; `logout`: incrementa `token_version` + `clearCookie` -> `204` |
| `GET/PUT /api/perfil`, `DELETE /api/cuenta` | `deudor` (y `cuenta` cualquier rol salvo último admin) + CSRF | Perfil (`ingreso_neto_mensual`, `gastos_fijos_mensuales`, `moneda_preferida`); baja `{ password }` -> `200 { solicitud_id, estado }` |
| `GET/POST /api/deudas`, `PUT/DELETE /api/deudas/:id` | `deudor` + CSRF + propiedad (`404` ajeno) | Colección separada de `:id`; `201` al crear, `204` al eliminar |
| `POST /api/analisis/escanear` | `deudor` + CSRF + `multer` campo `imagen` (`<= 1.5 MB`, magic bytes) + rate-limit IA | Agente 1 -> `200 { datos_extraidos, confianza_campos, campos_faltantes, modo_manual }` |
| `POST /api/analisis/calcular`, `GET /api/analisis`, `GET /api/analisis/:id` | `deudor` + CSRF en POST | Calcula determinista + caché Hacienda (TTL 7 d / 4 s) -> `201 { analisis }` |
| `POST /api/analisis/:id/resumen-salud`, `/auditar-clausulas`, `/comparar-precios`, `/simular-amortizacion` | `deudor` + CSRF + rate-limit IA (`20 req/h/usuario`) | Agentes 6, 2, 3 y 4; `resumen-salud` reutiliza valor persistido si existe |
| `POST /api/rag/consultar` | `deudor` + CSRF + rate-limit IA | Agente 5 (2 pasos `TSVECTOR` + fail-closed) -> `200 { respuesta_markdown, citas }` |
| `POST /api/asesoria/solicitar`, `POST /api/asesoria/casos/:id/revocar`, `GET /api/asesoria/casos`, `PATCH /api/asesoria/casos/:id/recomendar` | `deudor` (`solicitar`, `revocar`, `GET` propios) / `asesor_financiero` (`GET` con consentimiento activo, `recomendar`) + CSRF | Opt-in revocable; `403`/`404` si consentimiento revocado |
| `GET /api/admin/usuarios`, `PATCH /api/admin/usuarios/:id/rol`, `GET/PUT /api/admin/parametros`, `POST /api/admin/bccr/sincronizar`, `POST /api/admin/reporte-ejecutivo` | `administrador` + CSRF | Bloquea degradar último admin (`409`); `sincronizar` llama `bccrService`; Agente 7 solo agregados |
| `GET /api/auditoria/bitacora-ia`, `/consentimientos`, `/eliminaciones`, `POST /api/auditoria/reporte-cumplimiento` | `auditor_gobernanza` (`POST` + CSRF + rate-limit IA) | Solo lectura sobre datos de negocio; `POST` únicamente ejecuta Agente 8 |
| `POST /api/webhooks/n8n/sincronizar-bccr` | Solo `X-N8N-Secret` (montado antes de `verificarOrigen`) | Ejecuta `bccrService` (`UPSERT` `tipos_cambio`), envía alertas USD desde Express vía Resend y devuelve conteo anonimizado |

### 7. Arquitectura Frontend Responsiva (React + Vite en Vercel)

Página web responsiva para escritorio y móvil con dependencias fijadas (`react`, `react-dom`, `react-router-dom`, `browser-image-compression`, `react-markdown`, `vite`, `@vitejs/plugin-react`), estilos por tokens CSS (sin `dangerouslySetInnerHTML`, `react-markdown` con HTML deshabilitado y enlaces externos con `rel="noopener noreferrer"`). Delimitación de skills visuales: `design-taste-frontend` se aplica exclusivamente a `LandingPage.jsx` (pública) y `frontend-desing` a las pantallas autenticadas de los 4 roles.

*   **Sesión y cliente HTTP**: `AuthContext.jsx` almacena `{ usuario, csrfToken }` únicamente en memoria (prohibido `localStorage`/`sessionStorage`), restaura sesión vía `GET /api/auth/yo` respetando estado `cargando` e incluye temporizador de inactividad de 25 min (`25 * 60 * 1000`, requerido por `lint-backend.js`). `apiClient.js` envía `credentials: 'include'`, adjunta `X-CSRF-Token` en métodos mutables, preserva `FormData` sin sobrescribir `Content-Type` y limpia sesión ante `401 TOKEN_EXPIRADO`.
*   **Mapa consolidado de rutas (~12 páginas / 9 vistas autenticadas)**:
    *   Públicas: `/` (`LandingPage`), `/login` (`LoginPage`), `/registro` (`RegistroPage`), `/legal` (`LegalPage` con pestañas Política de Privacidad y Términos y Condiciones).
    *   `deudor`: `/panel` (`DeudorDashboardPage`), `/cuenta` (`CuentaDeudorPage`: pestañas Perfil Financiero, Deudas Actuales y Privacidad/Baja), `/escaner` (`EscanerCreditoPage`: archivo PC + `capture="environment"` móvil + checkbox PII + compresión `browser-image-compression` + confirmación), `/analisis/:id` (`DetalleAnalisisPage`: diagnóstico DTI/Excedente, narrativa Agente 6, cláusulas Agente 2, comparador Agente 3, simulador Agente 4 y botón opt-in de asesor si `DTI > 50.00%`), `/consejero` (`ConsejeroRagPage`).
    *   `asesor_financiero`: `/asesor` (`AsesorBandejaPage` con panel lateral integrado de detalle y recomendación asíncrona).
    *   `administrador`: `/admin` (`AdminPanelPage`: usuarios/roles, `variacion_cambiaria_alerta_pct`, sincronización BCCR manual, reporte Agente 7).
    *   `auditor_gobernanza`: `/auditoria` (`AuditorPanelPage`: solo lectura de bitácoras, consentimientos, bajas y reporte Agente 8).

### 8. Gobernanza del Repositorio y Excepciones Documentadas

Antes de escribir código de aplicación (**Gate 0**), se completarán [AGENTS.md](../../AGENTS.md), los ADRs [0001](../adr/0001-modelo-y-proveedor-de-ia.md)–[0003](../adr/0003-donde-viven-los-datos.md), [inventario-de-datos.md](../gobernanza/inventario-de-datos.md), [registro-de-riesgos.md](../gobernanza/registro-de-riesgos.md) y `.github/PULL_REQUEST_TEMPLATE.md` (asegurando que toda mención a `` `<UNTRUSTED_DATA>` `` esté dentro de backticks para cumplir la regex `MARCADOR` de `.github/governance-pack/verificar-pack.mjs`), y se corregirá `.agents/skills/bitacora-agente/` para apuntar a `./bitacora_agente.md` en `Solon-Capital`.

Excepciones explícitas que se documentarán en `AGENTS.md` frente a `backend-postgres-guardian`: (1) inclusión de los 4 roles exigidos por la rúbrica de FWD Costa Rica; (2) `DELETE` físico en `usuarios` por mandato de supresión de la Ley N.º 8968; (3) `DECIMAL(12,2)` para montos en colones; y (4) `comercio_nombre` como instantánea en `comparaciones_precio`. En relación con `spec-driven-development`, este documento (`docs/designs/solon-capital.md`) y `docs/entregables/` actúan como la fuente `spec-anchored` única sin duplicar una carpeta `specs/` paralela.

--------------------------------------------------------------------------------

## Alternatives Considered

### Alternative A: Usar Google Gemini 2.5 Flash en lugar de Groq API

*   **Pros**: Un único modelo multimodal con búsqueda integrada y ventana de contexto amplia sin gestionar múltiples IDs de modelo.
*   **Cons**: Acopla visión, texto estructurado y búsqueda web a un solo proveedor/modelo y requiere SDK separado frente a la estandarización elegida en `groq-sdk` (`GROQ_API_KEY`) con asignación dedicada por carga (`llama-4-scout`, `llama-3.3-70b-versatile`, `compound-beta`).
*   **Reason for Rejection**: Descartada por estandarización técnica sobre `groq-sdk` con cuotas y parámetros independientes (`max_tokens`, temperatura) por clase de agente.

### Alternative B: Web scraping en tiempo real con Puppeteer o Playwright

*   **Pros**: Permite inspeccionar el DOM actual de tiendas locales sin índices de búsqueda externos.
*   **Cons**: Consumo de RAM/CPU incompatible con contenedores gratuitos de Render, bloqueos por WAF/Cloudflare y alto riesgo de `504` durante la demostración en vivo.
*   **Reason for Rejection**: Descartada por fragilidad operativa y límite de recursos; sustituida por `compound-beta` con intersección literal sobre `executed_tools` (`https://`) y respaldo en `catalogo_precios_referenciales`.

### Alternative C: Base vectorial externa o `pgvector`/`pg_trgm` para el Agente 5 (RAG)

*   **Pros**: Búsqueda semántica o por trigramas ante sinónimos lejanos o errores tipográficos.
*   **Cons**: Introduce dependencias o extensiones adicionales y complejidad de despliegue para un corpus estático de 15–20 fichas dentro de un plazo individual de 14 días.
*   **Reason for Rejection**: Descartada por sobrecarga operativa; PostgreSQL nativo con `TSVECTOR` en español, índice `GIN` y búsqueda en 2 pasos (`websearch_to_tsquery` -> `OR` + *fail-closed*) cubre el alcance sin infraestructura extra.

### Alternative D: Ejecutar escrituras críticas o envío de correos con PII desde n8n

*   **Pros**: Reduce lógica en Express al centralizar correos y procesos en nodos visuales de n8n.
*   **Cons**: Rompe atomicidad ACID en registro/baja, expone correos y deudas USD (dato sensible art. 3 Ley N.º 8968) en el historial de ejecuciones de n8n y duplica credenciales/integraciones.
*   **Reason for Rejection**: Descartada por consistencia transaccional y cumplimiento de la Ley N.º 8968; Express ejecuta todas las transacciones SQL y envía correos vía API HTTPS de Resend, dejando los 3 workflows de n8n con cero PII y `EXECUTIONS_DATA_SAVE_ON_SUCCESS=none`.

### Alternative E: JWT en `localStorage`, cookie `SameSite=None`, `nodemailer` SMTP o binding CSRF con `jti`

*   **Pros**: Evita el proxy `/api/*` en `vercel.json` o permite envío SMTP tradicional.
*   **Cons**: `localStorage` expone sesiones a XSS; `SameSite=None` sufre bloqueos en Safari/iOS y Firefox; los PaaS gratuitos bloquean puertos SMTP salientes (25/465/587); y reescribir `csrf.template.js` para `jti` añade complejidad innecesaria en 14 días.
*   **Reason for Rejection**: Descartada por seguridad web y compatibilidad PaaS; se adopta proxy mismo origen en Vercel (`TRUST_PROXY_HOPS=2`), cookie `__Host-sid` (`SameSite=Lax`), `csrf.template.js`, `token_version` + tope absoluto de 8 h, `bcryptjs` (requisito de rúbrica) y API HTTPS (443) de Resend con `fetch()` nativo.

### Alternative F: Acceso automático del Asesor Financiero cuando `DTI > 50%` y CMS CRUD de documentos RAG

*   **Pros**: Intervención inmediata del asesor y edición web del corpus RAG.
*   **Cons**: El acceso automático vulnera la autodeterminación informativa (Ley N.º 8968); el CMS CRUD consume tiempo crítico del Hito 2 para solo 15–20 fichas estáticas.
*   **Reason for Rejection**: Descartada por cumplimiento legal (opt-in revocable obligatorio) y control de alcance en 14 días (corpus RAG sembrado vía seeder).

### Alternative G: Editor interactivo de censura en `<canvas>`, Outbox de webhooks y precios web sin URL marcados `[DATO POR VALIDAR]`

*   **Pros**: Censura visual de fotos en el navegador, reintento diferido garantizado y menos comparaciones vacías.
*   **Cons**: El editor táctil en `<canvas>` y un motor Outbox superan el tiempo de 1 desarrollador en 14 días; mostrar precios sin URL verificada expone al usuario a cifras inventadas por el LLM.
*   **Reason for Rejection**: Descartada por alcance y precisión; se usa `browser-image-compression` + checkbox obligatorio de privacidad, 1 reintento inline acotado en WF3 y descarte estricto de precios sin URL `https://` presente en `executed_tools`.

--------------------------------------------------------------------------------

## Risks & Limits

| Riesgo / Límite | Impacto y Causa | Mitigación Concreta |
| :--- | :--- | :--- |
| **Cuotas gratuitas de Groq API (TPM/TPD, HTTP `429`)** | 6 agentes comparten `llama-3.3-70b-versatile`; varias sesiones seguidas pueden agotar tokens diarios (OWASP LLM10). | `max_tokens` acotados, `rateLimit` por `req.usuario.id` en los 8 endpoints IA, reutilización de resultados ya persistidos (`resumen_salud_ia`), máximo 1 reintento (`<= 2 s`) y degradación inmediata (manual en Agente 1, catálogo SQL en Agente 3, plantilla determinista en Agente 6). |
| **Reposo de Render gratuito y timeout de Vercel Rewrite (`504`)** | Render suspende servicios inactivos (cold-start 30–60 s), superando el timeout del rewrite de Vercel. | `GET /api/health` con ping periódico anti-reposo durante evaluación, desacoplamiento de `/calcular` (`< 200 ms`) respecto a Agente 6 y caché TTL 7 días en `comercios_conocidos`. |
| **Doble proxy (`Vercel -> Render`) en `express-rate-limit`** | Con `trust proxy = 1`, todos los usuarios comparten la IP de salida de Vercel causando `429` masivo. | `TRUST_PROXY_HOPS=2` en producción y `rateLimit` indexado por `req.usuario.id` en rutas autenticadas. |
| **PII impresa en fotografías enviadas a Groq Vision** | `piiMasker.js` no redacta píxeles en JPEG; una cotización impresa puede contener nombre o cédula. | Checkbox obligatorio previo a la carga, compresión y descarte inmediato en memoria sin persistencia, y declaración expresa de transferencia temporal en `ADR-0003`. |
| **Caída o lentitud de BCCR / Hacienda / Resend** | APIs estatales pueden superar 4 s o caer durante la demo; puertos SMTP bloqueados en PaaS. | Timeouts `AbortController` de `4 s`, API HTTPS 443 de Resend, `UPSERT` en `tipos_cambio`, degradación `[DATO POR VALIDAR]` (BCCR `> 72 h` calendario; Hacienda no disponible) y baja atómica no bloqueada si falla correo. |
| **Almacenamiento efímero en n8n Docker** | SQLite local en contenedor se borra al reiniciar perdiendo workflows y credenciales. | Despliegue en Railway respaldado por esquema `n8n` en Neon PostgreSQL + `N8N_ENCRYPTION_KEY` y workflows exportados en `/workflows-n8n/*.json`. |
| **Alcance individual en 14 días (3 dic y 9 dic)** | Un retraso en Hito 1 comprime los 6 días disponibles del Hito 2. | Esquema consolidado a 14 tablas / 4 migraciones, corredor declarativo de agentes, ~12 páginas consolidadas y corte explícito **P0** (núcleo evaluable obligatorio) vs **P1** (diferible si hay atraso al 6 dic: historial multi-simulación y mejoras cosméticas). |

--------------------------------------------------------------------------------

## Non-Functional Requirements

### Seguridad, Privacidad y Rendimiento

*   **Perímetro y transporte**: HTTPS en todos los hosts, `helmet()` (CSP/HSTS), `cors({ origin: FRONTEND_URL, credentials: true })`, `express.json({ limit: '100kb' })`, `multer.memoryStorage()` (`<= 1.5 MB` + validación de *magic bytes* JPEG/PNG/WebP solo en `/escanear`).
*   **Presupuesto de latencia (p95)**: `POST /api/analisis/calcular` `p95 <= 500 ms` (con caché Hacienda; `<= 4.5 s` en consulta en vivo), `POST /api/analisis/escanear` `p95 <= 4 s` (dependiente de Groq Vision, sin 429).
*   **Migraciones y Git**: Ramas `main`, `develop`, `feature/*`, `fix/*`; migraciones Sequelize reversibles (`up`/`down`); prohibido `sequelize.sync({ force: true })` o `sync({ alter: true })`; `package-lock.json` versionado.

### Plan de Pruebas y Worked Examples Verificables (SDD `spec-anchored`)

#### 1. Worked Examples Deterministas (`backend/tests/unit/motorFinanciero.test.js`)

*   **WE-01 (TIR implícita sin tasa en etiqueta)**: `precio_contado = 500000`, `prima = 50000` (`principal = 450000`), `cuota = 26500`, `periodicidad = 'mensual'`, `plazo_meses = 24`, `tasa_anual_nominal = null` -> `numero_cuotas = 24`, `costo_total_real = 686000.00`, `intereses_totales = 186000.00`, `es_tasa_implicita = true`, **`tasa_anual_nominal = 35.70%`** (`±0.05 pp`), **`tasa_efectiva_anual = 42.16%`** (`±0.05 pp`), verificación `|VP(r) - 450000| < 1 CRC`.
*   **WE-02 (Tasa escalonada + abono extra a capital)**: `principal = 1000000`, `plazo_meses = 36`, tasa inicial `12.00%` TNA (meses 1–6), tasa escalonada `38.00%` TNA (meses 7–36), `abono_extra_mensual = 25000` -> cuota promocional `33214.31` CRC, saldo tras mes 6 `857185.22` CRC, cuota escalonada `44680.37` CRC, intereses escalonados sin abono extra `539697.00` CRC; con abono extra: cancelación en mes 19 (`meses_reducidos = 17`), intereses totales `210400.40` CRC, **`intereses_ahorrados = 329296.60` CRC** (`±1.00` CRC).
*   **WE-03 (Fronteras DTI continuas + Excedente Libre Residual negativo)**: (A) `ingreso = 800000`, `gastos_fijos = 650000`, `deudas = 100000`, `nueva_cuota = 100000` -> `DTI = 25.00%` (`saludable`), `excedente_libre_residual = -50000.00`, `deficit_flujo = true`; (B) `25.004%` redondeado `HALF_UP` -> `25.00%` (`saludable`), `25.01%` (`precaucion`), `35.01%` (`riesgo_alto`), `50.01%` (`sobreendeudamiento_critico`); (C) `ingreso = 0` -> `ValidationError` (`400`).
*   **WE-04 (Crédito 0%, periodicidad semanal/quincenal y conversión bidireccional CRC/USD)**: `principal = 240000`, `cuota = 20000`, `plazo_meses = 12` -> `TNA = 0.00%`, `TEA = 0.00%` sin `NaN`; `12` meses semanal -> `52` cuotas; deuda USD sobre ingreso CRC multiplica por `venta_usd`; deuda CRC sobre ingreso USD divide entre `compra_usd`.

#### 2. Pruebas de Integración (`backend/tests/integration/`, `DATABASE_URL_TEST` real **y** mocks de Groq/BCCR/Hacienda/Resend/n8n)

*   `authCsrf.test.js`: registro atómico + cookie `HttpOnly`, login genérico `401`, rechazo `403` sin `X-CSRF-Token` u `Origin` ajeno, rehidratación de `csrfToken` en `GET /api/auth/yo`, renovación deslizante + rechazo `401` tras `logout` (`token_version`) y tras expirar 25 min o tope absoluto de 8 h.
*   `rbacAntiIdor.test.js`: `403` por rol, `404` anti-IDOR en análisis/deudas ajenas, opt-in/revocación de `asesor_financiero`, protección `409` del último `administrador`, y `401`/`403` ante `X-N8N-Secret` inválido en `/api/webhooks/n8n/sincronizar-bccr`.
*   `analisisDegradacion.test.js`: rechazo `400`/`413` en `uploadMiddleware`, intersección `executed_tools` en Agente 3 + respaldo SQL (`> 30 días` -> `[DATO POR VALIDAR]`), degradación `[DATO POR VALIDAR]` ante timeout 4 s de Hacienda o BCCR (`> 72 h`), degradación manual ante HTTP `429` de Groq, y búsqueda RAG 2 pasos (`websearch_to_tsquery` -> `OR` + fail-closed ante 0 fichas).
*   `bajaLey8968.test.js`: transacción ACID de `DELETE usuarios`, anonimización (`usuario_id = NULL` + hash) en `bitacora_agentes_ia` y `consentimientos_legales`, `solicitudes_eliminacion` sin `usuario_id`, continuidad (`completada_sin_correo`) cuando Resend falla, `401` inmediato posterior y payload WF3 sin PII.

--------------------------------------------------------------------------------

## Detailed Implementation Plan

El plan se organiza en **6 fases incrementales con checkpoints verificables** separando estrictamente el **Hito 1 (3 de diciembre de 2026: Gate 0, Fase 1 y Fase 2)** del **Hito 2 (9 de diciembre de 2026: Fases 3, 4, 5 y 6)**. Cada archivo figura con su ruta relativa exacta al repositorio (allowlist ejecutable).

### Gate 0 — Gobernanza, Skills y Documentación Base (Hito 1 — Bloqueante antes de código)

1.  `AGENTS.md` (`Modify`): completar contexto de Solón Capital, ADR 0002/0003, `` `<UNTRUSTED_DATA>` `` entre backticks, excepciones documentadas frente a `backend-postgres-guardian` (4 roles, `DELETE` físico Ley N.º 8968, `DECIMAL(12,2)`, `comercio_nombre`) y declaración de las skills activas en `.agents/skills/`.
2.  `docs/adr/0001-modelo-y-proveedor-de-ia.md` (`Modify`): formalizar estado `Aceptado` para Groq API (`groq-sdk`, 3 modelos externalizados en env vars).
3.  `docs/adr/0002-que-decide-la-ia.md` (`Modify`): formalizar separación determinista/IA, confirmación humana obligatoria y prohibición de decisiones vinculantes.
4.  `docs/adr/0003-donde-viven-los-datos.md` (`Modify`): formalizar residencia en Neon PostgreSQL, justificación legal de condición socioeconómica (art. 3 Ley N.º 8968), transferencia temporal de imágenes a Groq con checkbox de privacidad, cero PII en n8n y baja física + anonimización.
5.  `docs/gobernanza/inventario-de-datos.md` (`Modify`): llenar las 8 columnas exactas exigidas por `verificar-pack.mjs` con categorías `sensible|restringido|irrestricto|crediticio` y sección `## Lo que NO recolectamos`.
6.  `docs/gobernanza/registro-de-riesgos.md` (`Modify`): llenar matriz OWASP LLM/Web con `Probabilidad`/`Impacto` (`B/M/A`) y estado inicial `Pendiente`.
7.  `.github/PULL_REQUEST_TEMPLATE.md` (`Modify`): completar marcadores de plantilla del proyecto.
8.  `.agents/skills/bitacora-agente/SKILL.md` (`Modify`) y `.agents/skills/bitacora-agente/scripts/append-bitacora.js` (`Modify`): corregir ruta heredada de `Cobro-Firme` para resolver dinámicamente hacia `./bitacora_agente.md` en la raíz de `Solon-Capital`.
9.  `.gitignore` (`Create`): incluir `.env` al inicio de línea (regla `C-07`), `node_modules/`, `dist/`, `coverage/`, `.taste-skill/`.
10. `README.md`, `CHANGELOG.md`, `SECURITY.md`, `bitacora_agente.md` (`Create`): documentación operativa inicial (sincronizable con `.agents/skills/repo-docs-updater/scripts/sync-docs.js`).
11. `docs/entregables/anteproyecto-solon-capital.md`, `docs/entregables/libro-de-marca.md`, `docs/entregables/diagrama-er.md`, `docs/entregables/diccionario-de-datos-3fn.md` (`Create`): fuentes académicas del Hito 1 (3 de diciembre de 2026).

*   **Checkpoint Gate 0:** `node .github/governance-pack/verificar-pack.mjs` finaliza con código `0`.

### Fase 1 — Configuración Backend, 14 Tablas 3FN en 4 Migraciones y Seeders (Hito 1)

12. `backend/package.json`, `backend/package-lock.json`, `backend/.sequelizerc`, `backend/.env.example`, `backend/jest.config.js` (`Create`): Node 20 LTS CommonJS, dependencias (`express`, `sequelize`, `pg`, `pg-hstore`, `bcryptjs`, `jsonwebtoken`, `cookie-parser`, `cors`, `helmet`, `compression`, `express-rate-limit`, `zod`, `multer`, `groq-sdk`, `dotenv`; dev: `sequelize-cli`, `jest`, `supertest`, `nodemon`), scripts (`start`, `dev`, `test`, `db:migrate`, `db:migrate:undo:all`, `db:seed`) y `coverageThreshold` (`>= 85%` ramas en `motorFinancieroService.js`, `piiMasker.js`, `comparadorComerciosAgent.js`).
13. `backend/src/config/env.js` y `backend/src/config/config.js` (`Create`): validación Zod de todas las variables (incluyendo `PUERTO`, `COOKIE_SECURE`, `COOKIE_SAMESITE`, `TRUST_PROXY_HOPS`, `EMAIL_API_KEY`, `EMAIL_FROM`, `GROQ_MODEL_*`) y conexión SSL para Neon.
14. `backend/src/migrations/001_usuarios_y_deudas.js`, `backend/src/migrations/002_creditos_y_comercios.js`, `backend/src/migrations/003_asesoria_y_rag.js`, `backend/src/migrations/004_gobernanza_y_auditoria.js` (`Create`): las 14 tablas en 3FN con `up`/`down` reversibles, índices en todas las FKs, `CHECK` de dominio y `^https://`, índice único parcial en `casos_asesoria` e índice `GIN` sobre `search_vector`.
15. `backend/src/models/index.js` y los 14 modelos Sequelize (`backend/src/models/usuario.js`, `deudaActual.js`, `tipoCambio.js`, `comercioConocido.js`, `analisisCredito.js`, `simulacionAmortizacion.js`, `catalogoPrecioReferencial.js`, `comparacionPrecio.js`, `consentimientoLegal.js`, `casoAsesoria.js`, `documentoRag.js`, `bitacoraAgenteIa.js`, `solicitudEliminacion.js`, `parametroSistema.js`) (`Create`): mapeo `underscored: true`, asociaciones con alias explícitos y hook `bcryptjs` con guarda `usuario.changed('password_hash')` en `usuario.js`.
16. `backend/src/seeders/001_parametros_y_tipos_cambio.js`, `backend/src/seeders/002_comercios_y_catalogo_cr.js`, `backend/src/seeders/003_documentos_rag_cr.js`, `backend/src/seeders/004_usuarios_demo_4_roles.js` (`Create`): semilla idempotente (`variacion_cambiaria_alerta_pct`, tipo de cambio base, comercios CR públicos, catálogo `https://`, 15–20 fichas RAG y 4 cuentas ficticias `@solon.test` protegidas con `NODE_ENV !== 'production'`).

*   **Checkpoint Fase 1:** `cd backend && NODE_ENV=test npx sequelize-cli db:migrate && NODE_ENV=test npx sequelize-cli db:migrate:undo:all && NODE_ENV=test npx sequelize-cli db:migrate && NODE_ENV=test npx sequelize-cli db:seed:all && psql "$DATABASE_URL_TEST" -f ../.agents/skills/backend-postgres-guardian/scripts/audit_schema.sql`.

### Fase 2 — Backend Núcleo, Seguridad, Integraciones y Flujo Principal (Hito 1)

17. `backend/src/utils/errors.js`, `backend/src/utils/asyncHandler.js`, `backend/src/utils/cookies.js`, `backend/src/utils/piiMasker.js` (`Create`): jerarquía `AppError`, cookie `__Host-sid`/`sid` derivada de `COOKIE_SECURE`, enmascaramiento PII preservando cédulas jurídicas (`3-\d{3}-\d{6}`).
18. `backend/src/middlewares/loggerMiddleware.js`, `backend/src/middlewares/rateLimitMiddleware.js`, `backend/src/middlewares/csrf.js`, `backend/src/middlewares/authMiddleware.js`, `backend/src/middlewares/authorizeRoles.js`, `backend/src/middlewares/validaciones.js`, `backend/src/middlewares/uploadMiddleware.js`, `backend/src/middlewares/webhookAuthMiddleware.js`, `backend/src/middlewares/errorHandler.js` (`Create`): pipeline exacto de la Sección 1 (reutilizando plantillas de `backend-postgres-guardian`, `verificarCsrf` tras `authMiddleware`, magic bytes en `uploadMiddleware`, `MulterError` en `errorHandler`).
19. `backend/src/schemas/authSchemas.js`, `backend/src/schemas/perfilSchemas.js`, `backend/src/schemas/analisisSchemas.js` (`Create`): esquemas Zod `.strict()` para el núcleo del Hito 1.
20. `backend/src/services/motorFinancieroService.js`, `backend/src/services/authService.js`, `backend/src/services/perfilService.js`, `backend/src/services/bccrService.js`, `backend/src/services/haciendaService.js`, `backend/src/services/emailService.js`, `backend/src/services/n8nClientService.js`, `backend/src/services/analisisService.js` (`Create`): motor puro, auth atómico con `token_version`, perfil + deudas, BCCR (`UPSERT` + `72 h`), Hacienda (caché TTL 7 d + timeout `4 s`), Resend HTTPS API (`fetch`), webhooks n8n (`X-N8N-Secret`) y orquestación de análisis.
21. `backend/src/services/ia/groqClient.js`, `backend/src/services/ia/agentesConfig.js`, `backend/src/services/ia/extractorEtiquetasAgent.js`, `backend/src/services/ia/saludFinancieraAgent.js` (`Create`): cliente Groq + Agentes 1 y 6 operativos en Hito 1.
22. `backend/src/controllers/authController.js`, `backend/src/controllers/perfilController.js`, `backend/src/controllers/analisisController.js` y `backend/src/routes/authRoutes.js`, `backend/src/routes/perfilRoutes.js`, `backend/src/routes/deudasRoutes.js`, `backend/src/routes/analisisRoutes.js` (`Create`), más `backend/src/app.js` y `backend/src/index.js` (`Create`).
23. `backend/tests/setup.js`, `backend/tests/unit/motorFinanciero.test.js`, `backend/tests/unit/piiMasker.test.js`, `backend/tests/unit/zodSchemas.test.js` (`Create`): suite unitaria Hito 1 cubriendo `WE-01`–`WE-04`, enmascaramiento de cédula física sin romper cédula jurídica y rechazo de campos extra.

*   **Checkpoint Fase 2 (Cierre Hito 1 — 3 dic):** `cd backend && npm test -- tests/unit` en verde + `node .agents/skills/backend-postgres-guardian/scripts/lint-backend.js` + `node .agents/skills/seguridad-web-express/scripts/audit-web-security.mjs`.

### Fase 3 — Agentes 2, 3, 4, 5, 7 y 8, Servicios de Roles Secundarios y Baja Ley N.º 8968 (Hito 2)

24. `backend/src/schemas/ragSchemas.js`, `backend/src/schemas/asesoriaSchemas.js`, `backend/src/schemas/adminSchemas.js`, `backend/src/schemas/webhookSchemas.js` (`Create`).
25. `backend/src/services/cuentaService.js`, `backend/src/services/ragService.js`, `backend/src/services/asesoriaService.js`, `backend/src/services/adminService.js`, `backend/src/services/auditoriaService.js` (`Create`): baja atómica Ley N.º 8968, RAG 2 pasos (`websearch_to_tsquery` -> `OR` + fail-closed), asesoría opt-in revocable, administración con protección del último admin y auditoría solo lectura.
26. `backend/src/services/ia/auditorContratosAgent.js`, `backend/src/services/ia/comparadorComerciosAgent.js`, `backend/src/services/ia/estrategaAmortizacionAgent.js`, `backend/src/services/ia/consejeroRagAgent.js`, `backend/src/services/ia/reportesEjecutivosAgent.js`, `backend/src/services/ia/cumplimientoLey8968Agent.js` (`Create`): completar los 6 agentes restantes (Agente 3 con intersección `executed_tools` + respaldo SQL; los otros 5 delegando en `agentesConfig.js` + `groqClient.js`).
27. `backend/src/controllers/cuentaController.js`, `ragController.js`, `asesoriaController.js`, `adminController.js`, `auditoriaController.js`, `webhooksController.js` y `backend/src/routes/cuentaRoutes.js`, `ragRoutes.js`, `asesoriaRoutes.js`, `adminRoutes.js`, `auditoriaRoutes.js`, `webhooksRoutes.js` (`Create`), montados en `backend/src/app.js` (`Modify`).
28. `backend/tests/unit/comparadorFilter.test.js`, `backend/tests/integration/authCsrf.test.js`, `backend/tests/integration/rbacAntiIdor.test.js`, `backend/tests/integration/analisisDegradacion.test.js`, `backend/tests/integration/bajaLey8968.test.js` (`Create`).

*   **Checkpoint Fase 3:** `cd backend && npx jest --coverage` aprueba todas las pruebas unitarias e integración (`DATABASE_URL_TEST` + mocks externos) cumpliendo `>= 85%` de cobertura de ramas en los 3 módulos críticos.

### Fase 4 — Workflows n8n sin PII y Cron Diario en GitHub Actions (Hito 2)

29. `workflows-n8n/docker-compose.yml`, `workflows-n8n/.env.example` (`Create`): n8n Docker con PostgreSQL persistente (`n8n` en Neon), `N8N_ENCRYPTION_KEY`, `EXECUTIONS_DATA_SAVE_ON_SUCCESS=none` y `EXECUTIONS_DATA_PRUNE=true` (`1 h`).
30. `workflows-n8n/01-onboarding-gobernanza.json`, `workflows-n8n/02-sincronizacion-bccr-alerta.json`, `workflows-n8n/03-baja-anonimizada-ley8968.json` (`Create`): los 3 workflows exportados sin PII, autenticados con `X-N8N-Secret`.
31. `.github/workflows/cron-bccr-diario.yml` (`Create`): cron diario `0 14 * * *` (`8:00 a. m. CST (UTC-6)`) invocando `POST ${{ secrets.N8N_WF2_WEBHOOK_URL }}` con cabecera `X-N8N-Secret: ${{ secrets.N8N_WEBHOOK_SECRET }}` y verificación de status HTTP `2xx`.

*   **Checkpoint Fase 4:** Disparo manual de WF1, WF2 y WF3 validando HTTP `2xx`, actualización `UPSERT` en `tipos_cambio` y ausencia total de `email`/`nombre` en ejecuciones de n8n.

### Fase 5 — Frontend Responsivo en React + Vite (Hito 2)

32. `frontend/package.json`, `frontend/package-lock.json`, `frontend/vite.config.js`, `frontend/vercel.json`, `frontend/.env.example`, `frontend/index.html`, `frontend/src/main.jsx`, `frontend/src/App.jsx`, `frontend/src/styles/tokens.css`, `frontend/src/styles/global.css` (`Create`): dependencias fijadas (`react`, `react-dom`, `react-router-dom`, `browser-image-compression`, `react-markdown`), proxy local `/api` en `vite.config.js` y rewrite `/api/:path*` en `vercel.json`.
33. `frontend/src/context/AuthContext.jsx`, `frontend/src/services/apiClient.js`, `frontend/src/utils/imageCompressor.js` (`Create`): sesión en memoria + temporizador inactividad 25 min (`25 * 60 * 1000`), `credentials: 'include'`, `X-CSRF-Token`, soporte `FormData` y compresión con `browser-image-compression` (`maxWidthOrHeight: 1024`, `maxSizeMB: 1`).
34. `frontend/src/components/PrivateRoute.jsx`, `frontend/src/components/RoleRoute.jsx`, `frontend/src/components/Navbar.jsx`, `frontend/src/components/DtiBadge.jsx`, `frontend/src/components/DatoPorValidarBadge.jsx`, `frontend/src/components/FormularioConfirmacionEscaneo.jsx`, `frontend/src/components/ModalConsentimientoAsesor.jsx`, `frontend/src/components/ModalBajaCuenta.jsx` (`Create`): navegación por rol, confirmación de campos faltantes/baja confianza y modales explícitos de consentimiento/baja sin `dangerouslySetInnerHTML`.
35. `frontend/src/pages/LandingPage.jsx`, `frontend/src/pages/LoginPage.jsx`, `frontend/src/pages/RegistroPage.jsx`, `frontend/src/pages/LegalPage.jsx`, `frontend/src/pages/DeudorDashboardPage.jsx`, `frontend/src/pages/CuentaDeudorPage.jsx`, `frontend/src/pages/EscanerCreditoPage.jsx`, `frontend/src/pages/DetalleAnalisisPage.jsx`, `frontend/src/pages/ConsejeroRagPage.jsx`, `frontend/src/pages/AsesorBandejaPage.jsx`, `frontend/src/pages/AdminPanelPage.jsx`, `frontend/src/pages/AuditorPanelPage.jsx` (`Create`): 12 páginas responsivas consolidadas (`design-taste-frontend` en `LandingPage.jsx`; `frontend-desing` en vistas autenticadas).

*   **Checkpoint Fase 5:** `cd frontend && npm run build` sin errores + inspección responsiva en escritorio y móvil.

### Fase 6 — Despliegue Público HTTPS y Plan de Producción (Hito 2 — 9 dic)

36. `docs/entregables/plan-de-produccion.md` (`Create`) y actualización final de `README.md`, `CHANGELOG.md`, `SECURITY.md`, `bitacora_agente.md` (`Modify`): documentación de los 18 apartados del Plan de Producción con evidencias en vivo.

*   **Priorización de contingencia (P0 vs P1)**: Todo lo listado en Fases 1–6 corresponde al núcleo **P0** obligatorio. Si existe retraso el 6 de diciembre, se difieren a **P1** únicamente el historial visual multi-simulación en `DetalleAnalisisPage` y refinamientos cosméticos secundarios, manteniendo intactos los 4 roles, 8 agentes, 3 workflows n8n, baja Ley N.º 8968 y suite Jest.

### Verification Plan

*   **Empaquetado frontend (`build`)**: `cd frontend && npm run build`.
*   **Migraciones reversibles y auditoría de esquema SQL**:
    ```bash
    cd backend
    NODE_ENV=test npx sequelize-cli db:migrate
    NODE_ENV=test npx sequelize-cli db:migrate:undo:all
    NODE_ENV=test npx sequelize-cli db:migrate
    NODE_ENV=test npx sequelize-cli db:seed:all
    psql "$DATABASE_URL_TEST" -f ../.agents/skills/backend-postgres-guardian/scripts/audit_schema.sql
    ```
    *Nota*: `audit_schema.sql` verifica 11 reglas (PKs, FKs sin índice, PK compuestas, columnas numeradas, listas/ARRAY, `*_nombre`, `FLOAT/DOUBLE`, `ON DELETE CASCADE`, `ENUM` huérfanos, tamaño y `SequelizeMeta`).
*   **Pruebas unitarias e integración con cobertura**: `cd backend && npm test` y `cd backend && npx jest --coverage` (`>= 85%` de cobertura de ramas en `motorFinancieroService.js`, `piiMasker.js` y `comparadorComerciosAgent.js`; `DATABASE_URL_TEST` real y mocks de Groq/BCCR/Hacienda/Resend/n8n).
*   **Auditorías estáticas y gobernanza (previas a cada PR)**:
    *   `node .github/governance-pack/verificar-pack.mjs`
    *   `node .agents/skills/backend-postgres-guardian/scripts/lint-backend.js`
    *   `node .agents/skills/seguridad-web-express/scripts/audit-web-security.mjs`
*   **Verificación E2E en Producción HTTPS (Vercel + Render + Neon + Railway)**:
    1.  Registro en Vercel comprobando en DevTools cookie `__Host-sid` (`HttpOnly`, `Secure`, `SameSite=Lax`) vía `/api/*` y recepción de correo de bienvenida desde Resend.
    2.  Escaneo móvil/PC comprobando carga `< 1 MB`, checkbox PII, despeje de TIR implícita, estado tributario de Hacienda y narrativa Agente 6.
    3.  Comparador Agente 3 verificando enlaces `https://` reales (`rel="noopener noreferrer"`), simulador de abonos extra y consulta RAG con citas.
    4.  Opt-in y revocación de `asesor_financiero`, sincronización BCCR (manual + WF2) y panel de solo lectura del `auditor_gobernanza`.
    5.  Baja definitiva `DELETE /api/cuenta` verificando `401` inmediato en `GET /api/auth/yo` con la cookie previa y ausencia de PII en ejecuciones de n8n.

--------------------------------------------------------------------------------

*Drafted and Resolved with EGM*
