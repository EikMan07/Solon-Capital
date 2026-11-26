# 04. Vulnerabilidades Comunes, CSRF y Endurecimiento de Express

Referencia técnica extraída de *Seguridad en Aplicaciones Web* (Secciones 3 y 4) y *Seguridad completa en Express* (Sección 5).

---

## 1. Prevención de vulnerabilidades frecuentes (OWASP Top 10:2025)

| Vulnerabilidad | Categoría OWASP 2025 | Qué ocurre | Cómo prevenir |
| :--- | :--- | :--- | :--- |
| **Control de acceso roto (IDOR)** | `A01:2025` | Un usuario accede a `/pedidos/124` perteneciente a otro usuario o empresa. | Comprobar **propiedad del recurso** y rol/permiso en el servidor en cada petición; devolver `404` si el recurso no pertenece al solicitante. |
| **SSRF (Server-Side Request Forgery)** | `A01:2025` | El servidor realiza peticiones HTTP a URLs suministradas por el usuario (ej. webhooks, avatares, previews) alcanzando red interna o metadatos cloud (`169.254.169.254`). | Validar esquema (`https:`), lista blanca de dominios permitidos, resolver DNS y bloquear rangos privados/loopback/link-local; deshabilitar redirecciones ciegas. |
| **Configuración insegura** | `A02:2025` | Errores verbosos, CORS abierto (`*` con credenciales), cabeceras ausentes, cookies sin flags, `MemoryStore` en producción. | `helmet()`, CORS restringido a orígenes explícitos, almacén externo de sesiones y secretos fuera del código. |
| **Cadena de suministro** | `A03:2025` | Dependencias desactualizadas con CVEs, ausencia de lockfile o paquetes comprometidos. | Commitear lockfile (`package-lock.json`/`pnpm-lock.yaml`), ejecutar `npm audit` en CI, usar `npm ci` y fijar versiones confiables. |
| **Inyección SQL (SQLi)** | `A05:2025` | La entrada del usuario altera y se ejecuta como código SQL. | Usar **consultas parametrizadas** (`$1`, `?`) o un **ORM** (Sequelize/Prisma/TypeORM) sin concatenar strings. |
| **Cross-Site Scripting (XSS)** | `A05:2025` | Se inyecta y ejecuta JavaScript malicioso en el navegador de la víctima. | Escapar toda salida, usar `textContent` en lugar de `innerHTML` (o sanitizar estrictamente) y aplicar **Content-Security-Policy (CSP)**. |
| **CSRF** | `A01:2025` / `A06:2025` | Un sitio externo fuerza una acción autenticada aprovechando cookies enviadas automáticamente. | Tokens anti-CSRF, cookies `SameSite=Lax/Strict`, verificación de `Origin`/`Referer` y no usar `GET` para cambiar estado. |
| **Fallos de autenticación** | `A07:2025` | Fuerza bruta, relleno de credenciales, contraseñas débiles o sesiones secuestradas. | Argon2id/bcrypt, MFA/Passkeys, cookies `HttpOnly/Secure/SameSite`, regeneración de ID de sesión, rate limiting, bloqueo progresivo y mensajes genéricos. |
| **Integridad de software y datos** | `A08:2025` | Deserialización insegura (`eval`/`new Function`), webhooks o datos firmados aceptados sin verificar firma, scripts CDN sin SRI. | Verificar firmas HMAC/criptográficas en webhooks y tokens, prohibir `eval`/`new Function` sobre entradas, usar SRI (`integrity=`) en scripts externos. |
| **Registro y monitoreo deficiente** | `A09:2025` | Ataques pasan desapercibidos o los logs filtran credenciales/tokens. | Auditar logins, fallos repetidos y cambios de privilegios con alertas; redactar secretos y PII de todos los logs. |
| **Manejo inadecuado de excepciones** | `A10:2025` | Un error no capturado deja la app en modo *fail-open* (permite acceso al fallar una validación), corrompe transacciones o filtra `err.stack`. | Diseñar **fail-closed** (ante fallo, denegar), capturar errores async hacia middleware centralizado `(err, req, res, next)`, evitar `catch {}` vacíos y devolver mensajes genéricos en prod. |

### Ejemplos de código: Vulnerable vs Seguro

#### Inyección SQL

```js
// VULNERABLE
db.query("SELECT * FROM users WHERE email = '" + email + "'");

// SEGURO (consulta parametrizada)
db.query("SELECT * FROM users WHERE email = $1", [email]);
```

#### Cross-Site Scripting (XSS)

```js
// VULNERABLE
comentario.innerHTML = textoUsuario;

// SEGURO
comentario.textContent = textoUsuario;
```

Cabecera HTTP complementaria:
```http
Content-Security-Policy: default-src 'self'
```

---

## 2. CSRF (Cross-Site Request Forgery)

### Qué es y cómo ocurre el ataque

