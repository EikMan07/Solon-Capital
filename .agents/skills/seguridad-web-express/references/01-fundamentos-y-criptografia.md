# 01. Fundamentos, OWASP Top 10:2025, Contraseñas y Criptografía

Referencia técnica extraída de *Seguridad completa en Express* (Secciones 1 y 2) y *Seguridad en Aplicaciones Web* (Conceptos base).

---

## 1. Autenticación (AuthN) frente a Autorización (AuthZ)

| Concepto | Pregunta | Mecanismos | Código HTTP si falla |
| :--- | :--- | :--- | :--- |
| **Autenticación (AuthN)** | ¿Quién eres? | Algo que sabes (contraseña), algo que tienes (teléfono, llave), algo que eres (biometría), MFA, passkeys, OpenID Connect. | `401 Unauthorized` |
| **Autorización (AuthZ)** | ¿Qué puedes hacer? | Roles, permisos, políticas (RBAC/ABAC/ReBAC), propiedad del recurso, scopes de OAuth. | `403 Forbidden` (o `404 Not Found` para ocultar recursos ajenos) |

**Regla invariante:** Siempre en este orden — primero se autentica y después se autoriza, **en cada petición** y **en el servidor**.

---

## 2. OWASP Top 10:2025 (Catálogo Completo)

Fuente: `owasp.org/Top10/2025`. Toda auditoría web debe mapear sus hallazgos contra estas 10 categorías oficiales:

| Código | Categoría (ES / EN) | Qué abarca y cómo se mitiga en esta guía | Controles clave |
| :--- | :--- | :--- | :--- |
| **A01:2025** | **Pérdida de Control de Acceso** *(Broken Access Control, incluye SSRF)* | Acceso a datos/acciones ajenas (IDOR), escalada de privilegios, omisión de autorización y **SSRF** (peticiones salientes del servidor hacia destinos controlados por el usuario o redes internas). | `F-01`, `A-01..A-04`, `V-09` |
| **A02:2025** | **Configuración de Seguridad Incorrecta** *(Security Misconfiguration)* | Cabeceras ausentes, CORS permisivo (`*` con credenciales), `MemoryStore` en prod, puertos/servicios innecesarios, flags inseguros en cookies o secretos/valores por defecto. | `S-01..S-03`, `V-04`, `V-05` |
| **A03:2025** | **Fallas en la Cadena de Suministro de Software** *(Software Supply Chain Failures)* | Dependencias vulnerables, sin lockfile, paquetes comprometidos o repositorios/herramientas de build sin verificación. | `V-10` |
| **A04:2025** | **Fallas Criptográficas** *(Cryptographic Failures)* | Tráfico sin HTTPS/HSTS, contraseñas con hashes rápidos (MD5/SHA-1/SHA-256), cifrado sin autenticación (CBC/ECB), reutilización de IV o claves expuestas en el repositorio. | `F-02`, `F-04`, `C-01..C-07` |
| **A05:2025** | **Inyección** *(Injection)* | Inyección SQL (SQLi), XSS, inyección de comandos/NoSQL/plantillas por concatenar entradas sin parametrizar ni escapar. | `V-01`, `V-02`, `V-06` |
| **A06:2025** | **Diseño Inseguro** *(Insecure Design)* | Falta de controles de seguridad desde el diseño (ausencia de defensa en capas, flujos de recuperación o cambio sensibles sin reautenticación, confianza en el cliente). | `F-03`, `U-06..U-08`, `O-01..O-04` |
| **A07:2025** | **Fallas de Autenticación** *(Authentication Failures)* | Contraseñas débiles, fuerza bruta, enumeración de cuentas, fijación de sesión, falta de MFA, JWT sin algoritmo fijo o tokens robables por `localStorage`. | `U-01..U-10`, `S-04`, `J-01..J-07` |
| **A08:2025** | **Fallas en la Integridad del Software o de los Datos** *(Software or Data Integrity Failures)* | Deserialización insegura, webhooks/tokens/artefactos sin verificación de firma o integridad, scripts externos sin SRI, pipelines CI/CD sin control. | `J-02`, `C-06`, `V-11` |
| **A09:2025** | **Fallas en el Registro, Alerta y Monitoreo de Seguridad** *(Security Logging and Alerting Failures)* | No registrar logins fallidos, cambios de permisos o accesos denegados; falta de alertas ante picos anómalos; o registrar secretos/contraseñas en logs. | `A-04`, `V-08` |
| **A10:2025** | **Manejo Inadecuado de Condiciones Excepcionales** *(Mishandling of Exceptional Conditions)* | Errores no capturados que rompen el flujo de seguridad (*fail-open*), bloques `catch` vacíos que ocultan fallos críticos, fuga de `err.stack`/detalles internos o estados inconsistentes ante fallos. | `V-07`, `V-12` |

---

## 3. Defensa en capas (6 capas en orden)

Cada capa asume que la anterior puede fallar. Toda petición recorre las 6 capas en este orden antes de tocar la base de datos:

