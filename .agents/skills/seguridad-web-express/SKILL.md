---
name: seguridad-web-express
description: >-
  Guía de referencia técnica y auditoría con checklist completo de seguridad web
  y Express.js basada en OWASP Top 10:2025, NIST SP 800-63B-4 y OAuth 2.1/OIDC.
  Úsala siempre que el usuario quiera verificar, auditar, revisar, evaluar o
  implementar seguridad en una página web o backend Express: autenticación,
  autorización (RBAC/ABAC/ReBAC, IDOR), contraseñas (Argon2id, bcrypt, políticas
  NIST), cifrado (HTTPS/HSTS, AES-256-GCM), gestión de usuarios y MFA/passkeys,
  sesiones seguras (express-session, cookies HttpOnly/Secure/SameSite), JWT y
  refresh tokens, OAuth 2.0/OpenID Connect con PKCE, prevención de XSS, inyección
  SQL, CSRF, helmet, CORS, rate limiting, validación con Zod o revisión con
  checklist de buenas prácticas de seguridad web.
---

# Seguridad Web y Express — Referencia y Checklist de Auditoría

Esta skill consolida las recomendaciones de las presentaciones **«Seguridad completa en Express»** y **«Seguridad en Aplicaciones Web: Autenticación avanzada y prevención de vulnerabilidades»** en una guía accionable y un sistema de auditoría verificable contra el código real de cualquier aplicación web (frontend + backend Express).

La seguridad no es una función que se añade al final: es una propiedad del diseño que debe verificarse en cada petición y en cada capa, asumiendo que cualquier capa anterior puede fallar.

## Cuándo y cómo usar esta skill

Usa esta skill en dos modos principales (o combinados):

1. **Modo Auditoría / Verificación de Página Web (Checklist):** Cuando el usuario pida comprobar si su proyecto web ya cumple con las recomendaciones de seguridad, auditar vulnerabilidades o revisar qué le falta aplicar.
2. **Modo Referencia / Implementación:** Cuando el usuario pregunte cómo implementar correctamente un control específico (Argon2id, AES-256-GCM, JWT + refresh tokens, OAuth 2.0 + PKCE, RBAC/ABAC/ReBAC, defensa CSRF, endurecimiento de Express, etc.).

## Flujo de auditoría paso a paso

Cuando el usuario solicite verificar una página web o repositorio:

### Paso 1: Reconocimiento automatizado inicial
Ejecuta el script de inspección estática incluido en esta skill apuntando a la raíz del proyecto web (backend y/o frontend):

```bash
node .agents/Skills/seguridad-web-express/scripts/audit-web-security.mjs <ruta-del-proyecto>
```

El script escanea de forma determinística archivos `.js`, `.mjs`, `.cjs`, `.ts`, `.jsx`, `.tsx`, `.html` y `package.json` para detectar hallazgos objetivos (presencia/ausencia de `helmet`, `cors`, `rateLimit`, `argon2`/`bcrypt`, `zod`, configuraciones de cookies, uso de `localStorage` para tokens, `innerHTML`/`dangerouslySetInnerHTML`, concatenación SQL, `jwt.verify` sin `algorithms`, `MemoryStore`, `alg: none`, etc.) con archivo y número de línea.

> El escaneo estático acelera la detección y evita omisiones mecánicas, pero **no sustituye la lectura del código**: un patrón puede estar mitigado en otro middleware o ser un falso positivo, y controles de diseño (como tiempo constante en login, anti-IDOR, políticas NIST o flujo PKCE) requieren inspección directa.

### Paso 2: Cargar las referencias relevantes según el stack del proyecto
Aplica divulgación progresiva: consulta solo los documentos de `references/` necesarios para la auditoría o implementación en curso:

