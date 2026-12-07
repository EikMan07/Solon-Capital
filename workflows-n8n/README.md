# Workflows n8n sin PII — Solón Capital

Esta carpeta aloja la capa de automatización asíncrona de **Solón Capital** ejecutada sobre **n8n** (`docker.io/n8nio/n8n:1.80.3`) en **Render (Oregon US West)** (`https://solon-capital-n8n.onrender.com`, health check `GET /healthz` -> `200 {"status":"ok"}`) y respaldada por un esquema dedicado `n8n` en **Supabase PostgreSQL** (Session Pooler IPv4 `:5432`). Su propósito es desacoplar tareas de gobernanza, sincronización diaria y auditoría externa respecto de la lógica transaccional crítica del backend Express (`https://solon-capital-api.onrender.com`), preservando tanto la consistencia ACID de las operaciones financieras como la privacidad estricta exigida por la **Ley N.º 8968** de Costa Rica.

---

## Principios de Privacidad y Seguridad (ADR-0003 y Ley N.º 8968)

- **Cero PII en n8n**: Express envía todos los correos transaccionales directamente mediante **Resend API HTTPS (puerto 443)**. Ninguno de los tres workflows recibe, procesa ni almacena direcciones de correo electrónico, nombres personales, teléfonos, cédulas físicas ni detalles individuales de deudas.
- **Retención mínima por diseño con trazabilidad auditada**: los tres flujos y el contenedor están configurados con `EXECUTIONS_DATA_SAVE_ON_SUCCESS=all` (`saveDataSuccessExecution: "all"`), `EXECUTIONS_DATA_SAVE_ON_ERROR=all`, `EXECUTIONS_DATA_SAVE_MANUAL_EXECUTIONS=false`, `EXECUTIONS_DATA_PRUNE=true` y `EXECUTIONS_DATA_MAX_AGE=1` (purga automática después de 1 hora). Al existir **cero PII** en todas las entradas y salidas, se habilita la verificación en la pestaña `Executions` sin comprometer la privacidad.
- **Autenticación máquina-a-máquina**: cada webhook verifica en tiempo de ejecución mediante un nodo condicional estricto que la cabecera HTTP `X-N8N-Secret` coincida exactamente con la variable de entorno `N8N_WEBHOOK_SECRET`. Si falta o no coincide, el flujo responde inmediatamente con HTTP `401` (`{"error":"UNAUTHORIZED_WEBHOOK"}`).

---

## Resumen Ejecutivo de los 3 Workflows

| Workflow | Archivo JSON | Ruta Webhook | Quién lo dispara | Qué hace en resumen | Datos que maneja (Cero PII) |
| --- | --- | --- | --- | --- | --- |
| **WF1 — Onboarding y Gobernanza** | `01-onboarding-gobernanza.json` | `POST /webhook/solon-onboarding` | Backend Express (`authService.registrarUsuario` vía `n8nClientService.notificarOnboarding`) tras confirmar el registro en PostgreSQL | Registra y valida el evento de alta de cuenta aplicando una lista blanca estricta que descarta cualquier dato personal no permitido | `evento`, `rol`, `fecha` (salida: `ok`, `workflow`, `evento`, `rol`, `fecha_registro`, `pii_detectada`, `procesado_en`) |
| **WF2 — Sincronización Diaria BCCR y Alerta Cambiaria** | `02-sincronizacion-bccr-alerta.json` | `POST /webhook/solon-bccr-diario` | GitHub Actions (`.github/workflows/cron-bccr-diario.yml`) todos los días a las `14:00 UTC` (`8:00 a. m.` hora de Costa Rica) o por disparo manual `workflow_dispatch` | Orquesta la actualización diaria del tipo de cambio oficial del dólar del BCCR (indicadores 317 compra y 318 venta) en Express y resume únicamente cifras numéricas agregadas | Entrada: `origen`; salida: `fecha`, `compra_usd`, `venta_usd`, `variacion_pct`, `alertas_enviadas`, `estado` (y `codigo_http_backend` si hay error `502`) |
| **WF3 — Auditoría de Baja Anonimizada Ley N.º 8968** | `03-baja-anonimizada-ley8968.json` | `POST /webhook/solon-baja-ley8968` | Backend Express (`cuentaService.eliminarCuentaDefinitiva` vía `n8nClientService.notificarBajaUsuario`) tras completar la supresión definitiva | Verifica y acusa recibo del comprobante anónimo de supresión de cuenta para cerrar la trazabilidad externa sin revelar la identidad del titular | `solicitud_id`, `hash_anonimo` (SHA-256 de 64 caracteres hexadecimales), `fecha_baja` (salida incluye `auditado_en`) |

