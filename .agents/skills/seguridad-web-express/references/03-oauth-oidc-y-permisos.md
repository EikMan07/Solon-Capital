# 03. OAuth 2.0, OpenID Connect y Control de Acceso (RBAC, ABAC, ReBAC)

Referencia técnica extraída de *Seguridad en Aplicaciones Web* (Secciones 1 y 2) y *Seguridad completa en Express* (Sección 5).

---

## 1. OAuth 2.0 y OpenID Connect (OIDC)

- **OAuth 2.0:** Protocolo de **autorización delegada** que permite a una aplicación acceder de forma limitada a recursos de un usuario en otro servicio **sin pedirle nunca su contraseña** (analogía: una llave de valet que arranca el coche pero no abre el maletero, es limitada y revocable; ejemplo: permiso `calendar.readonly` en Google Calendar).
- **OpenID Connect (OIDC):** Capa de **identidad** construida sobre OAuth 2.0. Añade el **ID token** para saber quién es el usuario — es lo que utilizan los inicios de sesión sociales («Iniciar sesión con Google», etc.).

### Los 4 actores del protocolo

1. **Propietario del recurso (Resource Owner):** El usuario dueño de los datos que otorga su consentimiento.
2. **Cliente (Client):** La aplicación que solicita acceso en nombre del usuario.
3. **Servidor de autorización (Authorization Server):** Autentica al usuario y emite los tokens (p. ej. Google, Auth0, Keycloak, Microsoft Entra ID).
4. **Servidor de recursos (Resource Server):** La API que aloja los datos y valida el token en cada petición.

### Flujo recomendado: Authorization Code con PKCE (6 pasos)

1. El usuario pulsa «Iniciar sesión». El cliente genera un `code_verifier` secreto y su hash (`code_challenge`, PKCE).
2. El cliente redirige al servidor de autorización enviando `client_id`, `redirect_uri`, `scope`, `state` y `code_challenge`.
3. El usuario se autentica en el servidor de autorización y acepta los permisos solicitados.
4. El servidor redirige de vuelta al cliente (`callback`) con un **código de autorización de un solo uso** y el **mismo `state`**.
5. El cliente valida `state` y canjea el código + `code_verifier` por un `access token` (y opcionalmente un `refresh token` / `ID token`).
6. El cliente invoca la API con `Authorization: Bearer <token>`, y la API valida el token en cada llamada.

### Tipos de flujo (Grant Types)

| Flujo | Cuándo se usa | Estado |
| :--- | :--- | :--- |
| **Authorization Code + PKCE** | Apps web, móviles y SPA con usuario | **Recomendado** |
| **Client Credentials** | Comunicación máquina a máquina (servidor a servidor), sin usuario | **Recomendado** |
| **Device Code** | Smart TV, CLI y dispositivos sin teclado | **Recomendado** |
| **Refresh Token** | Renovar acceso sin pedir nuevo login | **Recomendado (con rotación)** |
| **Implicit** | SPAs antiguas (token directo en la URL/fragmento) | **Obsoleto — prohibido** |
| **Password (ROPC)** | La app recibe directamente usuario y contraseña del proveedor | **Obsoleto — prohibido** |

### Tres tipos de token en OAuth 2.0 / OIDC

- **Access Token:** Credencial para llamar a la API. Vida corta (minutos), limitada a `scopes` mínimos. Se envía en `Authorization: Bearer`.
- **Refresh Token:** Permite obtener nuevos access tokens sin volver a autenticar. Vida larga → máxima protección (cookie `HttpOnly` o backend) y **rotación en cada uso**.
- **ID Token (OIDC):** JWT con la identidad del usuario (`sub`, `email`, `nombre`). Lo consume únicamente el cliente; **nunca se debe usar para autenticar llamadas a la API**.

> En todo JWT recibido (Access o ID token), validar siempre: **firma**, emisor (**`iss`**), audiencia (**`aud`**) y expiración (**`exp`**).

### 8 Buenas prácticas obligatorias de OAuth 2.0

