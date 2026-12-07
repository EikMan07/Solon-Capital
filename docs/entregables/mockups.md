# Mockups Oficiales de Escritorio y Móvil — Solón Capital

* **Autor:** Eiker Manuel Abarca Murillo (`@EikMan07`)
* **Programa:** FWD Costa Rica
* **Fuente de verdad arquitectónica (`spec-anchored`):** [docs/designs/solon-capital.md](../designs/solon-capital.md)
* **Visor interactivo en navegador:** [galeria-mockups.html](./mockups/galeria-mockups.html)
* **Entregables relacionados:** [Diagrama ER 3FN](./diagrama-er.md) y [Diccionario de Datos 3FN](./diccionario-de-datos-3fn.md)

---

## 1. Sistema de Diseño y Libro de Marca v3.0

La interfaz de **Solón Capital** aplica la identidad **Banca Privada Aeroespacial** definida en el Libro de Marca v3.0, diseñada para transmitir precisión matemática, calma operativa y rigor jurídico costarricense sin elementos decorativos superpuestos ni tonos verde esmeralda.

### Paleta Cromática Oficial

* **Mar Egeo y Obsidiana Egea (modo oscuro principal):** `#040914`, `#060D19`, `#0F2942`, `#1B5E8A`, `#38BDF8` para fondos profundos, superficies sólidas y enlaces interactivos.
* **Mármol Pentélico (modo claro arquitectónico):** `#F2F6FC`, `#F4F6FA`, `#FFFFFF`, `#EDF1F7` con texto `#0F2942` y paneles de alto contraste WCAG AA.
* **Oro Ático (acentos de precisión y acciones primarias):** `#C99A3B`, `#E0B354`, `#E8C16A`, `#DFBE6F`.
* **Cero tonos verde esmeralda:** los cuatro tramos continuos de compromiso financiero se representan exclusivamente con `#38BDF8` (Saludable), `#F5B73B` (Atención), `#F97316` (Riesgo alto) y `#F43F5E` (Sobreendeudamiento crítico).

### Atmósfera Interactiva — Bóveda de Solón v3.0

El fondo arquitectónico `BovedaSolonCanvas` integra un círculo armilar completo libre de textos técnicos superpuestos e interpolación RGB continua en los 4 niveles, combinando cada color de estado con un metal o acento opuesto de alta relojería:

* **Saludable (`<= 25.00%` o estado estable):** Azul Zafiro Nocturno `#08162E` / `#0E3676` con Oro Ático `#E8C16A`.
* **Atención (`25.01%` a `35.00%` o alertas moderadas):** Ámbar Nocturno `#231906` / `#734E0C` con Azul Egeo `#38BDF8` y Azul Hielo.
* **Riesgo alto (`35.01%` a `50.00%` o riesgo elevado):** Obsidiana Cobriza `#291207` / `#82320C` con Marfil Dorado `#FDE68A` y Plata Fría `#BAE6FD`.
* **Crítico (`> 50.00%` o déficit de flujo):** Obsidiana Rubí `#2B0813` / `#7E102E` con Oro Ático `#F2C96B` y Perla `#FFF1F2`.

### Tipografía y Accesibilidad WCAG 2.2 AA

* **Tipografías:** `Sora` para encabezados y visualización geométrica, `Inter` para cuerpo de lectura, `JetBrains Mono` con `tabular-nums` para cifras monetarias, fechas y porcentajes, y `Newsreader` para citas editoriales.
* **Accesibilidad nativa:** tema dual oscuro y claro, 3 tamaños globales de letra (`Pequeño`, `Mediano`, `Grande`), 7 filtros SVG reales de adaptación para daltonismo (`Protanopía`, `Protanomalía`, `Deuteranopía`, `Deuteranomalía`, `Tritanopía`, `Tritanomalía`, `Acromatopsia`), modo de movimiento reducido (`prefers-reduced-motion` y control en perfil), y soporte de internacionalización completo en 5 idiomas (`es`, `en`, `ja`, `pt`, `de`).

---

## 2. Inventario de Pantallas Capturadas

Todas las capturas fueron generadas directamente sobre la aplicación real ejecutando el Frontend React + Vite y el Backend Express + PostgreSQL con datos demostrativos libres de información personal real.