---

## Explicación Detallada de cada Workflow

### WF1 — Onboarding y Gobernanza sin PII (`01-onboarding-gobernanza.json`)

**En palabras simples**

Cada vez que una persona se registra en Solón Capital, el backend registra la cuenta y el consentimiento legal de forma segura y envía el correo de bienvenida directamente por Resend. Luego notifica de manera asíncrona a WF1 únicamente que hubo un nuevo registro y con qué rol, dejando trazabilidad operativa de incorporación sin que ningún dato personal salga hacia n8n.

**Cómo funciona paso a paso**

1. **Disparo en Express**: `authService.registrarUsuario` crea el usuario, asigna el rol `deudor` y guarda el consentimiento informado dentro de una transacción SQL. Una vez confirmada la transacción, dispara en paralelo el correo de bienvenida por Resend HTTPS y la llamada asíncrona `n8nClientService.notificarOnboarding` (timeout `4000 ms`, sin reintentos para no retrasar el alta).
2. **`Webhook Onboarding`**: recibe la petición `POST /webhook/solon-onboarding` con `responseMode: "responseNode"`.
3. **`Validar X-N8N-Secret`**: compara de forma estricta `$json.headers['x-n8n-secret']` contra `$env.N8N_WEBHOOK_SECRET`. Si no coincide, deriva a **`Responder 401 Unauthorized`** con HTTP `401`.
4. **`Sanitizar y Validar Cero PII`**: aplica una lista blanca estricta que conserva únicamente `evento` (`usuario_registrado` o `evento_desconocido`), `rol` (validado contra `deudor`, `asesor_financiero`, `administrador`, `auditor_gobernanza`) y `fecha`. Cualquier otro atributo recibido en el cuerpo es descartado por completo.
5. **`Responder 200 Onboarding`**: devuelve HTTP `200` con el acuse sanitizado y `pii_detectada: false`.

**Entrada esperada y salida devuelta**

Entrada enviada por Express (`POST /webhook/solon-onboarding`, cabecera `X-N8N-Secret`):

```json
{
  "evento": "usuario_registrado",
  "fecha": "2026-11-30T14:00:00.000Z",
  "rol": "deudor"
}
```

Salida exitosa (HTTP `200`):

```json
{
  "ok": true,
  "workflow": "WF1_ONBOARDING_GOBERNANZA",
  "evento": "usuario_registrado",
  "rol": "deudor",
  "fecha_registro": "2026-11-30T14:00:00.000Z",
  "pii_detectada": false,
  "procesado_en": "2026-11-30T14:00:00.120Z"
}
```

Salida ante secreto ausente o inválido (HTTP `401`):

```json
{
  "error": "UNAUTHORIZED_WEBHOOK"
}
```

**Por qué se diseñó así**

Separar el registro transaccional en Express de la señalización en n8n garantiza que una caída temporal del orquestador nunca impide crear cuentas ni compromete el registro del consentimiento informado. Además, al emitir el correo de bienvenida desde Express vía Resend y aplicar una lista blanca estricta en WF1, se impide estructuralmente que nombres o correos electrónicos entren a n8n.

---

### WF2 — Sincronización Diaria BCCR y Alerta Cambiaria sin PII (`02-sincronizacion-bccr-alerta.json`)

**En palabras simples**

Todos los días a las `8:00 a. m.` hora de Costa Rica (`14:00 UTC`), este flujo actualiza automáticamente en la base de datos el tipo de cambio oficial del dólar del Banco Central de Costa Rica (compra indicador 317 y venta indicador 318). Si la variación diaria supera el umbral configurado por administración, el propio backend Express alerta por correo a los usuarios con deudas activas en dólares, devolviendo a n8n únicamente el resumen numérico agregado.