- **Checklist maestro de verificación (leer siempre en auditorías):** [references/checklist-auditoria.md](references/checklist-auditoria.md) — contiene los 47 controles agrupados en 8 dominios (mapeados a OWASP Top 10:2025) con criterio de aprobación, qué buscar en código y nivel de severidad.
- **Fundamentos, OWASP Top 10:2025 completo, Contraseñas y Criptografía:** [references/01-fundamentos-y-criptografia.md](references/01-fundamentos-y-criptografia.md) — AuthN vs AuthZ (401/403), las 10 categorías oficiales de OWASP Top 10:2025 (`A01:2025` a `A10:2025`), defensa en 6 capas, Hash vs Cifrado vs Codificación, Argon2id/bcrypt, NIST SP 800-63B-4, HTTPS/HSTS y AES-256-GCM.
- **Gestión de usuarios, Sesiones y JWT:** [references/02-usuarios-sesiones-jwt.md](references/02-usuarios-sesiones-jwt.md) — ciclo de vida de cuentas, login sin filtración (tiempo constante, regeneración de sesión), recuperación y rate limiting, MFA/passkeys, `express-session` seguro, JWT con algoritmo fijo/`iss`/`aud`, rotación de refresh tokens con detección de reutilización y 6 errores comunes.
- **OAuth 2.0, OpenID Connect y Control de Acceso:** [references/03-oauth-oidc-y-permisos.md](references/03-oauth-oidc-y-permisos.md) — 4 actores OAuth, Authorization Code + PKCE, flujos recomendados vs obsoletos, Access/Refresh/ID tokens, 8 buenas prácticas OAuth, RBAC/ABAC/ReBAC, matriz de permisos, propiedad de recursos (anti-IDOR devolviendo 404) y 4 principios no negociables.
- **Vulnerabilidades OWASP 2025, CSRF y Endurecimiento Express:** [references/04-vulnerabilidades-csrf-express.md](references/04-vulnerabilidades-csrf-express.md) — tabla de prevención mapeada a `A01:2025`–`A10:2025` (IDOR, SSRF, SQLi, XSS, CSRF, AuthN, Misconfig, Supply Chain, Integridad, Excepciones), ejemplos vulnerable vs seguro, anatomía y 4 defensas de CSRF con implementación en Express, `helmet`, CORS, Zod, manejo de errores y logs/alertas (`A09:2025`).

### Paso 3: Inspeccionar el código fuente contra el checklist
Revisa los archivos clave del proyecto (punto de entrada de Express `app.js`/`server.js`, middlewares de auth/seguridad/errores, rutas de login/registro/recuperación/refresh, modelos y consultas a BD, cliente frontend/manejo de tokens/renderizado HTML, configuración de OAuth si aplica) y clasifica cada ítem del checklist en uno de cuatro estados:

| Estado | Símbolo | Significado |
| :--- | :---: | :--- |
| **Cumple** | `[x]` | Verificado en el código fuente con evidencia concreta (archivo y línea). |
| **Parcial** | `[~]` | Implementado de forma incompleta (ej. usa JWT pero no fija `algorithms` ni valida `iss`/`aud`). |
| **No cumple** | `[ ]` | Ausente o implementado de forma vulnerable. |
| **No aplica** | `[N/A]` | El mecanismo no existe en la arquitectura actual (ej. OAuth 2.0 si no hay login delegado o sesiones con cookies si es API pura stateless), justificando brevemente por qué. |

### Paso 4: Entregar el reporte estructurado
Usa siempre esta estructura para que el usuario obtenga visibilidad ejecutiva y un plan de remediación accionable:

```markdown
# Reporte de Auditoría de Seguridad Web

## 1. Resumen Ejecutivo
- **Proyecto analizado:** <nombre / ruta>
- **Stack detectado:** <Express, ORM/SQL, auth por sesiones/JWT/OAuth, frontend>
- **Cumplimiento global:** X / Y controles aplicables cumplidos (Z%)
- **Hallazgos por severidad:** Críticos: N · Altos: N · Medios: N · Bajos: N

## 2. Hallazgos Prioritarios (Críticos y Altos)
Para cada hallazgo:
- **[ID-Control] Título** (`Crítico` / `Alto`)
  - **Evidencia:** `archivo:línea` (o ausencia confirmada en `archivo`)
  - **Riesgo:** Qué puede explotar un atacante (referencia OWASP si aplica)
  - **Solución recomendada:** Cambio concreto alineado con la referencia técnica

## 3. Checklist Completo de Verificación
Tabla o lista agrupada por los 8 dominios de `references/checklist-auditoria.md` indicando estado (`[x]`, `[~]`, `[ ]`, `[N/A]`) y evidencia breve.

## 4. Plan de Remediación Sugerido
Ordenado por impacto y dependencias (primero perímetro/secretos/inyecciones, luego autenticación/autorización, finalmente endurecimiento y monitoreo).
```

