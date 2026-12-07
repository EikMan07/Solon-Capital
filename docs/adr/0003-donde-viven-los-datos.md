# ADR-0003: Persistencia en Supabase PostgreSQL (3FN), transferencia mínima sin PII hacia Groq/n8n y baja física atómica bajo Ley N.º 8968

- Estado: Aceptado
- Fecha: 2026-11-26
- Decide: Eiker Manuel Abarca Murillo (@EikMan07), Arquitecto y Desarrollador Full-Stack

## Contexto

Solón Capital almacena cuentas de usuario, condiciones socioeconómicas (`ingreso_neto_mensual`, `gastos_fijos_mensuales`, `deudas_actuales`), análisis crediticios, consentimientos legales y bitácoras de IA, e interactúa con Groq API (EE. UU.), Resend, n8n, el Banco Central de Costa Rica (BCCR) y el Ministerio de Hacienda. El artículo 3 de la Ley N.º 8968 clasifica la condición socioeconómica como dato sensible, y su artículo 5 y derecho de supresión exigen consentimiento informado, minimización, seguridad y borrado efectivo.

## Decisión

- **Residencia de datos y topología**: todos los datos persistentes viven en **Supabase PostgreSQL** (SSL obligatorio en producción, conectado vía **Session Pooler IPv4** en el puerto `5432` para compatibilidad con egress IPv4 de Render): esquema `public` (15 tablas de dominio en 3FN en 9 migraciones reversibles) para la aplicación y esquema `n8n` para la persistencia de n8n en **Railway**. El backend Express corre en **Render** (`TRUST_PROXY_HOPS=2`), el frontend React/Vite en **Vercel** con rewrite mismo origen `/api/:path*` (habilitando cookie `__Host-sid` `HttpOnly`, `Secure`, `SameSite=Lax` y sesión solo en memoria en `AuthContext.jsx`), y los correos transaccionales salen únicamente desde Express vía API HTTPS (puerto 443) de **Resend**.
- **Justificación legal de datos sensibles (arts. 3 y 5 Ley N.º 8968)**: `ingreso_neto_mensual`, `gastos_fijos_mensuales` y `deudas_actuales` son imprescindibles para calcular la capacidad real de pago (DTI y Excedente Libre Residual) solicitada por el propio titular, bajo aceptación explícita de Términos y Política de Privacidad al registrarse. No se solicita ni almacena la cédula física del deudor.
- **Lo único que sale a terceros**:
  - **Hacia Groq API**: `piiMasker.js` redacta correos, teléfonos, nombres y cédulas físicas de 9 dígitos antes de enviar texto o escribir logs, preservando cédulas jurídicas (`3-\d{3}-\d{6}`). Para el Agente 1, la imagen comprimida en navegador (`<= 1024px`, `< 1 MB`) se transfiere temporalmente desde memoria RAM tras marcar un checkbox obligatorio de privacidad ("Confirmo que la foto no muestra nombre, cédula ni teléfono") y se descarta al responder HTTP (`0 s` de retención en disco o BD).
  - **Hacia n8n (Railway)**: los 3 workflows operan con **cero PII**, `EXECUTIONS_DATA_SAVE_ON_SUCCESS=none` y `EXECUTIONS_DATA_PRUNE=true` (`1 h`). WF1 recibe solo `{ hash_usuario, version_consentimiento }`, WF2 envía solo la señal cambiaria para que Express despache las alertas USD vía Resend, y WF3 recibe únicamente `{ solicitud_id, hash_anonimo, fecha_baja }`.
- **Acceso por rol y baja definitiva atómica (`DELETE /api/cuenta`)**: el `asesor_financiero` solo accede a un caso cuando el deudor otorgó explícitamente `consentimientos_legales.tipo = 'acompanamiento_asesor'` y no lo ha revocado. Al solicitar eliminación confirmando contraseña con `bcryptjs`, Express retiene el correo solo en RAM temporal, ejecuta en transacción SQL ACID la anonimización irreversible de `bitacora_agentes_ia` y `consentimientos_legales` (`usuario_id = NULL` + `hash_usuario_anonimo`), inserta `solicitudes_eliminacion` (sin `usuario_id`) y ejecuta `DELETE FROM usuarios` (`ON DELETE CASCADE` sobre deudas, análisis, simulaciones, comparaciones y casos). Tras el `COMMIT`, intenta enviar el correo de confirmación vía Resend (si falla marca `completada_sin_correo` sin revertir la baja), limpia RAM y cookie, y `authMiddleware` rechaza con `401` cualquier JWT previo al instante (junto con `token_version` en `logout` y techo absoluto de 8 h).

## Alternativas descartadas

- **Enviar correos de bienvenida, alertas USD o bajas desde n8n**: descartada porque retendría correos personales y deudas sensibles en ejecuciones de n8n y duplicaría clientes de correo; además los PaaS gratuitos bloquean puertos SMTP salientes.
- **Almacenar JWT en `localStorage` o usar borrado lógico reteniendo PII en `usuarios`**: descartada por exposición XSS y por incumplir la supresión efectiva exigida en la baja definitiva bajo la Ley N.º 8968.

## Consecuencias

Centraliza toda la consistencia ACID y el envío de PII en Express, evita fugas de datos hacia n8n y consolida el esquema en 15 tablas normalizadas en 3FN. Exige mantener el proxy `/api/*` en Vercel junto a `TRUST_PROXY_HOPS=2` en Render para conservar cookies `__Host-sid` de mismo origen y `rateLimit` fiable por IP y usuario.

## Cómo se verifica

- Migraciones `001` a `009` en `backend/src/migrations/` y auditoría con `.agents/skills/backend-postgres-guardian/scripts/audit_schema.sql`.
- Pruebas en `backend/tests/unit/piiMasker.test.js`, `backend/tests/integration/bajaLey8968.test.js`, `backend/tests/integration/rbacAntiIdor.test.js` y `backend/tests/integration/authCsrf.test.js`.