1. Usar siempre **PKCE**, incluso en clientes confidenciales (OAuth 2.1).
2. Generar y validar el parámetro **`state`** en el callback (previene CSRF/login CSRF).
3. Registrar **`redirect_uri` exactas**, sin comodines (`*`).
4. Solicitar únicamente los **`scopes` mínimos** necesarios.
5. Emitir **access tokens de vida corta** y **rotar refresh tokens** en cada uso.
6. **No guardar tokens en `localStorage`**: usar cookies `HttpOnly` o patrón **BFF (Backend-for-Frontend)**.
7. Validar **firma, `iss`, `aud` y `exp`** en cada petición.
8. **HTTPS obligatorio** en todo el flujo y endpoints.

---

## 2. Control de acceso: Roles, Permisos y Propiedad

### Modelos de autorización

| Modelo | Cómo decide | Cuándo conviene |
| :--- | :--- | :--- |
| **RBAC** (por roles) | Usuarios → Roles (`admin`, `editor`, `lector`) → Permisos (`articulo:leer`, `articulo:crear`, `articulo:eliminar`, `usuario:gestionar`). | Simple, fácil de auditar y suficiente para la mayoría de las apps. Para cambiar privilegios de un grupo basta editar el rol. |
| **ABAC** (por atributos) | Evalúa atributos del **usuario**, del **recurso** y del **entorno** (ej. *«un editor puede editar sus propios artículos, solo si no están publicados»*). | Reglas dependientes de contexto o estado; más flexible pero más complejo. |
| **ReBAC** (por relaciones) | Evalúa relaciones entre usuarios y recursos (ej. *«Ana es miembro del proyecto X»*). | Documentos compartidos, carpetas, equipos y sistemas colaborativos. |

### Ejemplo de matriz de permisos (RBAC + Propiedad)

| Permiso | Admin | Editor | Lector |
| :--- | :---: | :---: | :---: |
| Leer artículos | Sí | Sí | Sí |
| Crear artículos | Sí | Sí | No |
| Editar artículos | Sí | **Solo propios** | No |
| Eliminar artículos | Sí | No | No |
| Gestionar usuarios | Sí | No | No |

### Comprobación de permisos y propiedad en el servidor

#### Por permiso (RBAC con denegación por defecto)

```js
const permisosPorRol = {
  admin: ["articulo:leer", "articulo:crear", "articulo:eliminar"],
  editor: ["articulo:leer", "articulo:crear"],
  lector: ["articulo:leer"],
};

function requierePermiso(permiso) {
  return (req, res, next) => {
    const permisos = permisosPorRol[req.user?.rol] || [];
    if (!permisos.includes(permiso)) {
      return res.status(403).json({ error: "Prohibido" });
    }
    next();
  };
}

app.delete(
  "/articulos/:id",
  autenticar,
  requierePermiso("articulo:eliminar"),
  eliminarArticulo
);
```

#### Por rol + propiedad del recurso (anti-IDOR devolviendo `404`)

```js
export const requiereRol = (...roles) => (req, res, next) =>
  roles.includes(req.user?.rol) ? next() : res.sendStatus(403);

router.delete(
  "/facturas/:id",
  requiereJWT,
  requiereRol("admin", "contador"),
  async (req, res) => {
    const f = await db.facturas.porId(req.params.id);
    // Propiedad: la factura debe pertenecer a su empresa/usuario (evita IDOR)
    // Devolver 404 en lugar de 403 para no revelar que el recurso ajeno existe
    if (!f || f.empresaId !== req.user.emp) return res.sendStatus(404);
    await db.facturas.eliminar(f.id);
    res.sendStatus(204);
  }
);
```

### Los 4 principios no negociables del control de acceso

1. **Mínimo privilegio:** Cada usuario, servicio o token recibe solo los permisos estrictamente necesarios y nada más.
2. **Denegar por defecto:** Si no existe una regla explícita que autorice la acción (o el rol es desconocido), la respuesta es denegar.
3. **Verificar siempre en el servidor:** El frontend únicamente oculta botones para UX; toda validación de acceso se repite en el backend en cada petición.
4. **Auditar y revocar:** Registrar accesos y cambios sensibles, revisar roles periódicamente y retirar permisos inmediatamente cuando alguien cambia de puesto o sale.