## Reglas de calidad durante la auditoría

- **Evidencia real siempre:** Nunca marques un control como `[x]` por suposición; cita el archivo y la línea o símbolo que lo demuestra.
- **Diferencia autenticación de autorización:** Comprueba explícitamente que la app devuelve `401 Unauthorized` cuando falta o falla la identidad, `403 Forbidden` cuando falta el permiso/rol, y `404 Not Found` cuando un recurso pertenece a otro usuario/empresa (para evitar enumeración IDOR).
- **Revisa tanto backend como frontend:** El frontend solo mejora UX ocultando botones; toda autorización debe repetirse en el servidor. En el frontend verifica almacenamiento de tokens (prohibido `localStorage`), prevención de XSS (`textContent`/escape, ausencia de `innerHTML`/`dangerouslySetInnerHTML` sin sanitizar), envío de tokens CSRF y compatibilidad con gestores de contraseñas (permitir pegar).
- **No expongas secretos en el reporte:** Si encuentras llaves, contraseñas o tokens reales en el código, repórtalos indicando archivo y línea, **nunca** pegues el valor secreto completo en el informe ni en logs.
- **Compatibilidad con `backend-postgres-guardian`:** Si el repositorio usa además `backend-postgres-guardian` u otras reglas del proyecto (`AGENTS.md`, `docs/adr/`), señala cualquier divergencia arquitectónica (por ejemplo, `Argon2id` vs `bcrypt`, o JWT en cookie `HttpOnly` + CSRF vs JWT en memoria + refresh token en cookie `HttpOnly`) explicando las ventajas de cada enfoque en lugar de contradecir un ADR aceptado sin aviso.

## Resumen rápido de los 8 dominios del checklist

1. **Fundamentos y Defensa en Capas** (HTTPS/HSTS, orden de middlewares, 401 vs 403, no confiar en el cliente).
2. **Contraseñas y Criptografía** (Argon2id/bcrypt, política NIST SP 800-63B-4, contraseñas filtradas, AES-256-GCM con IV único de 12 bytes, secretos en KMS/env).
3. **Ciclo de Vida de Usuarios y MFA** (verificación de correo, login tiempo constante con mensaje genérico, regeneración de sesión, rate limiting por IP y cuenta, recuperación con token SHA-256 de 30 min, reautenticación en acciones sensibles, MFA/Passkeys + códigos de respaldo).
4. **Sesiones y Cookies** (`express-session` con almacén externo, `trust proxy`, `httpOnly`, `secure`, `sameSite`, `maxAge`, destrucción completa en logout).
5. **JWT y Renovación** (secreto ≥256 bits, algoritmo fijo, expiración corta ≤15m, `iss`/`aud`, sin datos sensibles en payload, no `localStorage`, refresh token opaco en cookie `httpOnly` con hash en BD, rotación y detección de reutilización).
6. **OAuth 2.0 y OpenID Connect** (Authorization Code + PKCE, `state`, redirect URIs exactas, scopes mínimos, sin Implicit/ROPC, ID token nunca usado como Bearer de API, BFF o cookies HttpOnly).
7. **Autorización: Roles, Permisos y Propiedad** (mínimo privilegio, denegar por defecto, RBAC/ABAC/ReBAC en servidor, comprobación de propiedad anti-IDOR con 404, auditoría y revocación).
8. **Prevención de Vulnerabilidades, OWASP 2025, CSRF y Endurecimiento Express** (SQLi/Inyección `A05`, XSS + CSP, SSRF `A01`, defensa CSRF sin GET mutables, `helmet` y CORS `A02`, cadena de suministro `A03`, integridad de software/datos `A08`, validación Zod, manejo seguro/fail-closed de excepciones `A10` y logs/alertas sin credenciales `A09`).