**Cómo funciona paso a paso**

1. **Programación en GitHub Actions**: `.github/workflows/cron-bccr-diario.yml` se ejecuta automáticamente cada día con `cron: '0 14 * * *'` (`8:00 a. m.` CST) y también admite ejecución manual mediante `workflow_dispatch`. Envía `POST` hacia `N8N_WF2_WEBHOOK_URL` con `X-N8N-Secret` y cuerpo `{"origen":"github_actions_cron"}`.
2. **`Webhook Cron BCCR`**: recibe la petición `POST /webhook/solon-bccr-diario`.
3. **`Validar X-N8N-Secret`**: verifica el secreto compartido; si falla, **`Responder 401 Unauthorized`** devuelve HTTP `401`.
4. **`Invocar Backend BCCR`**: realiza una petición `POST` hacia `{{ $env.BACKEND_URL }}/api/webhooks/n8n/sincronizar-bccr` con cabecera `X-N8N-Secret`, cuerpo `{"origen":"n8n_wf2_cron"}`, timeout de `10000 ms`, `fullResponse: true` y `neverError: true`.
5. **Ejecución en Express**: `webhooksController.sincronizarBccr` consulta el BCCR (indicadores 317 y 318), actualiza la tabla `tipos_cambio` en PostgreSQL y compara la variación porcentual diaria contra `variacion_cambiaria_alerta_pct` en `parametros_sistema`. Solo si se supera el umbral, Express envía alertas por Resend directamente a titulares con deudas activas en `USD` y retorna únicamente métricas agregadas sin correos ni nombres.
6. **`Evaluar Respuesta Backend`**: verifica si el `statusCode` del backend está en el rango `200` a `299`:
   - **Rama exitosa**: **`Formatear Resumen Anonimizado`** clasifica `estado` como `alerta_cambiaria_emitida` (si `alertas_enviadas > 0`) o `sincronizado_sin_alerta`, y **`Responder 200 BCCR`** responde HTTP `200`.
   - **Rama de error**: **`Formatear Fallo Degradado`** construye una respuesta estructurada con `estado: "error_backend_bccr"` y `codigo_http_backend`, y **`Responder 502 Backend Error`** responde HTTP `502`.

**Entrada esperada y salida devuelta**

Entrada enviada por GitHub Actions (`POST /webhook/solon-bccr-diario`, cabecera `X-N8N-Secret`):

```json
{
  "origen": "github_actions_cron"
}
```

Salida exitosa (HTTP `200`):

```json
{
  "ok": true,
  "workflow": "WF2_BCCR_DIARIO",
  "fecha": "2026-11-30",
  "compra_usd": 503.1,
  "venta_usd": 510.85,
  "variacion_pct": 0.42,
  "alertas_enviadas": 0,
  "estado": "sincronizado_sin_alerta"
}
```

Salida ante fallo del backend (HTTP `502`):

```json
{
  "ok": false,
  "workflow": "WF2_BCCR_DIARIO",
  "fecha": null,
  "compra_usd": null,
  "venta_usd": null,
  "variacion_pct": null,
  "alertas_enviadas": 0,
  "estado": "error_backend_bccr",
  "codigo_http_backend": 503
}
```

**Por qué se diseñó así**

1. **Lectura instantánea con degradación controlada**: al persistir el tipo de cambio diario en `tipos_cambio`, los análisis de crédito en el escáner leen la cotización al instante sin bloquearse esperando al BCCR; si el registro supera 72 horas sin actualizarse, la plataforma lo señala explícitamente con `[DATO POR VALIDAR]`.
2. **Cero PII en n8n**: Express consulta en su propia base de datos qué deudores tienen obligaciones activas en dólares y despacha las alertas directamente vía Resend; n8n únicamente conoce el conteo `alertas_enviadas`.
3. **Puntualidad sin depender de contenedores en reposo**: delegar el reloj diario a GitHub Actions garantiza disparo puntual a las `8:00 a. m.` hora de Costa Rica incluso si el servicio web estuvo inactivo durante la noche.

---

### WF3 — Auditoría de Baja Anonimizada Ley N.º 8968 (`03-baja-anonimizada-ley8968.json`)

