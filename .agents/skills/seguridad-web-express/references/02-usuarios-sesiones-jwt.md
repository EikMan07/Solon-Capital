# 02. Gestión de Usuarios, Sesiones Seguras y JWT

Referencia técnica extraída de *Seguridad completa en Express* (Secciones 3 y 4) y *Seguridad en Aplicaciones Web* (Autenticación robusta).

---

## 1. Ciclo de vida de una cuenta

Cada etapa es una superficie de ataque y debe tener controles propios:

1. **Registro:** Validar esquema de entrada, comprobar política de contraseñas y hashear (Argon2id/bcrypt).
2. **Verificación de correo:** Enlace/token de un solo uso con expiración antes de habilitar la cuenta (`u.verificado`).
3. **Inicio de sesión:** Límite de intentos (IP + cuenta), respuesta genérica y tiempo constante.
4. **MFA:** Segundo factor (Passkey/WebAuthn o TOTP) + códigos de respaldo hasheados.
5. **Recuperación de contraseña:** Token aleatorio de un solo uso con expiración corta.
6. **Cambios sensibles:** Cambio de correo, contraseña o MFA exige **reautenticación**.
7. **Baja / eliminación de cuenta:** Revocar inmediatamente todas las sesiones y refresh tokens activos.

**Regla general para acciones sensibles:** Cambiar correo, contraseña o MFA, o eliminar la cuenta, siempre debe:
1. Pedir **reautenticación**.
2. **Notificar por correo** al usuario.
3. **Invalidar las demás sesiones** (y refresh tokens) cuando corresponda.

---

## 2. Inicio de sesión sin filtrar información

- **Mensaje genérico:** Devolver exactamente el mismo error (`"Credenciales inválidas"`) tanto si el correo no existe como si la contraseña falla o la cuenta no está verificada (previene enumeración de usuarios).
- **Tiempo constante:** Si el usuario no existe, ejecutar igualmente `argon2.verify(HASH_FALSO, clave)` para evitar ataques de temporización (timing attacks) que revelen cuentas existentes.
- **Regenerar la sesión:** Llamar a `req.session.regenerate(...)` al autenticar exitosamente para prevenir **fijación de sesión (Session Fixation)**.
- **Registrar intentos y alertas:** Auditar logins exitosos y fallidos y disparar alertas ante picos de fallos (OWASP A09), sin registrar nunca contraseñas ni tokens.

### Implementación de referencia (`routes/auth.routes.js`)

```js
router.post("/login", limiteLogin, async (req, res) => {
  const { correo, clave } = esquemaLogin.parse(req.body);
  const u = await db.usuarios.porCorreo(correo);

  // Verificar siempre, aunque el usuario no exista (tiempo constante)
  const hash = u?.hash ?? HASH_FALSO;
  const ok = await argon2.verify(hash, clave);

  if (!u || !ok || !u.verificado) {
    return res.status(401).json({ error: "Credenciales inválidas" });
  }

  req.session.regenerate((err) => {
    if (err) return res.sendStatus(500);
    req.session.usuarioId = u.id;
    req.session.rol = u.rol;
    res.json({ ok: true });
  });
});
```

---

## 3. Recuperación de contraseña y límite de intentos

### Rate limiting por IP y por cuenta (`middlewares/limites.js`)

```js
import rateLimit from "express-rate-limit";

export const limiteLogin = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  limit: 5,                 // intentos por IP
  standardHeaders: "draft-7",
  legacyHeaders: false,
});
```

- Complementar el límite por IP con un **límite por cuenta** (bloqueo progresivo/temporal tras varios fallos sobre el mismo usuario, evitando bloqueos permanentes que habiliten DoS).

### Flujo seguro de recuperación (`routes/recuperar.routes.js`)

```js
const token = crypto.randomBytes(32).toString("base64url");
const hash = crypto.createHash("sha256").update(token).digest("hex");

await db.resets.crear({
  usuarioId,
  hash,
  expira: Date.now() + 30 * 60 * 1000, // 30 minutos
});
// Responder igual exista o no el correo:
// "Si el correo existe, enviamos instrucciones"
```

Reglas obligatorias del token de recuperación:
- **Entropía:** 32 bytes aleatorios (`crypto.randomBytes(32)`).
- **Almacenamiento:** Enviar el token en claro por correo, pero guardar en BD **únicamente su hash SHA-256**.
- **Expiración y un solo uso:** Expira en ≤30 minutos y se borra/invalida inmediatamente al utilizarse.
- **Respuesta idéntica:** No revelar si el correo está registrado.
- **Post-cambio:** Invalidar todas las sesiones y refresh tokens activos, y notificar por correo del cambio realizado.

---

## 4. Autenticación multifactor (MFA)

Orden de fortaleza recomendado:

1. **Passkeys (WebAuthn / FIDO2):** Llaves criptográficas ligadas al dispositivo y dominio. **Resistentes a phishing** — la opción más fuerte.
2. **TOTP (RFC 6238):** Códigos temporales de 6 dígitos en app autenticadora (Google Authenticator, Authy, 1Password, etc.). Buena opción general.
3. **SMS o correo electrónico:** Mejor que nada, pero vulnerables a **SIM swapping** y phishing. Usar solo como último recurso.

**Requisitos complementarios obligatorios de MFA:**
- Emitir **códigos de respaldo de un solo uso**, almacenados en base de datos **con hash**.
- El proceso de recuperación de MFA debe ser **tan seguro como el propio MFA** (de lo contrario se convierte en el eslabón débil).

---

## 5. Sesiones con estado frente a JWT