| ID | Vista | Ruta | Rol | Viewport | Tema | Archivo |
| :---: | :--- | :--- | :--- | :---: | :---: | :--- |
| `01` | Portada hero en estado saludable | `/` | Público | `1440x900` | Oscuro | [01-portada-hero-escritorio-oscuro.png](./mockups/img/01-portada-hero-escritorio-oscuro.png) |
| `02` | Portada con simulador en tramo crítico | `/` | Público | `1440x900` | Oscuro | [02-portada-critico-escritorio-oscuro.png](./mockups/img/02-portada-critico-escritorio-oscuro.png) |
| `03` | Portada en Mármol Pentélico claro | `/` | Público | `1440x900` | Claro | [03-portada-escritorio-claro.png](./mockups/img/03-portada-escritorio-claro.png) |
| `04` | Acceso Monolito Orbital | `/login` | Público | `1440x900` | Oscuro | [04-acceso-monolito-escritorio.png](./mockups/img/04-acceso-monolito-escritorio.png) |
| `05` | Estado dedicado HTTP 404 | `/404` | Público | `1440x900` | Oscuro | [05-estado-404-escritorio.png](./mockups/img/05-estado-404-escritorio.png) |
| `06` | Modal Consejo del Día | `/panel` | Deudor | `1440x900` | Oscuro | [06-modal-consejo-diario-escritorio.png](./mockups/img/06-modal-consejo-diario-escritorio.png) |
| `07` | Panel principal del deudor | `/panel` | Deudor | `1440x900` | Oscuro | [07-panel-deudor-escritorio.png](./mockups/img/07-panel-deudor-escritorio.png) |
| `08` | Finanzas y gestión de deudas | `/cuenta?tab=deudas` | Deudor | `1440x900` | Oscuro | [08-finanzas-deudas-escritorio.png](./mockups/img/08-finanzas-deudas-escritorio.png) |
| `09` | Escáner óptico y confirmación | `/escaner` | Deudor | `1440x900` | Oscuro | [09-escaner-credito-escritorio.png](./mockups/img/09-escaner-credito-escritorio.png) |
| `10` | Detalle determinista del análisis | `/analisis/:id` | Deudor | `1440x900` | Oscuro | [10-detalle-analisis-escritorio.png](./mockups/img/10-detalle-analisis-escritorio.png) |
| `11` | Asistente financiero personal | `/asistente` | Deudor | `1440x900` | Oscuro | [11-asistente-financiero-escritorio.png](./mockups/img/11-asistente-financiero-escritorio.png) |
| `12` | Consejero normativo con citas | `/consejero` | Deudor | `1440x900` | Oscuro | [12-consejero-rag-escritorio.png](./mockups/img/12-consejero-rag-escritorio.png) |
| `13` | Bandeja del asesor financiero | `/asesor` | Asesor financiero | `1440x900` | Oscuro | [13-bandeja-asesor-escritorio.png](./mockups/img/13-bandeja-asesor-escritorio.png) |
| `14` | Panel del administrador | `/admin` | Administrador | `1440x900` | Oscuro | [14-panel-administrador-escritorio.png](./mockups/img/14-panel-administrador-escritorio.png) |
| `15` | Panel de auditoría y gobernanza | `/auditoria` | Auditor de gobernanza | `1440x900` | Oscuro | [15-panel-auditor-escritorio.png](./mockups/img/15-panel-auditor-escritorio.png) |
| `16` | Centro de accesibilidad y tema | `/perfil?seccion=accesibilidad` | Deudor | `1440x900` | Oscuro | [16-perfil-accesibilidad-escritorio.png](./mockups/img/16-perfil-accesibilidad-escritorio.png) |
| `17` | Portada responsiva móvil | `/` | Público | `390x844` | Oscuro | [17-portada-movil-oscuro.png](./mockups/img/17-portada-movil-oscuro.png) |
| `18` | Acceso Monolito Orbital móvil | `/login` | Público | `390x844` | Oscuro | [18-acceso-monolito-movil.png](./mockups/img/18-acceso-monolito-movil.png) |
| `19` | Panel del deudor móvil | `/panel` | Deudor | `390x844` | Oscuro | [19-panel-deudor-movil.png](./mockups/img/19-panel-deudor-movil.png) |
| `20` | Escáner óptico móvil | `/escaner` | Deudor | `390x844` | Oscuro | [20-escaner-movil.png](./mockups/img/20-escaner-movil.png) |
| `21` | Asistente financiero móvil | `/asistente` | Deudor | `390x844` | Oscuro | [21-asistente-movil.png](./mockups/img/21-asistente-movil.png) |
| `22` | Configuración e idiomas móvil | `/perfil?seccion=configuracion` | Deudor | `390x844` | Oscuro | [22-perfil-configuracion-movil.png](./mockups/img/22-perfil-configuracion-movil.png) |

