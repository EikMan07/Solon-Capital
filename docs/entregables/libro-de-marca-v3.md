# Libro de Marca v3.0 — Solón Capital

**Identidad oficial:** Banca Privada Aeroespacial · Mar Egeo, Mármol Pentélico y Oro Ático  
**Autor:** Eiker Manuel Abarca Murillo (`@EikMan07`)  
**Versión:** `3.0` (`v1.0.0` producción)  
**Fuentes de verdad en código:** [tokens.css](../../frontend/src/styles/tokens.css), [global.css](../../frontend/src/styles/global.css), [SolonLogo.jsx](../../frontend/src/components/SolonLogo.jsx) y [estadoBoveda.js](../../frontend/src/utils/estadoBoveda.js).

---

## 1. Concepto de Marca

**Solón Capital** toma su nombre de **Solón de Atenas**, estadista y legislador que abolió la servidumbre por deudas (*seisachtheia*) y sentó las bases de la equidad económica ciudadana. La identidad visual **Banca Privada Aeroespacial** fusiona la sobriedad institucional de un templo clásico helénico con la precisión instrumental de una bóveda orbital contemporánea: superficies sólidas de alta legibilidad, telemetría financiera en fuentes monoespaciadas tabulares, ausencia deliberada de adornos efímeros (`backdrop-filter`) y cero tonos verde esmeralda para evitar sesgos engañosos de "aprobación automática".

---

## 2. Logotipo y Versiones

El emblema oficial reside en formato vectorial puro en [SolonLogo.jsx](../../frontend/src/components/SolonLogo.jsx) (`viewBox="0 0 80 80"`) y en el favicon SVG de [index.html](../../frontend/index.html).

### 2.1 Anatomía del Isotipo (`SolonIsotipo`)
* **Escudo orbital exterior (`r=37.5` y `r=33.2`):** disco azul Ágora (`#0F2942`) enmarcado por doble anillo en Oro Ático (`#E0B354`) y cuatro marcas cardinales en Azul Egeo (`#38BDF8`).
* **Frontón y sello romboidal:** frontón clásico en Mármol Pentélico (`#F4F6F9`) coronado por un rombo áureo central (`#E0B354`).
* **Capitel jónico y tres columnas de progreso:** volutas simétricas doradas con centros Azul Egeo y tres columnas ascendentes (`#F4F6F9`, `#F4F6F9` y `#38BDF8`) sobre basamento clásico con greca dorada inferior.

### 2.2 Versiones Permitidas
1. **Isotipo (`variant="isotipo"`):** uso exclusivo en espacios reducidos, sellos orbitales, favicon y cabeceras móviles compactas.
2. **Imagotipo horizontal (`variant="horizontal"`):** configuración principal de la barra superior (`Navbar.jsx`); combina isotipo a la izquierda con wordmark apilado `SOLÓN` (`Sora` peso `800`, `tracking 0.2em`, `--tx`) sobre `CAPITAL` (`Sora` peso `600`, `tracking 0.36em`, `--gold`).
3. **Imagotipo apilado (`variant="apilado"`):** uso en acceso monolítico, portadas editoriales o estados dedicados (`401`/`403`/`404`/`429`).
4. **Adaptación dual oscuro/claro:** el emblema conserva alto contraste sobre fondos oscuros (`#060D19` / `#0B1627`) y claros (`#F4F6FA` / `#FFFFFF`) al adaptar `--tx` y `--gold` mediante variables CSS.

---

## 3. Retícula Constructiva, Área de Protección y Tamaños Mínimos

* **Retícula del isotipo:** matriz cuadrada de `80 x 80` unidades con centro geométrico en `(40, 40)`. Todas las columnas guardan un ancho exacto de `4.8` unidades y separación horizontal uniforme de `3.2` unidades.
* **Área de protección mínima:** todo logotipo o imagotipo debe mantener un margen libre perimetral equivalente a `0.25x` del diámetro del isotipo (equivalente a `10 px` mínimos en cabeceras de `40 px`). Ningún texto, borde de tarjeta ni botón puede invadir esa zona.
* **Tamaños mínimos de reproducción:**
  * **Digital — Isotipo solo:** `24 x 24 px` (en favicon `16 x 16 px` simplificado sin greca fina).
  * **Digital — Imagotipo horizontal:** altura mínima de `32 px` para garantizar legibilidad del subtítulo `CAPITAL`.
  * **Impreso — Isotipo solo:** `10 x 10 mm`.
  * **Impreso — Imagotipo completo:** `28 mm` de ancho mínimo.

