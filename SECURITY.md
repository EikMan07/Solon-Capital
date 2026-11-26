# Política de Seguridad — Solón Capital

## Reporte de Vulnerabilidades

Si identificas una vulnerabilidad de seguridad o fuga potencial de privacidad, repórtala de forma privada a través de un aviso de seguridad en GitHub al mantenedor del repositorio (`@EikMan07`) antes de divulgar detalles públicamente. No incluyas credenciales, tokens ni datos personales en reportes ni commits.

## Controles de Seguridad y Privacidad Implementados por Diseño

* **OWASP Top 10:2025**:
  * Autenticación con `bcryptjs` (12 rondas, longitud validada `8..72` bytes), JWT `HS256` en cookie `__Host-sid` (`HttpOnly`, `Secure`, `SameSite=Lax`, sin `localStorage`/`sessionStorage`), `token_version` revocable en PostgreSQL y techo absoluto de sesión de 8 horas (NIST SP 800-63B-4).
  * Defensa anti-CSRF en capas (`verificarOrigen` + `X-CSRF-Token` en `src/middlewares/csrf.js` después de `authMiddleware`), autorización RBAC en servidor (`deudor`, `asesor_financiero`, `administrador`, `auditor_gobernanza`), respuestas `404` anti-IDOR, validación Zod `.strict()`, `helmet()`, `cors` con origen explícito, `TRUST_PROXY_HOPS=2` y `rateLimit` por IP y `req.usuario.id`.
  * Prevención XSS prohibiendo `dangerouslySetInnerHTML` y deshabilitando HTML crudo en `react-markdown`.
* **OWASP Top 10 LLM**:
  * Delimitación `` `<UNTRUSTED_DATA>` `` con escape previo de etiquetas de cierre (LLM01).
  * Enmascaramiento de PII mediante `piiMasker.js` antes de llamar a Groq o registrar logs, más descarte en RAM de imágenes tras su extracción (LLM02).
  * Matemática financiera determinista en código y filtro literal de URLs `https://` contra `executed_tools` en el Agente 3 (LLM09).
  * Cuotas acotadas (`max_tokens`, `rateLimit` por usuario, 1 reintento máximo `<= 2 s` y degradación controlada) frente a `429` (LLM10).
* **Ley N.º 8968 de Costa Rica**:
  * Minimización estricta (sin solicitar cédula física al usuario deudor ni almacenar fotos), consentimientos versionados, acceso opt-in revocable del asesor financiero, cero PII hacia n8n (`EXECUTIONS_DATA_SAVE_ON_SUCCESS=none`), y baja definitiva atómica (`DELETE` físico en `usuarios` + anonimización irreversible de bitácoras y consentimientos).