**En palabras simples**

Cuando un usuario ejerce su derecho de supresión y elimina definitivamente su cuenta, este workflow recibe un comprobante estrictamente anónimo con un identificador cifrado en SHA-256 para dejar constancia externa de cumplimiento legal, sin saber nunca quién era la persona que solicitó la baja.

**Cómo funciona paso a paso**

1. **Supresión atómica en Express**: en `cuentaService.eliminarCuentaDefinitiva`, Express anonimiza `bitacora_agentes_ia` y `consentimientos_legales` (`usuario_id = NULL` + `hash_usuario_anonimo`), crea el registro en `solicitudes_eliminacion` y ejecuta el `DELETE` físico sobre `usuarios` (`ON DELETE CASCADE` sobre deudas, análisis, simulaciones, comparaciones, casos y preferencias). Luego intenta enviar el correo final de confirmación por Resend sin revertir ni bloquear la baja si el correo falla.
2. **Notificación asíncrona con reintento**: Express invoca `n8nClientService.notificarBajaUsuario` hacia `N8N_WF3_URL` con timeout de `4000 ms` y 1 reintento automático tras `2000 ms`.
3. **`Webhook Baja Ley 8968`**: recibe la petición `POST /webhook/solon-baja-ley8968`.
4. **`Validar X-N8N-Secret`**: verifica el secreto compartido; si falla, **`Responder 401 Unauthorized`** devuelve HTTP `401`.
5. **`Validar Payload Estricto Ley 8968`**: comprueba que `solicitud_id` sea un entero positivo, que `hash_anonimo` sea un hash SHA-256 válido de 64 caracteres hexadecimales (`/^[a-f0-9]{64}$/i`) y que `fecha_baja` sea una fecha válida. Descarta cualquier otro campo adicional.
6. **`Payload Valido`**:
   - **Rama válida**: **`Responder 200 Baja Auditada`** devuelve HTTP `200`, permitiendo que Express actualice `solicitudes_eliminacion.webhook_n8n_enviado = true`.
   - **Rama inválida**: **`Responder 400 Bad Request`** rechaza con HTTP `400` y `{"error":"PAYLOAD_BAJA_INVALIDO"}`.

**Entrada esperada y salida devuelta**

Entrada enviada por Express (`POST /webhook/solon-baja-ley8968`, cabecera `X-N8N-Secret`; WF3 filtra por lista blanca únicamente `solicitud_id`, `hash_anonimo` y `fecha_baja`):

```json
{
  "solicitud_id": 12,
  "hash_anonimo": "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
  "fecha_baja": "2026-11-30T15:00:00.000Z"
}
```

Salida exitosa (HTTP `200`):

```json
{
  "ok": true,
  "workflow": "WF3_BAJA_LEY_8968",
  "solicitud_id": 12,
  "hash_anonimo": "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
  "fecha_baja": "2026-11-30T15:00:00.000Z",
  "auditado_en": "2026-11-30T15:00:00.180Z"
}
```

Salida ante contrato incompleto o inválido (HTTP `400`):

```json
{
  "error": "PAYLOAD_BAJA_INVALIDO"
}
```

**Por qué se diseñó así**

La Ley N.º 8968 exige suprimir los datos personales cuando el titular lo solicita, pero también conviene contar con evidencia técnica auditable de que la baja fue procesada. El uso de un `hash_anonimo` SHA-256 irreversible y la validación estricta de las tres claves en WF3 permiten conciliar `solicitudes_eliminacion.webhook_n8n_enviado = true` sin conservar ni transmitir ningún dato que permita reidentificar al exusuario.

---

## Guía de Configuración y Despliegue (Local y Producción)

### 1. Preparar el esquema `n8n` en Supabase PostgreSQL

Ejecutar una sola vez sobre el SQL Editor de **Supabase** antes del primer arranque para aislar las tablas internas de n8n del esquema `public` de Solón Capital (y conectar vía **Session Pooler IPv4** en el puerto `5432`):

```sql
CREATE SCHEMA IF NOT EXISTS n8n;
```

### 2. Arranque local (Docker o instalación directa)

**Opción A — Con Docker Compose (recomendada para paridad con producción):**