---

## 3. Galería de Mockups de Escritorio (1440x900)

### 01 · Portada Hero en Modo Oscuro (Estado Saludable)

![Portada Hero en Modo Oscuro](./mockups/img/01-portada-hero-escritorio-oscuro.png)

* Presenta el encuadre íntegro de la Bóveda de Solón v3.0 en paleta **Azul Zafiro Nocturno + Oro Ático**, sin recortes en el anillo exterior ni etiquetas técnicas superpuestas.
* Integra el simulador rápido interactivo sin registro para calcular compromiso sobre el ingreso (`21.76% · Saludable`) y excedente libre estimado en colones costarricenses.
* Mantiene contraste WCAG AA sobre el titular y accesos directos de navegación pública y modal de accesibilidad desde el encabezado superior.

### 02 · Portada con Simulador en Zona Crítica

![Portada con Simulador en Zona Crítica](./mockups/img/02-portada-critico-escritorio-oscuro.png)

* Demuestra la paridad 1:1 entre el medidor orbital en sobreendeudamiento crítico (`65.29%`) y la transición cromática fluida hacia **Obsidiana Rubí + Oro Ático y Perla**.
* Muestra alerta visual inmediata de déficit mensual proyectado (`-₡125,000.00`) calculada en el cliente sin latencia ni llamadas de red innecesarias.
* Preserva legible cada tarjeta y deslizador gracias al velado perimetral oscuro que evita lavado de contraste.

### 03 · Portada en Modo Claro (Mármol Pentélico)

![Portada en Modo Claro Mármol Pentélico](./mockups/img/03-portada-escritorio-claro.png)

* Aplica la superficie clara **Mármol Pentélico** (`#F2F6FC` y `#FFFFFF`) con tipografía oscura `#0F2942` y anillo armilar en azul zafiro y Oro Ático.
* Permite alternar el tema desde el modal público de accesibilidad incluso antes de iniciar sesión.

### 04 · Acceso Monolito Orbital

![Acceso Monolito Orbital](./mockups/img/04-acceso-monolito-escritorio.png)

* Tarjeta monolítica centrada con pestañas para **Iniciar sesión** y **Crear cuenta**, evitando exponer credenciales o textos prellenados.
* Comunica las tres garantías de seguridad en el pie del monolito: cifrado en tránsito, sesión en memoria sin almacenamiento web expuesto y cumplimiento de la Ley N.º 8968.

### 05 · Pantalla Dedicada de Estado HTTP 404

![Estado HTTP 404](./mockups/img/05-estado-404-escritorio.png)

* Pantalla dedicada para rutas inexistentes con código tipográfico `404`, distintivo **Ruta no localizada** y navegación segura de retorno.
* Reutiliza `BovedaSolonCanvas` en modo centrado sin filtrar trazas internas ni información técnica del servidor.

### 06 · Modal Aeroespacial Consejo del Día

![Modal Consejo del Día](./mockups/img/06-modal-consejo-diario-escritorio.png)

* Se despliega automáticamente una única vez por día al ingresar el usuario autenticado, adaptándose al contexto real del rol (en la captura: exposición cambiaria entre colones y dólares).
* Muestra fecha localizada (`06 dic 2026`), categoría del consejo, acción sugerida práctica y control para desactivar futuros avisos automáticos, sin numeradores rígidos ni códigos internos.

### 07 · Panel Principal del Deudor

![Panel Principal del Deudor](./mockups/img/07-panel-deudor-escritorio.png)