| Aspecto | Sesión (cookie + servidor) | JWT (token firmado) |
| :--- | :--- | :--- |
| **Dónde vive el estado** | En el servidor (Redis, BD) | Dentro del token, en el cliente |
| **Cerrar sesión / revocar** | Inmediato (se borra la sesión en el servidor) | Difícil: válido hasta expirar, salvo lista de revocación / rotación |
| **Escalabilidad** | Requiere almacén compartido (Redis/BD) | Cualquier servicio con la clave pública/secreta puede verificar |
| **Riesgo principal** | CSRF si la cookie no está protegida | Robo del token por XSS si se guarda en el navegador (`localStorage`) |
| **Ideal para** | Aplicaciones web de un solo dominio | APIs, apps móviles y arquitecturas con varios servicios |

---

## 6. `express-session` configurado de forma segura

```js
import session from "express-session";

app.set("trust proxy", 1); // Necesario detrás de reverse proxy (Nginx, Render, Railway, Cloudflare)

app.use(session({
  name: "sid", // No usar el nombre por defecto connect.sid
  secret: process.env.SESSION_SECRET,
  store: redisStore, // Redis o almacén en BD; NUNCA MemoryStore en producción
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,              // JS del navegador no puede leer la cookie
    secure: true,                // Solo viaja por HTTPS
    sameSite: "lax",             // "lax" o "strict" reducen CSRF
    maxAge: 8 * 60 * 60 * 1000,  // Expiración acotada (ej. 8 horas)
  },
}));

app.post("/logout", (req, res) =>
  req.session.destroy(() => res.clearCookie("sid").sendStatus(204))
);
```

Checklist rápido de sesiones:
- `httpOnly: true`, `secure: true` (en prod/HTTPS) y `sameSite: "lax"` o `"strict"`.
- `app.set("trust proxy", 1)` si existe proxy TLS intermedio.
- Almacén externo (Redis / PostgreSQL), nunca `MemoryStore` en producción.
- `resave: false`, `saveUninitialized: false` y `name` personalizado.
- Logout destruye la sesión en servidor **y** limpia la cookie en el cliente.

---

## 7. JWT: Anatomía, emisión, verificación y renovación

### Anatomía (`header.payload.firma`)
- **Header:** `{ "alg": "HS256", "typ": "JWT" }`
- **Payload:** `{ "sub": "42", "rol": "admin", "iss": "api.miapp.com", "aud": "miapp-web", "iat": ..., "exp": ... }`
- **Firma:** `HMACSHA256(base64url(header) + "." + base64url(payload), secreto)`

### Emitir y verificar JWT en Express (`middlewares/jwt.js`)

```js
import jwt from "jsonwebtoken";

const SECRETO = process.env.JWT_SECRET; // Mínimo 256 bits aleatorios
const OPC = { issuer: "api.miapp.com", audience: "miapp-web" };

export const firmarAcceso = (u) =>
  jwt.sign(
    { sub: String(u.id), rol: u.rol, emp: u.empresaId },
    SECRETO,
    { ...OPC, algorithm: "HS256", expiresIn: "15m" }
  );

export function requiereJWT(req, res, next) {
  const auth = req.headers.authorization ?? "";
  const [tipo, token] = auth.split(" ");
  if (tipo !== "Bearer" || !token) return res.sendStatus(401);
  try {
    req.user = jwt.verify(token, SECRETO, {
      ...OPC,
      algorithms: ["HS256"], // Algoritmo fijo: evita alg:none y confusión de algoritmos
    });
    next();
  } catch {
    res.sendStatus(401);
  }
}
```

- En arquitecturas de **múltiples servicios**, usar algoritmos asimétricos (**RS256** o **EdDSA**): solo el emisor posee la clave privada y los demás verifican con la clave pública.

### Arquitectura de Access Token + Refresh Token

1. **Login:** Se emiten dos tokens.
2. **Access token:** JWT de vida corta (**≤15 minutos**), guardado **en memoria** del cliente y enviado en `Authorization: Bearer <token>` (o en cookie `HttpOnly` reforzada según arquitectura).
3. **Refresh token:** Token **opaco** aleatorio de vida más larga (ej. **7 días**), guardado en cookie `httpOnly` + `secure` + `sameSite`, almacenando únicamente su **hash** en la base de datos.
4. **Expiración de acceso:** La API devuelve `401`.
5. **`POST /refresh`:** Valida el hash en BD, **rota** el refresh token (invalida el anterior) y emite un nuevo par (access + refresh).
6. **Logout:** Revoca el refresh token en la BD y borra la cookie.
7. **Detección de reutilización (Reuse Detection):** Si llega un refresh token ya consumido/rotado, asumir robo → **revocar toda la familia de tokens** de ese usuario y forzar nuevo inicio de sesión.

### Los 6 errores comunes con JWT (verificar ausencia en auditoría)

1. **No fijar `algorithms` al verificar:** Expone a ataques `alg: "none"` o confusión RS256/HS256.
2. **Secreto débil:** Cadenas cortas o predecibles vulnerables a fuerza bruta offline (exigir ≥256 bits aleatorios).
3. **Guardar tokens en `localStorage` o `sessionStorage`:** Cualquier XSS puede exfiltrarlos trivialmente.
4. **Datos sensibles en el payload:** El payload está en `base64url`, legible por cualquiera sin clave.
5. **No validar `exp`, `iss` y `aud`:** Permite aceptar tokens vencidos o emitidos para otra aplicación.
6. **Sin mecanismo de revocación:** Un token robado sigue siendo válido hasta expirar si no hay vida corta + refresh token revocable o lista de revocación.