1. Copiar `workflows-n8n/.env.example` a `workflows-n8n/.env` (ignorado automáticamente por `.gitignore`) y completar las variables de Supabase PostgreSQL (Session Pooler IPv4 `:5432`), `N8N_ENCRYPTION_KEY`, `BACKEND_URL` y `N8N_WEBHOOK_SECRET`.
2. Levantar el contenedor en puerto `5678`:

```bash
cd workflows-n8n
docker compose up -d
```

**Opción B — Arranque local directo con `n8n start` (sin Docker):**

Antes de iniciar `n8n start`, definir en la misma sesión de terminal las tres variables obligatorias que consumen los nodos de WF1, WF2 y WF3:

```powershell
$env:N8N_WEBHOOK_SECRET="<N8N_WEBHOOK_SECRET>"
$env:N8N_BLOCK_ENV_ACCESS_IN_NODE="false"
$env:BACKEND_URL="http://localhost:5000"
n8n start
```

### 3. Despliegue en Render (Producción `v1.0.0`)

Desplegado como Web Service Docker en **Render (Oregon US West)** con la imagen oficial `docker.io/n8nio/n8n:1.80.3`:

- **URL pública verificada:** `https://solon-capital-n8n.onrender.com`
- **Health check:** `GET https://solon-capital-n8n.onrender.com/healthz` (`200 {"status":"ok"}`)
- **Base de datos:** **Supabase PostgreSQL** mediante **Session Pooler IPv4 (`:5432`)** sobre el esquema aislado `DB_POSTGRESDB_SCHEMA=n8n`
- **Variables de operación y privacidad:** las definidas en `workflows-n8n/.env.example` con `BACKEND_URL=https://solon-capital-api.onrender.com`, `EXECUTIONS_DATA_SAVE_ON_SUCCESS=all`, `EXECUTIONS_DATA_PRUNE=true`, `EXECUTIONS_DATA_MAX_AGE=1` y `N8N_BLOCK_ENV_ACCESS_IN_NODE=false`
- **Nota operativa:** en el plan gratuito de Render, el servicio puede requerir entre **30 y 50 segundos** de arranque en frío tras un periodo de inactividad.

### 4. Importar y activar los 3 workflows

En la interfaz web de n8n (`https://solon-capital-n8n.onrender.com`, opción `Import from File...`):

1. Importar `01-onboarding-gobernanza.json` (`POST /webhook/solon-onboarding`) y activarlo/publicarlo.
2. Importar `02-sincronizacion-bccr-alerta.json` (`POST /webhook/solon-bccr-diario`) y activarlo/publicarlo.
3. Importar `03-baja-anonimizada-ley8968.json` (`POST /webhook/solon-baja-ley8968`) y activarlo/publicarlo.

### 5. Conectar variables de producción verificadas

- En **Render** (Backend Express, `https://solon-capital-api.onrender.com`):
  - `N8N_WF1_URL` = `https://solon-capital-n8n.onrender.com/webhook/solon-onboarding`
  - `N8N_WF3_URL` = `https://solon-capital-n8n.onrender.com/webhook/solon-baja-ley8968`
  - `N8N_WEBHOOK_SECRET` = secreto compartido configurado en Render API, Render n8n y GitHub Actions (sin exponer valores en el repositorio)
- En **Render** (Orquestador n8n, `https://solon-capital-n8n.onrender.com`):
  - `BACKEND_URL` = `https://solon-capital-api.onrender.com`
  - `N8N_WEBHOOK_SECRET` = mismo secreto compartido
- En **GitHub Repository Secrets** (consumidos por `.github/workflows/cron-bccr-diario.yml`, verificado en vivo `HTTP 200` el `2026-12-07`):
  - `N8N_WF2_WEBHOOK_URL` = `https://solon-capital-n8n.onrender.com/webhook/solon-bccr-diario`
  - `N8N_WEBHOOK_SECRET` = mismo secreto compartido

---

## Cómo Probar y Visualizar los Flujos en Local

### Diferencia entre `Production URL` y `Test URL`