1. **HTTPS y TLS:** Todo el tráfico cifrado en tránsito; cabecera HSTS activa.
2. **Perímetro:** `helmet`, CORS restringido y límite de peticiones (`rate limiting`).
3. **Validación:** Esquemas estrictos (p. ej. Zod) para cada entrada (`body`, `params`, `query`).
4. **Autenticación:** Sesión de servidor o JWT verificado criptográficamente.
5. **Autorización:** Verificación de rol/permiso y de propiedad del recurso.
6. **Datos:** Hash para credenciales/tokens y cifrado autenticado en reposo para datos sensibles.

---

## 4. Hash, Cifrado y Codificación (no son lo mismo)

| Mecanismo | ¿Reversible? | Para qué sirve | Ejemplos |
| :--- | :--- | :--- | :--- |
| **Hash** | No | Verificar sin guardar el original: contraseñas, tokens de recuperación o refresh tokens. | `Argon2id`, `bcrypt` (contraseñas); `SHA-256` (tokens aleatorios de alta entropía). |
| **Cifrado** | Sí, con la clave | Guardar o transmitir datos que la app necesita volver a leer: datos personales, tokens de terceros. | `AES-256-GCM` (reposo), `TLS` (tránsito). |
| **Codificación** | Sí, sin clave | Transportar datos en otro formato; **no ofrece protección de seguridad**. | `Base64`, `base64url`, URL encoding. |

> **Advertencia crítica sobre JWT:** El payload de un JWT está codificado en `base64url` — cualquiera puede decodificarlo y leerlo. **Firmar no es cifrar.**

---

## 5. Almacenamiento seguro de contraseñas (Argon2id / bcrypt)

- **Algoritmo recomendado por OWASP:** `Argon2id` con mínimo **19 MiB** de memoria (`memoryCost: 19456` KiB), **2 iteraciones** (`timeCost: 2`) y **paralelismo 1** (`parallelism: 1`).
- **Alternativa válida:** `bcrypt` con factor de trabajo **10 o superior** (tener en cuenta su límite máximo de **72 bytes**).
- **Sal incluida:** La librería genera una sal criptográfica única por contraseña y la embebe dentro del hash resultante.
- **Rehash automático:** Si aumentan los parámetros de coste, verificar con `argon2.needsRehash(hash, OPCIONES)` durante un login exitoso y actualizar el hash.
- **Prohibido:** `MD5`, `SHA-1` o `SHA-256` solos para contraseñas (son demasiado rápidos y facilitan fuerza bruta con GPU).

### Implementación de referencia (`services/claves.js`)

```js
import argon2 from "argon2";

const OPCIONES = {
  type: argon2.argon2id,
  memoryCost: 19456, // KiB = 19 MiB
  timeCost: 2,
  parallelism: 1,
};

export const hashear = (clave) => argon2.hash(clave, OPCIONES);

export const verificar = (hash, clave) => argon2.verify(hash, clave);

// Si cambian los parámetros, rehashear al iniciar sesión con:
// if (argon2.needsRehash(u.hash, OPCIONES)) { ... }
```

---

## 6. Políticas de contraseña según NIST SP 800-63B-4

- **15 caracteres mínimos** si la contraseña es el único factor de autenticación.
- **8 caracteres mínimos** si forma parte de una autenticación multifactor (MFA).
- **64+ caracteres permitidos como máximo** (nunca truncar silenciosamente ni imponer topes bajos artificiales).

| Qué SÍ aplicar | Qué NO aplicar (antipatrones) |
| :--- | :--- |
| Comparar contra listas de contraseñas filtradas (breached passwords). | Reglas rígidas de composición (exigir mayúscula, número y símbolo). |
| Permitir pegar (`paste`) y el uso de gestores de contraseñas en el formulario. | Rotación periódica obligatoria sin evidencia de compromiso. |
| Limitar intentos fallidos de inicio de sesión. | Pistas de contraseña (`password hints`). |
| Pedir cambio únicamente si hay indicios de compromiso. | Preguntas de seguridad tradicionales. |

---

## 7. Cifrado de datos en tránsito y en reposo

- **En tránsito:** HTTPS obligatorio en toda la aplicación con cabecera **HSTS**; jamás enviar credenciales ni tokens sobre HTTP plano.
- **En reposo:** **AES-256-GCM** (cifrado autenticado: protege confidencialidad y además detecta alteraciones mediante `authTag` de 16 bytes).
- **IV único:** Vector de inicialización aleatorio de **12 bytes** generado con `crypto.randomBytes(12)` en cada operación de cifrado. **Nunca reutilizar un IV con la misma clave.**
- **Gestión de claves:** Clave de 32 bytes almacenada en un gestor de secretos o KMS, con política de rotación; **nunca** versionada en el repositorio.

### Implementación de referencia (`services/cifrado.js`)

```js
import crypto from "node:crypto";

// Clave de 32 bytes desde un gestor de secretos / variable de entorno segura
const KEY = Buffer.from(process.env.DATA_KEY, "base64");
const ALG = "aes-256-gcm";

export function cifrar(texto) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv(ALG, KEY, iv);
  const d = Buffer.concat([c.update(texto, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), d]).toString("base64");
}

export function descifrar(b64) {
  const b = Buffer.from(b64, "base64");
  const iv = b.subarray(0, 12);
  const dc = crypto.createDecipheriv(ALG, KEY, iv);
  dc.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([dc.update(b.subarray(28)), dc.final()]).toString("utf8");
}
```
