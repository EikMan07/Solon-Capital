# Checklist Maestro de Auditoría de Seguridad Web y Express

Usa este checklist para auditar sistemáticamente una página web (backend Express + frontend) frente a todas las recomendaciones de las presentaciones *Seguridad completa en Express* y *Seguridad en Aplicaciones Web*.

Marca cada control como:
- `[x]` **Cumple** (con evidencia archivo:línea)
- `[~]` **Parcial** (falta endurecer o cubrir rutas)
- `[ ]` **No cumple** (ausente o vulnerable)
- `[N/A]` **No aplica** (justificar por arquitectura)

---

## Dominio 1 — Fundamentos y Defensa en Capas

| ID | Control a verificar | Qué revisar en el proyecto | Severidad |
| :--- | :--- | :--- | :---: |
| **F-01** | **Orden AuthN → AuthZ en servidor** | Toda ruta privada ejecuta primero middleware de autenticación (`401`) y luego de autorización (`403`) en el servidor, en cada petición. | Crítico |
| **F-02** | **HTTPS y HSTS activos** | Redirección/exigencia de HTTPS en producción y cabecera `Strict-Transport-Security` (vía `helmet` o reverse proxy); sin envío de credenciales por HTTP. | Crítico |
| **F-03** | **Defensa en capas en orden correcto** | Flujo de middleware: TLS/proxy → perímetro (`helmet`, CORS, rate limit) → validación de entrada → autenticación → autorización → datos. | Alto |
| **F-04** | **Separación Hash / Cifrado / Codificación** | No se confunde Base64/JWT firmado con cifrado; no se usa cifrado reversible para contraseñas ni hash rápido para secretos débiles. | Alto |

---

## Dominio 2 — Contraseñas y Criptografía

| ID | Control a verificar | Qué revisar en el proyecto | Severidad |
| :--- | :--- | :--- | :---: |
| **C-01** | **Hash seguro de contraseñas** | Uso de **Argon2id** (`memoryCost >= 19456` KiB / 19 MiB, `timeCost >= 2`, `parallelism: 1`) o **bcrypt** (coste ≥ 10, cuidando límite de 72 bytes). Cero uso de MD5, SHA-1 o SHA-256 para contraseñas. | Crítico |
| **C-02** | **Soporte de rehash al actualizar parámetros** | Con Argon2, verificación de `argon2.needsRehash()` en logins exitosos (o estrategia equivalente de migración de coste). | Bajo |
| **C-03** | **Longitud de contraseñas NIST SP 800-63B-4** | Mínimo **15 caracteres** si es único factor (o **≥8** si se combina con MFA) y soporte de al menos **64 caracteres** máximos sin truncamiento silencioso. | Alto |
| **C-04** | **Buenas prácticas NIST (sin antipatrones)** | Se permite pegar (`paste`) y gestores de contraseñas; **no** se imponen reglas de composición arbitrarias (mayúscula+símbolo), rotación periódica forzada, pistas ni preguntas de seguridad. | Medio |
| **C-05** | **Verificación contra contraseñas filtradas** | Comprobación contra listas de contraseñas comprometidas (ej. HIBP k-anonymity o lista local de comunes/filtradas) en registro y cambio de clave. | Medio |
| **C-06** | **Cifrado en reposo con AES-256-GCM** | Datos sensibles que deben releerse (PII sensible, tokens de terceros) cifrados con `aes-256-gcm`, IV aleatorio único de **12 bytes** por operación (`randomBytes(12)`) y verificación de `authTag` (16 bytes). | Alto |
| **C-07** | **Gestión de secretos fuera del repositorio** | Claves (`DATA_KEY`, `JWT_SECRET`, `SESSION_SECRET`, credenciales BD/OAuth) cargadas solo desde variables de entorno/KMS, `.env` en `.gitignore`, sin secretos hardcodeados. | Crítico |

---

## Dominio 3 — Ciclo de Vida de Usuarios y MFA