- **`Production URL` (`/webhook/...`)**: corresponde a los flujos activos/publicados que escuchan continuamente en segundo plano (por ejemplo `http://localhost:5678/webhook/solon-onboarding`). Es la ruta que utilizan Express y GitHub Actions.
- **`Test URL` (`/webhook-test/...`)**: se activa únicamente durante una corrida manual al pulsar `Execute workflow` / `Listen for test event` dentro del editor visual de n8n (por ejemplo `http://localhost:5678/webhook-test/solon-bccr-diario`) y muestra el paso de datos nodo por nodo en pantalla.

### Trazabilidad efímera en `Executions` sin PII y purga automática

Por cumplimiento de la **Ley N.º 8968** y **ADR-0003**, los tres archivos JSON definen `"saveDataSuccessExecution": "all"` respaldado por `EXECUTIONS_DATA_SAVE_ON_SUCCESS=all`, `EXECUTIONS_DATA_PRUNE=true` y `EXECUTIONS_DATA_MAX_AGE=1` en Docker Compose. Esto permite inspeccionar cada ejecución exitosa en la pestaña `Executions` de n8n únicamente con metadatos técnicos sin datos personales (`rol`, `fecha`, tasas agregadas o `hash_anonimo`), purgados automáticamente al cabo de **1 hora**.

Para validar la trazabilidad en cualquier corrida:

1. Dispara el webhook correspondiente (por ejemplo `POST /webhook/solon-onboarding` o `POST /webhook/solon-bccr-diario`).
2. Abre la pestaña **Executions** del flujo en n8n y verifica la entrada registrada con cero datos personales.
3. Transcurrida **1 hora** (`EXECUTIONS_DATA_MAX_AGE=1`), la tarea de limpieza automática (`EXECUTIONS_DATA_PRUNE=true`) elimina las ejecuciones vencidas.

### Pruebas reproducibles en local (reemplaza `<N8N_WEBHOOK_SECRET>` por tu secreto local)

**1. Probar WF1 (respuesta esperada HTTP `200` con `pii_detectada: false`):**

```bash
curl -i -X POST http://localhost:5678/webhook/solon-onboarding \
  -H "Content-Type: application/json" \
  -H "X-N8N-Secret: <N8N_WEBHOOK_SECRET>" \
  -d '{"evento":"usuario_registrado","fecha":"2026-11-30T14:00:00.000Z","rol":"deudor"}'
```

**2. Probar WF2 exitoso (HTTP `200`) y rechazo por secreto inválido (HTTP `401`):**

```bash
# Corrida autorizada (requiere Backend Express activo en http://localhost:5000)
curl -i -X POST http://localhost:5678/webhook/solon-bccr-diario \
  -H "Content-Type: application/json" \
  -H "X-N8N-Secret: <N8N_WEBHOOK_SECRET>" \
  -d '{"origen":"prueba_local"}'

# Prueba negativa de seguridad (respuesta esperada: HTTP 401 UNAUTHORIZED_WEBHOOK)
curl -i -X POST http://localhost:5678/webhook/solon-bccr-diario \
  -H "Content-Type: application/json" \
  -H "X-N8N-Secret: secreto_incorrecto" \
  -d '{"origen":"prueba_local"}'
```

**3. Probar WF3 directamente (HTTP `200`) o mediante baja definitiva desde Express:**

```bash
curl -i -X POST http://localhost:5678/webhook/solon-baja-ley8968 \
  -H "Content-Type: application/json" \
  -H "X-N8N-Secret: <N8N_WEBHOOK_SECRET>" \
  -d '{"solicitud_id":1,"hash_anonimo":"0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef","fecha_baja":"2026-11-30T15:00:00.000Z"}'
```

**4. Verificación SQL en PostgreSQL (`tipos_cambio` y `solicitudes_eliminacion`):**

```sql
-- Confirmar actualización más reciente del tipo de cambio tras WF2
SELECT fecha, compra_usd, venta_usd, variacion_pct, fuente, created_at
FROM tipos_cambio
ORDER BY fecha DESC
LIMIT 5;

-- Confirmar acuse de WF3 tras una baja definitiva (webhook_n8n_enviado = true)
SELECT id, hash_usuario_anonimo, estado, webhook_n8n_enviado, ejecutada_en
FROM solicitudes_eliminacion
ORDER BY id DESC
LIMIT 5;
```