---

## 4. Paleta Cromática Oficial (HEX, RGB y CMYK)

Regla invariante de marca: **cero tonos verde esmeralda** en toda la interfaz, gráficos y correos transaccionales.

### 4.1 Colores Estructurales — Modo Oscuro (Principal) y Marca

| Rol Cromático | Nombre Oficial | HEX | RGB | CMYK (aprox.) | Uso Principal |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Fondo bóveda borde | Obsidiana Egea Profunda | `#040914` | `rgb(4, 9, 20)` | `cmyk(80%, 55%, 0%, 92%)` | Borde fijo del lienzo `BovedaSolonCanvas` oscuro |
| Fondo principal (`--bg`) | Obsidiana Egea | `#060D19` | `rgb(6, 13, 25)` | `cmyk(76%, 48%, 0%, 90%)` | Fondo base del documento en `[data-theme="dark"]` |
| Superficie primaria (`--s1`) | Azul Noche Egeo 1 | `#0B1627` | `rgb(11, 22, 39)` | `cmyk(72%, 44%, 0%, 85%)` | Tarjetas primarias y contenedores modales |
| Superficie secundaria (`--s2`) | Azul Noche Egeo 2 | `#12213A` | `rgb(18, 33, 58)` | `cmyk(69%, 43%, 0%, 77%)` | Campos de entrada (`--bg-input`) y subtarjetas |
| Marca base (`--navy`) | Azul Ágora | `#0F2942` | `rgb(15, 41, 66)` | `cmyk(77%, 38%, 0%, 74%)` | Disco del isotipo, cabeceras HTML de correo y contraste alto |
| Acento institución | Zafiro Egeo | `#1B5E8A` | `rgb(27, 94, 138)` | `cmyk(80%, 32%, 0%, 46%)` | Acento primario claro (`--ac`) e identidad institucional |
| Acento luminoso (`--ac`) | Azul Egeo | `#38BDF8` | `rgb(56, 189, 248)` | `cmyk(77%, 24%, 0%, 3%)` | Enlaces interactivos oscuros y estado saludable |
| Acento auxiliar (`--ac2`) | Azul Hielo | `#7DD3FC` | `rgb(125, 211, 252)` | `cmyk(50%, 16%, 0%, 1%)` | Resaltado secundario y partículas en modo oscuro |
| Oro clásico de marca | Oro Ático Clásico | `#C99A3B` | `rgb(201, 154, 59)` | `cmyk(0%, 23%, 71%, 21%)` | Referencia clásica de marca y acento dorado base |
| Oro de interfaz (`--gold`) | Oro Ático UI Oscuro | `#D4AF5A` | `rgb(212, 175, 90)` | `cmyk(0%, 17%, 58%, 17%)` | Botones primarios, insignias y detalles metálicos |
| Oro de emblema SVG | Oro Ático Isotipo | `#E0B354` | `rgb(224, 179, 84)` | `cmyk(0%, 20%, 63%, 12%)` | Anillos y capitel jónico dentro de `SolonIsotipo` |
| Oro orbital de bóveda | Oro Ático Arco | `#E8C16A` | `rgb(232, 193, 106)` | `cmyk(0%, 17%, 54%, 9%)` | Arco y partículas de acento en estado saludable |
| Texto principal (`--tx`) | Mármol Pentélico | `#F4F6F9` | `rgb(244, 246, 249)` | `cmyk(2%, 1%, 0%, 2%)` | Titulares y cuerpo principal sobre fondo oscuro |
| Texto secundario (`--mu`) | Plata Egea | `#9EB2CC` | `rgb(158, 178, 204)` | `cmyk(23%, 13%, 0%, 20%)` | Subtítulos, ayudas de campo y etiquetas secundarias |

### 4.2 Colores Estructurales — Modo Claro (Mármol Pentélico)