Un ataque CSRF engaña al navegador de un usuario autenticado para que envíe una petición legítima que el usuario nunca quiso realizar. Como el navegador adjunta automáticamente las cookies de sesión del dominio destino, el servidor cree que la acción fue voluntaria.

**Requisitos del ataque:**
1. Autenticación basada en cookies enviadas automáticamente.
2. Acción con parámetros predecibles que modifica estado (transferir, cambiar email/contraseña, borrar datos).
3. Ausencia de verificación adicional del origen de la petición.

**Anatomía en 4 pasos:**
1. La víctima inicia sesión en `banco.com` y recibe cookie de sesión.
2. Sin cerrar sesión, visita `sitio-malicioso.com`.
3. Esa página envía en secreto un formulario HTML `POST` (a menudo en iframe oculto) con `document.getElementById("f").submit()`.
4. El navegador adjunta la cookie; el banco ejecuta la transferencia. El atacante no necesita leer la respuesta: busca el **efecto secundario** (cambio de estado).

### Cuatro defensas contra CSRF (defensa en capas)

1. **Token anti-CSRF (patrón sincronizador):** Valor criptográfico aleatorio (`crypto.randomBytes(32)`) ligado a la sesión, incluido en formularios (`_csrf`) o cabecera (`X-CSRF-Token`) y validado por el servidor en cada petición mutable (`POST`, `PUT`, `PATCH`, `DELETE`). Un sitio externo no puede leerlo por la política del mismo origen (SOP).
2. **Cookies `SameSite`:** Con `SameSite=Lax` o `Strict`, el navegador no envía la cookie en peticiones `POST` iniciadas desde otro sitio.
3. **Verificar cabeceras `Origin` y `Referer`:** En métodos que cambian estado, rechazar peticiones cuyo `Origin` (o `Referer`) no coincida con los orígenes permitidos de la app.
4. **Double Submit Cookie:** El token viaja tanto en una cookie como en una cabecera/campo del formulario y el servidor verifica que coincidan (útil en arquitecturas sin estado de sesión en servidor; preferir versión firmada con HMAC).

> **Regla complementaria:** **Nunca** usar peticiones `GET` para realizar cambios de estado (crear, modificar, eliminar, cerrar sesión con efectos no seguros).

### Implementación de referencia en Express

```js
import crypto from "node:crypto";

// 1. Generar un token por sesión
app.use((req, res, next) => {
  if (!req.session.csrf) {
    req.session.csrf = crypto.randomBytes(32).toString("hex");
  }
  res.locals.csrf = req.session.csrf;
  next();
});

// 2. Validar en POST, PUT, PATCH y DELETE (idealmente usando crypto.timingSafeEqual)
function verificarCSRF(req, res, next) {
  const t = req.body._csrf || req.get("X-CSRF-Token");
  if (!t || !req.session.csrf) {
    return res.status(403).send("Token CSRF inválido");
  }
  const a = Buffer.from(String(t));
  const b = Buffer.from(String(req.session.csrf));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(403).send("Token CSRF inválido");
  }
  next();
}

// 3. Incluir en formularios HTML o cabecera X-CSRF-Token en fetch/axios:
// <input type="hidden" name="_csrf" value="<%= csrf %>">

// 4. Cookie de sesión segura:
// cookie: { httpOnly: true, secure: true, sameSite: "lax" }
```

---

## 3. Endurecimiento de la aplicación Express

Seis controles de perímetro y operación indispensables:

1. **`helmet()`:** Configura automáticamente cabeceras de seguridad (`Content-Security-Policy`, `Strict-Transport-Security` / HSTS, `X-Content-Type-Options: nosniff`, `X-Frame-Options`, etc.) y oculta `X-Powered-By`.
2. **CORS restringido:** Lista explícita de orígenes permitidos. **Nunca** usar `origin: "*"` (ni reflejar ciegamente cualquier origen) cuando `credentials: true` está habilitado.
   ```js
   app.use(helmet());
   app.use(cors({
     origin: ["https://app.miapp.com"],
     credentials: true,
   }));
   ```
3. **CSRF en cookies:** Combinar `sameSite: "lax"`/`"strict"` con token anti-CSRF y verificación de `Origin` en rutas que modifican datos.
4. **Validación estricta de entradas:** Esquemas con **Zod** (o Joi) aplicados a `req.body`, `req.params` y `req.query` antes de ejecutar lógica de negocio (previene inyecciones y mass-assignment).
5. **Manejo centralizado de errores:** Devolver mensajes genéricos al cliente; **nunca** exponer `err.stack`, detalles de SQL ni rutas internas en producción.
6. **Logs y alertas de seguridad (OWASP A09):** Registrar inicios de sesión (éxito/fallo), cambios de roles/permisos, accesos denegados y picos anómalos. **Nunca** registrar contraseñas, hashes, cookies, tokens JWT/OAuth ni datos personales innecesarios.
