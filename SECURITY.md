# Política de Seguridad — Solón Capital

## Reporte de Vulnerabilidades

Si identificas una vulnerabilidad de seguridad o fuga potencial de privacidad, repórtala de forma privada a través de un aviso de seguridad en GitHub al mantenedor del repositorio (`@EikMan07`) antes de divulgar detalles públicamente. No incluyas credenciales, tokens ni datos personales en reportes ni commits.

## Versiones y Alcance Actual

| Etapa | Alcance | Estado |
| :--- | :--- | :--- |
| **Primer Avance (Hito 1)** | Arquitectura completa verificada en entorno local (`backend/`, `frontend/`, `workflows-n8n/` y Governance Pack) | Activo y auditado |
| **Segundo Avance (Hito 2)** | Despliegue público HTTPS (`Vercel`, `Render`, `Neon`, `Railway`) | Programado |

## Controles de Seguridad y Privacidad Implementados por Diseño

* **OWASP Top 10:2025**:
  * **Autenticación y Sesión**: contraseñas con `bcryptjs` (12 rondas, longitud validada `8..72` bytes), JWT `HS256` con `issuer`/`audience` fijos en cookie `__Host-sid` (`HttpOnly`, `Secure` en producción, `SameSite=Lax`), contexto de sesión en `AuthContext` estrictamente en memoria (prohibido `localStorage` y `sessionStorage`), `token_version` revocable en PostgreSQL y techo absoluto de sesión de 8 horas (NIST SP 800-63B-4).
  * **CSRF y Origen**: defensa en capas mediante verificación de origen (`verificarOrigen`) más token HMAC validado con `crypto.timingSafeEqual` en `X-CSRF-Token` (`backend/src/middlewares/csrf.js`, ejecutado después de `authMiddleware`).
  * **Autorización e Integridad**: RBAC estricto en servidor y frontend para 4 roles (`deudor`, `asesor_financiero`, `administrador`, `auditor_gobernanza`), respuestas `404` anti-IDOR en consultas y mutaciones (`GET`/`PATCH`/`DELETE`), esquemas Zod `.strict()` en entradas de red, `helmet()` con CSP explícita, `cors` acotado, `TRUST_PROXY_HOPS` configurable y `express-rate-limit` por IP y por usuario.
  * **Uploads y Prevención XSS**: verificación de firma binaria real (magic-bytes JPEG/PNG/WebP) en memoria RAM tanto para escáner de etiquetas (`<= 1 MB`, descarte en `0 s` al responder HTTP) como para avatares opcionales (`<= 512 KB`); prohibido `dangerouslySetInnerHTML` y HTML crudo en `react-markdown`.
  * **Anti-SSRF en Agente 3 (`comparadorComerciosAgent.js`)**: validación de esquema HTTPS público, resolución DNS por salto con bloqueo de rangos IPv4/IPv6 privados o reservados, tope de 3 redirecciones manuales con `AbortController` (`<= 3800 ms`), lectura acotada `<= 24576` bytes, bloqueo de listados genéricos (`esUrlListadoGenerico`, `detectarHtmlListadoGenerico`) y detección de soft-404.
* **OWASP Top 10 LLM**:
  * **LLM01 (Prompt Injection)**: delimitación `` `<UNTRUSTED_DATA>` `` con escape previo de etiquetas de cierre en `groqClient.js` y validación estricta de salida JSON con Zod `.strict()`.
  * **LLM02 (Exposición de PII)**: enmascaramiento previo obligatorio mediante `piiMasker.js` antes de enviar textos a Groq o escribir bitácoras/logs, y procesamiento volátil en RAM para imágenes escaneadas.
  * **LLM09 (Alucinación e Integridad)**: prohibición absoluta de aritmética financiera en IA (`motorFinancieroService.js` determinista), validación literal de URLs `https://` presentes en `executed_tools`, respaldo SQL con PDPs reales verificadas, bloqueo fail-closed por categoría (`detectarCategoriaProducto`, `esAccesorioORepuesto`) y RAG legal en 2 pasos fail-closed sin citas fuera de dominio.
  * **LLM10 (Consumo No Acotado)**: límites `max_tokens`, `rateLimitIa` por usuario, máximo 1 reintento acotado y degradación controlada ante `429` o timeout.
* **Ley N.º 8968 de Costa Rica y Cero PII en n8n**:
  * Minimización de datos (no se solicita cédula de identidad física al usuario deudor ni se almacenan fotos escaneadas), consentimientos informados versionados, acompañamiento opt-in revocable, cero PII hacia los 3 workflows de n8n (`EXECUTIONS_DATA_SAVE_ON_SUCCESS=none`, retención máxima `1 h`, cabecera `X-N8N-Secret`), correo transaccional emitido directamente desde Express vía Resend API HTTPS y baja definitiva atómica (`DELETE /api/cuenta`) con supresión física en `usuarios` y anonimización criptográfica SHA-256 en bitácoras y consentimientos.

## Gestión de Secretos y Auditoría Continua

* Cero secretos reales en Git: `backend/.env`, `workflows-n8n/.env`, `bitacora_agente.md` y `prompts_indicaciones.md` están excluidos en `.gitignore`; el repositorio conserva únicamente plantillas inocuas (`backend/.env.example`, `workflows-n8n/.env.example`) y generadores aleatorios efímeros en pruebas (`backend/tests/setup.js`).
* Controles automatizados en verde previos al primer avance: `node .github/governance-pack/verificar-pack.mjs`, `node .agents/skills/backend-postgres-guardian/scripts/lint-backend.js backend`, y `node .agents/skills/seguridad-web-express/scripts/audit-web-security.mjs` (`0` alertas en `backend/` y `0` alertas en `frontend/`).