| Rol Cromático | Nombre Oficial | HEX | RGB | CMYK (aprox.) | Uso Principal |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Fondo principal (`--bg`) | Mármol Pentélico | `#F4F6FA` | `rgb(244, 246, 250)` | `cmyk(2%, 2%, 0%, 2%)` | Fondo base del documento en `[data-theme="light"]` |
| Superficie primaria (`--s1`) | Blanco Alabastro | `#FFFFFF` | `rgb(255, 255, 255)` | `cmyk(0%, 0%, 0%, 0%)` | Tarjetas y paneles claros |
| Superficie secundaria (`--s2`) | Mármol Grisáceo | `#EDF1F7` | `rgb(237, 241, 247)` | `cmyk(4%, 2%, 0%, 3%)` | Campos de entrada (`--bg-input`) en modo claro |
| Acento secundario (`--ac2`) | Azul Cobalto | `#2563EB` | `rgb(37, 99, 235)` | `cmyk(84%, 58%, 0%, 8%)` | Estados interactivos claros |
| Oro claro (`--gold`) | Oro Ático Mate | `#B68B2E` | `rgb(182, 139, 46)` | `cmyk(0%, 24%, 75%, 29%)` | Contraste WCAG AA sobre superficies claras |
| Texto secundario (`--mu`) | Gris Pizarra | `#4B607A` | `rgb(75, 96, 122)` | `cmyk(39%, 21%, 0%, 52%)` | Etiquetas y descripciones en modo claro |

### 4.3 Colores Semánticos de Tramos DTI y Bóveda de Solón v3.0

La Bóveda de Solón v3.0 mantiene el ambiente de fondo fijo (oscuro `AMBIENTE_OSCURO_FIJO` o claro `AMBIENTE_CLARO_FIJO`) y cambia únicamente el círculo armilar, arcos, partículas y pulso según los 4 tramos de endeudamiento definidos en `tokens.css` y `estadoBoveda.js`:

| Nivel / Tramo DTI | Token Tema Claro | HEX / RGB / CMYK Claro | Token Tema Oscuro | HEX / RGB / CMYK Oscuro |
| :--- | :--- | :--- | :--- | :--- |
| **Saludable (`<= 25.00%`)** | `--dti-saludable` | `#165B8A` · `rgb(22, 91, 138)` · `cmyk(84%, 34%, 0%, 46%)` | `--dti-saludable` | `#38BDF8` · `rgb(56, 189, 248)` · `cmyk(77%, 24%, 0%, 3%)` |
| **Precaución (`25.01%–35.00%`)** | `--dti-precaucion` | `#B68B2E` · `rgb(182, 139, 46)` · `cmyk(0%, 24%, 75%, 29%)` | `--dti-precaucion` | `#F5B73B` · `rgb(245, 183, 59)` · `cmyk(0%, 25%, 76%, 4%)` |
| **Riesgo alto (`35.01%–50.00%`)** | `--dti-riesgo-alto` | `#C2410C` · `rgb(194, 65, 12)` · `cmyk(0%, 66%, 94%, 24%)` | `--dti-riesgo-alto` | `#F97316` · `rgb(249, 115, 22)` · `cmyk(0%, 54%, 91%, 2%)` |
| **Sobreendeudamiento crítico (`> 50.00%` o déficit)** | `--dti-critico` | `#B91C1C` · `rgb(185, 28, 28)` · `cmyk(0%, 85%, 85%, 27%)` | `--dti-critico` | `#F43F5E` · `rgb(244, 63, 94)` · `cmyk(0%, 74%, 61%, 4%)` |

---

## 5. Tipografía Oficial y Jerarquía