* Reúne la **Tarjeta Recordatorio del Consejo del Día** con acceso manual de lectura y tarjetas clave de ingreso neto, gastos fijos, deudas vigentes multimoneda (`CRC` y `USD`) y último compromiso medido.
* Incluye gráfica de distribución mensual en dona (`47% libre`) y listado de historial de análisis financieros con lectura determinista.

### 08 · Finanzas y Administración de Deudas

![Finanzas y Administración de Deudas](./mockups/img/08-finanzas-deudas-escritorio.png)

* Combina barra de búsqueda en tiempo real, filtros por estado (`Todas`, `Activas`, `Pausadas`), selector por moneda y ordenamiento cronológico o por monto.
* Cada tarjeta muestra saldo pendiente, meses restantes, liquidación estimada, conteo de pagos registrados, acciones seguras (`Registrar pago`, `Pausar`, `Archivar`) y barra real de avance (`10%`, `₡180,000.00 de ₡1,800,000.00`).

### 09 · Escáner Óptico y Confirmación de Oferta

![Escáner Óptico y Confirmación](./mockups/img/09-escaner-credito-escritorio.png)

* Exige confirmación explícita de privacidad previa a cualquier envío de imagen (`0 s` de retención en disco/BD) y ofrece visor óptico junto con ingreso manual estructurado.
* Precarga y valida montos de oferta (`Cocina Vitroceramica 4 Discos`, `₡389,000`, prima `₡39,000`, cuota `₡18,200`, `24` meses) con vista previa determinista antes de guardar.

### 10 · Detalle Determinista del Análisis

![Detalle Determinista del Análisis](./mockups/img/10-detalle-analisis-escritorio.png)

* Presenta costo total real con prima (`₡751,000.00`), intereses y recargos (`₡302,000.00`), tasa nominal y TEA (`37.14%`), excedente libre residual (`₡387,722.60`) y barra de tramo de compromiso (`21.29% · Saludable`).
* Integra diagnóstico de salud financiera, etiqueta `[Dato por validar]` cuando la situación tributaria del comercio queda pendiente, comparador de precios por comercio y simulador de abonos extra.

### 11 · Asistente Financiero Personal

![Asistente Financiero Personal](./mockups/img/11-asistente-financiero-escritorio.png)

* Carga telemetría real del usuario en tiempo real (`₡950,000.00` ingreso, `₡360,000.00` gastos, `₡182,777.40` cuotas vigentes incluyendo exposición en dólares, `₡407,222.60` salario libre y `19.24%`).
* Responde preguntas de escenario usando el motor determinista para cuantificar el nuevo compromiso (`25.03%`) y ofrece recomendaciones prácticas y pregunta sugerida de seguimiento.

### 12 · Consejero Normativo Costarricense

![Consejero Normativo Costarricense](./mockups/img/12-consejero-rag-escritorio.png)

* Orienta exclusivamente sobre el marco jurídico costarricense (Ley N.º 7472, Ley N.º 9859 de Usura y Ley N.º 8968) mediante recuperación documental en dos pasos en modo fail-closed.
* Adjunta insignias de trazabilidad con las fuentes normativas exactas citadas (`RAG-007` y `RAG-008`), sin inventar artículos ni remitir fuera del corpus oficial.

### 13 · Bandeja del Asesor Financiero

![Bandeja del Asesor Financiero](./mockups/img/13-bandeja-asesor-escritorio.png)

* Lista casos críticos autorizados mediante consentimiento explícito del deudor sin exponer nombre ni correo personal (protección de identidad por principio de mínimo privilegio).
* Exhibe el diagnóstico determinista (`TEA`, costo total, excedente libre), estado de seguimiento, editor autoajustable con contador de palabras y asistencia para redactar el plan de acción.

### 14 · Panel del Administrador

![Panel del Administrador](./mockups/img/14-panel-administrador-escritorio.png)

* Reúne cuatro módulos administrativos: gestión de roles, parámetros operativos, sincronización con el Banco Central de Costa Rica y **Reporte ejecutivo agregado**.
* Genera métricas agregadas completamente anónimas (usuarios totales, análisis registrados, casos críticos y promedio de endeudamiento) acompañadas de tendencias operativas sin revelar datos personales.

### 15 · Panel de Auditoría y Gobernanza