| ID | Control a verificar | Qué revisar en el proyecto | Severidad |
| :--- | :--- | :--- | :---: |
| **U-01** | **Verificación de cuenta en registro** | Enlace/token de un solo uso con expiración para confirmar correo (`u.verificado`) antes de conceder acceso completo. | Medio |
| **U-02** | **Login sin enumeración (mensaje genérico)** | Respuesta idéntica (`401`, ej. `"Credenciales inválidas"`) si el correo no existe, la clave falla o la cuenta no está verificada. | Alto |
| **U-03** | **Login en tiempo constante** | Cuando el usuario no existe, se ejecuta verificación contra un `HASH_FALSO` precomputado para evitar timing attacks. | Medio |
| **U-04** | **Regeneración de sesión al autenticar** | Al completar el login con sesiones, se invoca `req.session.regenerate()` para evitar fijación de sesión. | Alto |
| **U-05** | **Rate limiting en login (IP y cuenta)** | `express-rate-limit` (ej. 5 intentos / 15 min por IP) complementado con bloqueo temporal/progresivo por cuenta. | Crítico |
| **U-06** | **Recuperación de contraseña segura** | Token aleatorio de 32 bytes (`randomBytes(32)`), guardado en BD **solo como hash SHA-256**, expira en ≤30 min, un solo uso, respuesta idéntica exista o no el correo. | Crítico |
| **U-07** | **Invalidación y aviso tras cambio/recuperación** | Tras cambiar o recuperar contraseña (o dar de baja la cuenta), se invalidan todas las sesiones y refresh tokens activos y se notifica por correo. | Alto |
| **U-08** | **Reautenticación en acciones sensibles** | Cambiar correo, contraseña, configuración MFA o eliminar cuenta exige reautenticación previa. | Alto |
| **U-09** | **Autenticación multifactor (MFA)** | Soporte de **Passkeys (WebAuthn/FIDO2)** (ideal) o **TOTP** (RFC 6238); evitar SMS/correo como método principal. | Medio |
| **U-10** | **Códigos de respaldo y recuperación MFA seguros** | Códigos de respaldo de un solo uso almacenados con hash; proceso de recuperación de MFA con el mismo nivel de garantía que el MFA. | Medio |

---

## Dominio 4 — Sesiones y Cookies (si usa sesiones con estado)

| ID | Control a verificar | Qué revisar en el proyecto | Severidad |
| :--- | :--- | :--- | :---: |
| **S-01** | **Flags seguros en cookies de sesión/auth** | `httpOnly: true`, `secure: true` (en prod/HTTPS), `sameSite: "lax"` o `"strict"` y `maxAge` acotado. | Crítico |
| **S-02** | **Configuración endurecida de `express-session`** | Nombre de cookie personalizado (`name: "sid"`), `resave: false`, `saveUninitialized: false`, `app.set("trust proxy", 1)` detrás de proxy. | Alto |
| **S-03** | **Almacén externo en producción** | Uso de Redis o BD (`connect-redis`, `connect-pg-simple`, etc.); prohibido `MemoryStore` por defecto en producción. | Alto |
| **S-04** | **Logout completo** | Destruye la sesión en el servidor (`req.session.destroy`) **y** elimina la cookie en el navegador (`res.clearCookie`). | Alto |

---

## Dominio 5 — JWT y Tokens de Renovación (si usa JWT)

| ID | Control a verificar | Qué revisar en el proyecto | Severidad |
| :--- | :--- | :--- | :---: |
| **J-01** | **Secreto robusto o criptografía asimétrica** | Secreto HMAC de ≥256 bits aleatorios en servidor; usar `RS256` o `EdDSA` si múltiples servicios verifican tokens. | Crítico |
| **J-02** | **Algoritmo fijo en verificación** | `jwt.verify(token, key, { algorithms: ["HS256"] })` explícito; inmune a `alg: "none"` y confusión de algoritmos. | Crítico |
| **J-03** | **Expiración corta y validación de claims** | Access token expira en ≤15 min (`expiresIn: "15m"`), y se validan obligatoriamente `exp`, `issuer` (`iss`) y `audience` (`aud`). | Alto |
| **J-04** | **Sin datos sensibles en payload** | El payload solo contiene identificadores mínimos (`sub`, `rol`, `emp`), jamás contraseñas, PII sensible ni secretos. | Alto |
| **J-05** | **Almacenamiento seguro en el cliente** | Prohibido guardar tokens en `localStorage` o `sessionStorage`. Access token en memoria del cliente (o cookie `HttpOnly` reforzada) y refresh token en cookie `HttpOnly`. | Crítico |
| **J-06** | **Refresh token opaco, hasheado, rotado y revocable** | Refresh token opaco (ej. 7 días) guardado con hash en BD, rotado en cada `POST /refresh` y revocado en logout. | Alto |
| **J-07** | **Detección de reutilización de refresh token** | Si se presenta un refresh token ya consumido/rotado, se revoca toda la familia de tokens del usuario y se fuerza nuevo login. | Alto |

---

## Dominio 6 — OAuth 2.0 y OpenID Connect (si usa login/autorización delegada)

| ID | Control a verificar | Qué revisar en el proyecto | Severidad |
| :--- | :--- | :--- | :---: |
| **O-01** | **Flujo Authorization Code + PKCE** | Uso obligatorio de PKCE (`code_verifier` + `code_challenge`) incluso en clientes confidenciales; prohibidos flujos obsoletos (`Implicit` y `Password/ROPC`). | Crítico |
| **O-02** | **Validación de `state` y `redirect_uri` exactas** | Se genera y valida un `state` aleatorio en el callback; las `redirect_uri` están registradas de forma exacta, sin comodines. | Crítico |
| **O-03** | **Scopes mínimos y separación Access vs ID Token** | Se piden únicamente los `scopes` necesarios; el `ID token` solo lo consume el cliente para identidad y **nunca** se envía como Bearer a la API. | Alto |
| **O-04** | **Almacenamiento y validación OAuth/OIDC** | Tokens gestionados con cookies `HttpOnly` o BFF (nunca `localStorage`), validando firma, `iss`, `aud` y `exp` sobre HTTPS obligatorio. | Alto |