Familias cargadas desde Google Fonts en [index.html](../../frontend/index.html) y en tokens de [tokens.css](../../frontend/src/styles/tokens.css#L58-L61):

| Variable CSS | Familia | Pesos Usados | Uso Obligatorio |
| :--- | :--- | :---: | :--- |
| `--font-display` | `Sora`, `Inter`, `system-ui`, `sans-serif` | `400`, `600`, `700`, `800` | Titulares principales (`h1`–`h3`), wordmark `SOLÓN CAPITAL` e identificadores de sección |
| `--font-body` | `Inter`, `system-ui`, `sans-serif` | `400`, `500`, `600` | Párrafos, formularios, etiquetas, listas y respuestas narrativas de agentes |
| `--font-mono` | `JetBrains Mono`, `ui-monospace`, `monospace` | `500`, `700` | **Obligatoria con `font-variant-numeric: tabular-nums`** para montos `₡`/`US$`, tasas TNA/TEA, porcentajes DTI, fechas y marcas `HH:mm:ss` |
| `--font-serif` | `Newsreader`, `Georgia`, `serif` | Itálica `400`, `600` | Máximas filosóficas de Solón de Atenas y epígrafes editoriales |

* **Escalado tipográfico accesible:** configurable por cuenta en `preferencias_usuario` entre `pequeno`, `normal` (predeterminado) y `grande`.
* **Siete filtros SVG de daltonismo (`DaltonismoSvgFilters.jsx`):** `normal`, `protanopia`, `protanomalia`, `deuteranopia`, `deuteranomalia`, `tritanopia`, `tritanomalia` y `acromatopsia`, aplicados a nivel raíz sin degradar la legibilidad de cifras.

---

## 6. Iconografía, Dirección Visual y Tono de Voz

### 6.1 Iconografía
* Biblioteca única `lucide-react` con trazo lineal uniforme (`strokeWidth` estándar, `16px` a `22px` según jerarquía).
* **Prohibido usar emojis Unicode** en interfaz, bitácoras visibles, correos HTML y documentación técnica.

### 6.2 Dirección Visual y Composición
* **Geometría orbital y superficies sólidas:** tarjetas con radios definidos (`--radius-s: 10px`, `--radius-m: 16px`, `--radius-l: 22px`), sombras limpias (`--shadow-aero`), sin difuminados pesados (`backdrop-filter`) sobre paneles interactivos y sin fotografías de stock genéricas de oficinas.
* **Comportamiento de la Bóveda v3.0:** el fondo espacial permanece estable mientras únicamente el círculo orbital responde a variaciones de estado financiero o de contexto por rol.

### 6.3 Tono de Voz y Redacción
* **Trato formal constante de *usted*:** comunicación serena, educativa, precisa y respetuosa en los 5 idiomas (`es`, `en`, `ja`, `pt`, `de`).
* **Neutralidad unisex:** los 12 mensajes de primer ingreso (`bienvenida`) y los 34 micro-consejos diarios evitan suposiciones de género.
* **Cero jerga interna hacia el consumidor:** sin siglas técnicas sin contexto (`DTI` se explica como nivel de endeudamiento), sin variables en `snake_case`, sin barras diagonales en prosa y sin emitir dictámenes crediticios vinculantes.

---

## 7. Usos Incorrectos

1. Usar colores verde esmeralda o neón para indicar "saludable" o "aprobado".
2. Superponer textos técnicos, porcentajes o etiquetas encima del círculo armilar de la Bóveda de Solón.
3. Renderizar cifras monetarias o porcentuales con tipografía proporcional sin `tabular-nums`.
4. Deformar el isotipo, alterar la inclinación del frontón o eliminar el anillo protector en Oro Ático.
5. Incluir emojis Unicode en botones, títulos, alertas de agentes o correos transaccionales.
6. Usar lenguaje tutear/informal o mostrar mensajes que aseguren aprobación o rechazo crediticio automático.

---

## 8. Aplicaciones Verificadas

Todas las aplicaciones han sido verificadas sobre la interfaz productiva y documentadas en [mockups.md](./mockups.md):

* **Escritorio (`1440x900`) y Móvil (`390x844`):** 22 capturas oficiales cubriendo portada oscura/clara, acceso monolítico, los 4 paneles por rol (`/panel`, `/asesor`, `/admin`, `/auditoria`), escáner, detalle determinista, asistente, consejero RAG y centro de perfil sin desbordamiento horizontal.
* **Modales orbitales (`ModalAerospaceShell.jsx`):** bloqueo de scroll seguro e idempotente para Consejo del Día, confirmación de eliminación de análisis, consentimiento de asesoría, cierre de sesión, baja definitiva Ley N.º 8968 y accesibilidad pública.
* **Estados dedicados HTTP (`Error401Page`, `Error403Page`, `Error404Page`, `Error429Page`):** coherencia visual completa ante expiración, falta de permisos, rutas inexistentes y límites de frecuencia.
* **Correos transaccionales HTML (`emailService.js`):** tarjeta centrada sobre `#F4F6F9` con tipografía `Inter` / `Arial` y encabezados `#0F2942` despachada mediante Brevo API v3 HTTPS (y respaldo Resend).