![Panel de Auditoría y Gobernanza](./mockups/img/15-panel-auditor-escritorio.png)

* Consolida la bitácora técnica sin datos personales, el historial de consentimientos legales, las eliminaciones definitivas bajo Ley N.º 8968 y el informe de cumplimiento.
* Incorpora barra multifiltro con selector de agente, estado, buscador textual, sello horario con segundos exactos (`HH:mm:ss`) y el componente calendario aeroespacial `SelectorFechaAero` desplegado en línea.

### 16 · Centro de Perfil y Accesibilidad

![Centro de Perfil y Accesibilidad](./mockups/img/16-perfil-accesibilidad-escritorio.png)

* Centraliza el cambio inmediato de apariencia (Obsidiana Egea oscura o Mármol Pentélico claro), escala tipográfica global con vista previa en vivo (`Pequeño`, `Mediano`, `Grande`) y matriz de 7 filtros SVG reales de daltonismo.
* Persiste cada ajuste en `preferencias_usuario` por cuenta sin depender de almacenamiento local en el navegador.

---

## 4. Galería de Mockups Móviles (390x844)

Todas las pantallas móviles fueron validadas mediante evaluación del DOM confirmando `document.documentElement.scrollWidth <= window.innerWidth` (**cero desbordamiento horizontal**) en viewport `390x844`.

| Portada Hero Móvil | Acceso Monolito Móvil | Panel Deudor Móvil |
| :---: | :---: | :---: |
| ![Portada Hero Móvil](./mockups/img/17-portada-movil-oscuro.png) | ![Acceso Monolito Móvil](./mockups/img/18-acceso-monolito-movil.png) | ![Panel Deudor Móvil](./mockups/img/19-panel-deudor-movil.png) |
| **17 · Portada Hero (`390x844`):** titular, botones de acción, cita editorial, Bóveda de Solón completa y simulador rápido apilados en columna única sin recorte. | **18 · Acceso Monolito (`390x844`):** formulario accesible con botones táctiles y garantía de sesión en memoria ajustada al ancho móvil. | **19 · Panel Principal (`390x844`):** navegación compacta con menú hamburguesa, recordatorio contextual del consejo del día y tarjetas KPI apiladas. |

| Escáner Óptico Móvil | Asistente Financiero Móvil | Configuración e Idiomas Móvil |
| :---: | :---: | :---: |
| ![Escáner Óptico Móvil](./mockups/img/20-escaner-movil.png) | ![Asistente Financiero Móvil](./mockups/img/21-asistente-movil.png) | ![Configuración e Idiomas Móvil](./mockups/img/22-perfil-configuracion-movil.png) |
| **20 · Escáner (`390x844`):** verificación de privacidad y visor óptico listos para carga desde galería o cámara en dispositivos táctiles. | **21 · Asistente (`390x844`):** tarjetas de salario libre y compromiso seguidas de burbujas conversacionales legibles sin desbordar tablas ni texto. | **22 · Configuración (`390x844`):** interruptores accesibles para lente magnética, animación armilar, 5 idiomas y avisos diarios. |

---

## 5. Flujos de Usuario Cubiertos

1. **Deudor (`/panel`, `/cuenta`, `/escaner`, `/analisis/:id`, `/asistente`, `/consejero`, `/perfil`):** evaluación inmediata sin registro en portada (`/`), diagnóstico determinista completo de cuotas, intereses implícitos y capacidad real, comparación verificada por modelo en Costa Rica, gestión de obligaciones en `CRC` y `USD`, asistente financiero contextual y consejero jurídico fail-closed.
2. **Asesor financiero (`/asesor`):** bandeja de casos con consentimiento expreso e identidad anónima, telemetría exacta del análisis y editor autoajustable con borrador orientativo.
3. **Administrador (`/admin`):** gobierno de roles por mínimo privilegio, ajuste de parámetros operativos, sincronización con tipos de cambio del BCCR y métricas agregadas sin exposición personal.
4. **Auditor de gobernanza (`/auditoria`):** trazabilidad completa de ejecuciones de modelos IA con latencia y estado, auditoría de consentimientos revocables, registro de eliminaciones bajo Ley N.º 8968 y generación de informes de cumplimiento.