---

## Dominio 7 — Autorización: Roles, Permisos y Propiedad

| ID | Control a verificar | Qué revisar en el proyecto | Severidad |
| :--- | :--- | :--- | :---: |
| **A-01** | **Mínimo privilegio y denegar por defecto** | Un rol desconocido o una ruta sin permiso explícito devuelve `403 Forbidden`; nadie recibe permisos sobrantes. | Crítico |
| **A-02** | **Control de acceso en servidor (RBAC/ABAC/ReBAC)** | Middlewares explícitos (`requiereRol` / `requierePermiso` / políticas ABAC o ReBAC) aplicados en cada endpoint protegido, nunca solo ocultamiento en frontend. | Crítico |
| **A-03** | **Protección contra IDOR (propiedad del recurso)** | Toda consulta/edición/borrado por `:id` verifica pertenencia (`recurso.usuarioId === req.user.sub` o `recurso.empresaId === req.user.emp`) y responde `404` si no pertenece. | Crítico |
| **A-04** | **Auditoría y revocación de privilegios** | Se registran cambios de roles/permisos y existe revocación efectiva cuando un usuario pierde permisos o cambia de puesto. | Medio |

---

## Dominio 8 — Vulnerabilidades OWASP Top 10:2025, CSRF y Endurecimiento Express

| ID | Control a verificar | OWASP 2025 | Qué revisar en el proyecto | Severidad |
| :--- | :--- | :---: | :--- | :---: |
| **V-01** | **Prevención de Inyección SQL (SQLi)** | `A05:2025` | Todas las consultas usan parámetros (`$1`, `?`) o ORM seguro; cero concatenación o interpolación de entrada de usuario en SQL. | Crítico |
| **V-02** | **Prevención de XSS y cabecera CSP** | `A05:2025` | Sin asignación directa a `innerHTML`/`outerHTML`/`document.write`/`dangerouslySetInnerHTML` con datos sin sanitizar; uso de `textContent`/escape y `Content-Security-Policy` restrictiva. | Crítico |
| **V-03** | **Defensa anti-CSRF completa** | `A01:2025` | Si usa cookies: token anti-CSRF (`_csrf` / `X-CSRF-Token`, preferiblemente comparado en tiempo constante) + `SameSite=Lax/Strict` + validación de `Origin`/`Referer` en `POST/PUT/PATCH/DELETE`; sin `GET` que cambien estado. | Crítico |
| **V-04** | **Cabeceras de seguridad (`helmet`)** | `A02:2025` | `app.use(helmet())` configurado al inicio de la cadena de middlewares (CSP, HSTS, `X-Content-Type-Options`, ocultar `X-Powered-By`). | Alto |
| **V-05** | **CORS restringido** | `A02:2025` | Lista explícita de orígenes permitidos; nunca `origin: "*"` junto con `credentials: true` ni reflejo ciego del `Origin`. | Alto |
| **V-06** | **Validación de entrada con esquemas (Zod/Joi)** | `A05:2025` / `A06:2025` | Validación estricta de `req.body`, `req.params` y `req.query` antes de controladores/servicios, previniendo inyecciones y mass-assignment. | Alto |
| **V-07** | **Manejo seguro de errores en producción** | `A10:2025` / `A02:2025` | Middleware centralizado `(err, req, res, next)` que devuelve mensajes genéricos al cliente sin `err.stack` ni detalles internos/SQL. | Medio |
| **V-08** | **Logs y alertas de seguridad sin credenciales** | `A09:2025` | Registro de logins, fallos repetidos, accesos denegados y cambios de permisos con alertas ante picos; cero contraseñas, tokens, cookies o secretos en logs. | Alto |
| **V-09** | **Protección contra SSRF en peticiones salientes** | `A01:2025` | Si el servidor hace `fetch`/`axios`/HTTP hacia URLs externas influidas por el usuario: lista blanca de hosts, solo `https:`, bloqueo de IPs privadas/loopback/metadatos (`127.0.0.1`, `169.254.169.254`, `10.0.0.0/8`). | Crítico |
| **V-10** | **Seguridad de la cadena de suministro** | `A03:2025` | Lockfile versionado (`package-lock.json` / `pnpm-lock.yaml` / `yarn.lock`), auditoría periódica de dependencias (`npm audit` sin críticos abiertos) y fuentes confiables. | Alto |
| **V-11** | **Integridad de software y datos** | `A08:2025` | Sin `eval()` / `new Function()` / deserialización insegura con datos no confiables; firmas verificadas en webhooks/tokens; Subresource Integrity (`integrity`) en scripts CDN externos. | Alto |
| **V-12** | **Manejo seguro de condiciones excepcionales (fail-closed)** | `A10:2025` | Errores async capturados correctamente hacia el manejador central; sin bloques `catch {}` vacíos ni *fail-open* en middlewares de auth/autorización; rollback transaccional ante fallos parciales. | Alto |
