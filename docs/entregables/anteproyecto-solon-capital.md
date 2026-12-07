# Anteproyecto — Solón Capital

**Programa académico:** FWD Costa Rica — Proyecto Final Full Stack  
**Título del proyecto:** Solón Capital — Plataforma Web de Análisis Determinista de Endeudamiento y Defensa Financiera del Consumidor en Costa Rica  
**Autor:** Eiker Manuel Abarca Murillo (`@EikMan07`)  
**Versión:** `1.0.0`  
**Fecha:** Diciembre de 2026  
**Aplicación en producción:** `https://solon-capital.vercel.app`  
**API Backend en producción:** `https://solon-capital-api.onrender.com/api/health`  
**Orquestador n8n `1.80.3`:** `https://solon-capital-n8n.onrender.com/healthz`  
**Repositorio GitHub:** `https://github.com/EikMan07/Solon-Capital`

---

## Índice

1. [Introducción y Planteamiento del Problema](#1-introducción-y-planteamiento-del-problema)
2. [Objetivos del Proyecto](#2-objetivos-del-proyecto)
3. [Desarrollo y Arquitectura Real Implementada](#3-desarrollo-y-arquitectura-real-implementada)
4. [Requerimientos Funcionales y No Funcionales](#4-requerimientos-funcionales-y-no-funcionales)
5. [Historias de Usuario](#5-historias-de-usuario)

---

## 1. Introducción y Planteamiento del Problema

En Costa Rica, miles de consumidores adquieren electrodomésticos, equipos tecnológicos y bienes duraderos mediante créditos comerciales a plazos, tarjetas departamentales o financiamientos en tiendas, frecuentemente sin contar con visibilidad clara sobre el costo total real, la Tasa Efectiva Anual implícita ni el impacto efectivo de las cuotas sobre su flujo mensual. La combinación de precios de contado omitidos o inflados, tasas promocionales escalonadas que aumentan abruptamente tras los primeros meses, comisiones ocultas, penalizaciones por cancelación anticipada y exposición cambiaria en deudas pactadas en dólares cuando el ingreso es en colones incrementa el riesgo de sobreendeudamiento.

Al mismo tiempo, el ecosistema normativo costarricense —en particular la **Ley N.º 7472** de Promoción de la Competencia y Defensa Efectiva del Consumidor, la **Ley N.º 9859** (reforma sobre límites máximos a tasas de interés y usura) y la **Ley N.º 8968** de Protección de la Persona frente al Tratamiento de sus Datos Personales— exige transparencia informativa, consentimiento expreso e irreversible capacidad de supresión de datos personales.

**Solón Capital** resuelve este problema integrando extracción visual asistida por IA sobre etiquetas de ofertas comerciales, cálculo financiero 100% determinista en servidor, comparación verificada de precios de contado en comercios reales de Costa Rica, simulación de amortización con abonos extraordinarios y penalización anticipada, consejería normativa fail-closed basada en documentos propios de Costa Rica y gobernanza estricta sin exposición de datos personales hacia proveedores externos ni orquestadores asíncronos.

---

## 2. Objetivos del Proyecto

### Objetivo General

Desarrollar e implementar una plataforma web full-stack responsiva de análisis determinista de endeudamiento y defensa financiera del consumidor en Costa Rica, apoyada por ocho agentes de inteligencia artificial auditados, automatización asíncrona libre de datos personales y controles de seguridad y privacidad conformes a la Ley N.º 8968 y OWASP Top 10:2025.

### Objetivos Específicos

1. Diseñar e implementar una base de datos relacional PostgreSQL normalizada en Tercera Forma Normal (3FN) con migraciones reversibles, restricciones `CHECK`, auditoría de agentes de IA, consentimientos revocables y baja definitiva atómica con anonimización criptográfica.
2. Construir una API REST segura en Node.js y Express con motor financiero determinista, validación estricta mediante Zod, autenticación JWT en cookie `__Host-sid` con revocación en base de datos, defensa CSRF en tres capas y control de acceso basado en cuatro roles excluyentes.
3. Integrar ocho agentes de inteligencia artificial sobre Groq API (`qwen/qwen3.8-27b` y `openai/gpt-oss-120b`) con enmascaramiento previo de datos personales, delimitación anti-prompt-injection (`<UNTRUSTED_DATA>`) y respaldo determinista ante degradación o límites de cuota.
4. Conectar servicios externos oficiales y de soporte —Banco Central de Costa Rica (SDDE 317/318), Ministerio de Hacienda, Brevo Transactional Email API v3 por HTTPS (con respaldo Resend), workflows n8n sin datos personales y cron diario en GitHub Actions— garantizando resiliencia y trazabilidad.
5. Desarrollar una aplicación SPA responsiva en React y Vite bajo la identidad visual Banca Privada Aeroespacial con soporte multilenguaje en cinco idiomas, siete filtros SVG de accesibilidad visual, interfaz adaptada por rol, pruebas automatizadas en Jest y Vitest y despliegue continuo en producción.

---

## 3. Desarrollo y Arquitectura Real Implementada

### 3.1 Stack Tecnológico y Topología de Producción

| Capa | Tecnología | Alojamiento en Producción | Responsabilidad Real Verificada |
| :--- | :--- | :--- | :--- |
| **Frontend SPA** | React 19, Vite 6, React Router 7, Framer Motion 14, Lucide React | **Vercel** (`https://solon-capital.vercel.app`) | Interfaz responsiva para 4 roles, proxy mismo origen `/api/:path*`, sesión exclusivamente en memoria, i18n completo en 5 idiomas y accesibilidad WCAG |
| **Backend API** | Node.js 20 LTS (CommonJS), Express 4.21, Sequelize v6.37, Zod 3.24, `bcryptjs`, `jsonwebtoken`, `helmet` | **Render Oregon** (`https://solon-capital-api.onrender.com`) | Motor financiero determinista, RBAC estricto, cookie `__Host-sid`, CSRF HMAC, 8 agentes IA e integraciones HTTPS |
| **Base de Datos** | PostgreSQL 15+ en 3FN (`16` tablas de dominio + `SequelizeMeta` = `17` en `public`, esquema separado `n8n`) | **Supabase** (Session Pooler IPv4 `:5432`) | Persistencia relacional, `10` migraciones reversibles (`20261126000001`–`20261207000001`), FTS español con índice GIN para RAG y recuperación segura por hash SHA-256 |
| **IA y Razonamiento** | Groq API (`groq-sdk`): `qwen/qwen3.8-27b` (visión) y `openai/gpt-oss-120b` (texto/búsqueda) | **Groq Cloud** (invocado desde Express en Render) | Extracción visual desde RAM (`0 s` de retención), cláusulas, comparador anti-SSRF, RAG fail-closed, asistencia y auditoría |
| **Automatización y Correo** | n8n Docker (`docker.io/n8nio/n8n:1.80.3`), GitHub Actions (`cron-bccr-diario.yml`), Brevo API v3 HTTPS (respaldo Resend) | **Render Oregon** (`https://solon-capital-n8n.onrender.com`) + GitHub | 3 workflows JSON sin PII (`WF1`, `WF2`, `WF3`) con validación `notEmpty` + `equals` sobre `X-N8N-Secret` y envío transaccional HTTPS |

### 3.2 Modelo de Roles y Decisiones Arquitectónicas Documentadas

* **Cuatro roles institucionales con restricción `CHECK` aprobada:** el sistema separa de forma excluyente los perfiles `deudor`, `asesor_financiero`, `administrador` y `auditor_gobernanza`. En acuerdo académico formal con el profesor del programa, el repositorio mantiene la columna `usuarios.rol` validada mediante `CONSTRAINT chk_usuarios_rol CHECK (rol IN (...))` en PostgreSQL y `authorizeRoles(...)` en Express, en lugar de crear tablas adicionales `roles` y `usuario_roles`.
* **Frontera determinista (ADR-0001 y ADR-0002):** ninguna operación aritmética financiera (costo total real, intereses, TNA/TEA por TIR implícita, tasas escalonadas, amortización con penalización anticipada, tramos continuos de DTI y Excedente Libre Residual) ni decisión vinculante se delega a modelos de lenguaje.
* **Privacidad y Ley N.º 8968 (ADR-0003):** todo texto hacia Groq pasa por `piiMasker.js`, las imágenes escaneadas se procesan únicamente en memoria RAM tras consentimiento explícito, n8n jamás recibe correos ni nombres (`EXECUTIONS_DATA_SAVE_ON_SUCCESS=none`, retención `1 h`), y `DELETE /api/cuenta` ejecuta borrado físico de `usuarios` con anonimización SHA-256 en bitácoras y consentimientos.

### 3.3 Identidad Visual, Internacionalización y Accesibilidad

* **Sistema visual:** Libro de Marca v3.0 (*Banca Privada Aeroespacial + Bóveda de Solón v3.0*) con paleta Mar Egeo, Mármol Pentélico y Oro Ático y cero tonos verde esmeralda; el fondo de la bóveda permanece estable en tema oscuro/claro y el círculo orbital reacciona de forma continua a los 4 niveles financieros.
* **Internacionalización y accesibilidad:** cinco idiomas completos (`es`, `en`, `ja`, `pt`, `de`), siete filtros SVG reales de daltonismo, tres tamaños tipográficos globales, experiencia de primer ingreso unisex con 12 máximas de Solón de Atenas y catálogo contextual de 34 micro-consejos diarios.

---

## 4. Requerimientos Funcionales y No Funcionales

### 4.1 Requerimientos Funcionales (`RF-01` a `RF-18`)

| Código | Nombre | Descripción | Prioridad | Rol / Módulo | Estado |
| :--- | :--- | :--- | :---: | :--- | :--- |
| `RF-01` | Registro con consentimiento informado | Permite crear cuenta asignando exclusivamente rol `deudor`, exigiendo aceptación de Términos y Política de Privacidad registrada en `consentimientos_legales`. | Alta | Público / Auth (`RegistroPage.jsx`) | Implementado |
| `RF-02` | Autenticación segura en memoria | Autentica credenciales con `bcryptjs`, emite cookie `__Host-sid` (`HttpOnly`, `SameSite=Lax`) y restaura sesión vía `/api/auth/me` sin `localStorage`. | Alta | Todos / Auth (`LoginPage.jsx`) | Implementado |
| `RF-03` | Centro de perfil global, idioma y accesibilidad | Permite configurar idioma (`es`, `en`, `ja`, `pt`, `de`), tema claro/oscuro, tamaño tipográfico, 7 filtros SVG de daltonismo, avatar (`<= 512 KB`) y aviso diario. | Media | Todos / Perfil (`PerfilUsuarioPage.jsx`) | Implementado |
| `RF-04` | Primer ingreso unisex y micro-consejo diario | Muestra bienvenida unisex (12 variantes) en el primer ingreso y luego un consejo diario contextual del catálogo de 34 ítems sin repetir al instante. | Baja | Autenticados / `preferenciasService.js` | Implementado |
| `RF-05` | Gestión de perfil financiero y deudas multimoneda | Administra ingreso neto, gastos fijos y obligaciones en `CRC`/`USD` con saldo inicial, pagos atómicos con avance, archivado y filtros en tiempo real. | Alta | `deudor` / `CuentaDeudorPage.jsx` | Implementado |
| `RF-06` | Escáner óptico IA y captura manual inteligente | Extrae campos de oferta desde imagen JPEG en RAM (`Agente 1`) con recálculo de cuota coherente o permite ingreso manual completo antes de persistir. | Alta | `deudor` / `EscanerCreditoPage.jsx` | Implementado |
| `RF-07` | Cálculo determinista, edición y eliminación de análisis | Calcula TNA/TEA por TIR, costo total real, intereses, tasas escalonadas, DTI en 4 tramos y Excedente Libre Residual; soporta `PATCH` y `DELETE /api/analisis/:id`. | Alta | `deudor` / `DetalleAnalisisPage.jsx` | Implementado |
| `RF-08` | Auditoría informativa de cláusulas | Analiza texto contractual (`Agente 2`) detectando saltos de tasa, tasas mencionadas y porcentaje de penalización anticipada sin emitir dictámenes legales. | Media | `deudor` / `DetalleAnalisisPage.jsx` | Implementado |
| `RF-09` | Comparador de precios en comercios reales | Busca ofertas web verificadas (`Agente 3`) separando modelo exacto vs. similares, bloqueando listados genéricos y categorías cruzadas, con respaldo SQL. | Alta | `deudor` / `DetalleAnalisisPage.jsx` | Implementado |
| `RF-10` | Simulador de abonos extra con penalización | Simula amortización mensual con abono extra y comisión anticipada enlazada al Agente 2, evaluando si conviene el abono neto (`Agente 4`). | Alta | `deudor` / `DetalleAnalisisPage.jsx` | Implementado |
| `RF-11` | Asistente financiero personal conversacional | Responde dudas sobre flujo libre y simula nuevos préstamos/cuotas en tiempo real sobre cifras deterministas sin PII enviada a Groq (`asistenteFinancieroAgent.js`). | Media | `deudor` / `AsistenteFinancieroPage.jsx` | Implementado |
| `RF-12` | Consejero normativo costarricense RAG | Responde consultas legales en modo fail-closed citando exclusivamente fichas verificadas de `documentos_rag` (Leyes 7472, 9859 y 8968) vía FTS GIN (`Agente 5`). | Media | `deudor` / `ConsejeroRagPage.jsx` | Implementado |
| `RF-13` | Acompañamiento opt-in y bandeja del asesor | Permite al deudor solicitar o revocar consentimiento de asesoría para análisis críticos (`DTI > 50%`); el asesor revisa casos anonimizados y usa borrador IA. | Alta | `deudor`, `asesor_financiero` / `AsesorBandejaPage.jsx` | Implementado |
| `RF-14` | Administración de roles, parámetros y BCCR | Permite cambiar roles (protegiendo el último administrador), editar parámetros, sincronizar tipo de cambio BCCR y emitir reportes ejecutivos (`Agente 7`). | Alta | `administrador` / `AdminPanelPage.jsx` | Implementado |
| `RF-15` | Panel de auditoría, filtros horarios y Ley 8968 | Expone bitácora IA, consentimientos y bajas anónimas con `SelectorFechaAero`, sello `HH:mm:ss` y generación de informe multiidioma (`Agente 8`). | Alta | `auditor_gobernanza` / `AuditorPanelPage.jsx` | Implementado |
| `RF-16` | Baja definitiva Ley N.º 8968 (`deudor`) y notificaciones HTTPS | Ejecuta borrado físico de usuario, anonimización SHA-256 en bitácoras/consentimientos, envío de correos vía Brevo API v3 (respaldo Resend) y aviso WF1/WF3 a n8n. | Alta | `deudor` (`CuentaDeudorPage`) / Backend | Implementado |
| `RF-17` | Recuperación de contraseña con token temporal por correo | Permite solicitar restablecimiento en `/recuperar-password`, almacena hash SHA-256 en `tokens_recuperacion_password` (vigencia 30 min), envía enlace real vía Brevo API v3 y revoca sesiones previas al restablecer en `/restablecer-password`. | Alta | Todos / Auth (`RecuperarPasswordPage.jsx`, `RestablecerPasswordPage.jsx`) | Completado |
| `RF-18` | Baja definitiva en UI para los 4 roles | Expone `ModalBajaCuenta` dentro de `/perfil` (`PerfilUsuarioPage.jsx`) para `deudor`, `asesor_financiero`, `administrador` (con manejo `HTTP 409` de administrador único) y `auditor_gobernanza`. | Media | Todos / Perfil (`PerfilUsuarioPage.jsx`) | Completado |

### 4.2 Requerimientos No Funcionales (`RNF-01` a `RNF-10`)

| Código | Nombre | Descripción | Prioridad | Módulo | Estado |
| :--- | :--- | :--- | :---: | :--- | :--- |
| `RNF-01` | Seguridad de sesión, CSRF y control de acceso | JWT `HS256` deslizante `25 m` y techo `8 h`, `token_version` en BD, cookie `__Host-sid`, CSRF HMAC en 3 capas y RBAC verificado en cada petición. | Alta | Backend / Frontend | Implementado |
| `RNF-02` | Validación estricta y SQL parametrizado | Validación de entradas con esquemas Zod `.strict()` antes de controladores y consultas exclusivamente parametrizadas vía Sequelize ORM. | Alta | Backend | Implementado |
| `RNF-03` | Defensa anti-SSRF y anti-prompt-injection | Verificación DNS anti-SSRF por salto HTTP en `comparadorComerciosAgent.js` (`<= 24576 B`) y escape de `<UNTRUSTED_DATA>` en `groqClient.js`. | Alta | Backend IA | Implementado |
| `RNF-04` | Privacidad cero PII en n8n y logs | Bloqueo `notEmpty` + `equals` fail-closed en los 3 workflows JSON de n8n, `EXECUTIONS_DATA_SAVE_ON_SUCCESS=none` (`1 h`) y enmascaramiento en logs. | Alta | Backend / `workflows-n8n/` | Implementado |
| `RNF-05` | Resiliencia de integraciones externas | Cascada BCCR en 4 niveles (`8000 ms`), caché Hacienda (`4000 ms`, 7 días), Brevo (`6000 ms`) con respaldo Resend y fallback determinista en los 8 agentes. | Alta | Backend Services | Implementado |
| `RNF-06` | Integridad relacional 3FN sin alteraciones destructivas | Esquema PostgreSQL de 16 tablas de dominio en 3FN mediante 10 migraciones reversibles (`up`/`down`) con restricciones `CHECK` y sin `sequelize.sync({ force/alter })`. | Alta | Base de Datos | Completado |
| `RNF-07` | Diseño responsivo sin desbordamiento y pantallas HTTP | Operación fluida en escritorio (`1440px`) y móvil (`390px`) sin scroll horizontal no deseado, con vistas dedicadas `401`, `403`, `404` y `429`. | Media | Frontend | Implementado |
| `RNF-08` | Accesibilidad e internacionalización integral | 5 idiomas completos, 7 filtros SVG reales de daltonismo, 3 escalas tipográficas y preferencia de movimiento reducido en `preferencias_usuario`. | Media | Frontend | Implementado |
| `RNF-09` | Cobertura de pruebas automatizadas y auditoría continua | Suite Jest + Supertest en backend (`>= 85%` ramas en módulos críticos), Vitest + RTL en frontend y scripts `lint-backend` / `audit-web-security` con 0 fallos. | Alta | QA / Gobernanza | Implementado |
| `RNF-10` | Transparencia ampliada en aviso legal UI | Expone en `LegalPage.jsx` el listado explícito de datos no recolectados, terceros externos (Groq, BCCR, Hacienda, Brevo, Resend, Supabase, Render, Vercel y n8n sin PII), plazos de retención, uso aceptable y límites de IA. | Media | Frontend Legal (`LegalPage.jsx`) | Completado |

---

## 5. Historias de Usuario

### HU-01 · Registro informado con consentimiento expreso
**Como** ciudadano consumidor, **quiero** crear mi cuenta aceptando de forma explícita los Términos y la Política de Privacidad, **para** usar Solón Capital con garantías reales bajo la Ley N.º 8968.  
* **Prioridad:** Alta | **Requerimientos relacionados:** `RF-01`, `RF-16`, `RNF-01`, `RNF-04`
* **Criterios de aceptación:**
  1. El formulario de `/registro` bloquea el envío si la casilla de consentimiento no está marcada.
  2. El backend asigna siempre `rol: 'deudor'` ignorando cualquier campo no permitido (`.strict()`).
  3. Se crea el registro de consentimiento en `consentimientos_legales` dentro de la misma transacción SQL y se dispara correo de bienvenida sin bloquear la respuesta.

### HU-02 · Inicio de sesión seguro sin exposición en almacenamiento web
**Como** usuario registrado de cualquiera de los cuatro roles, **quiero** iniciar sesión y mantener mi sesión protegida ante refrescos de página, **para** trabajar sin exponer mi token en `localStorage` ni `sessionStorage`.  
* **Prioridad:** Alta | **Requerimientos relacionados:** `RF-02`, `RNF-01`
* **Criterios de aceptación:**
  1. El token JWT se almacena en cookie `HttpOnly` (`__Host-sid` en producción) con expiración deslizante de 25 minutos y tope absoluto de 8 horas.
  2. El cierre de sesión incrementa `token_version` en PostgreSQL e invalida inmediatamente tokens previos.
  3. Al vencer la sesión con HTTP `401`, la aplicación redirige a `/401` y `/login`.

### HU-03 · Escaneo de etiqueta comercial con confirmación humana previa
**Como** deudor, **quiero** subir o fotografiar una etiqueta de financiamiento sin exponer datos personales y revisar los datos extraídos antes de calcular, **para** evitar cálculos erróneos por letras pequeñas o imágenes borrosas.  
* **Prioridad:** Alta | **Requerimientos relacionados:** `RF-06`, `RNF-03`, `RNF-05`
* **Criterios de aceptación:**
  1. La carga exige marcar el checkbox previo de privacidad, comprime la imagen en cliente y la procesa en RAM (`0 s` de persistencia en disco o BD).
  2. Campos con confianza `baja` se destacan para revisión manual y la coherencia de cuota permite recalcular antes de guardar.
  3. Si Groq Vision no responde, el flujo degrada inmediatamente a captura manual sin perder avance.

### HU-04 · Diagnóstico determinista del costo real y capacidad de pago
**Como** deudor, **quiero** conocer el costo total real, los intereses totales, la TNA/TEA implícita y mi nivel de endeudamiento sobre mi salario neto, **para** decidir objetivamente antes de firmar un crédito.  
* **Prioridad:** Alta | **Requerimientos relacionados:** `RF-05`, `RF-07`, `RNF-02`, `RNF-06`
* **Criterios de aceptación:**
  1. Todo cálculo corre en `motorFinancieroService.js` contemplando deudas vigentes activas en `CRC` y `USD` con el tipo de cambio BCCR vigente.
  2. Se muestra alerta `[Dato por validar]` cuando el tipo de cambio supera 72 horas o Hacienda no confirma cédula jurídica.
  3. El usuario puede editar (`PATCH`) o eliminar (`DELETE`) análisis propios y nunca acceder a análisis de terceros (`404` anti-IDOR).

### HU-05 · Comparación verificada de precios de contado en comercios de Costa Rica
**Como** deudor, **quiero** comparar el precio financiado contra precios de contado verificados en comercios costarricenses, **para** detectar sobrecostos y distinguir coincidencias exactas de alternativas similares.  
* **Prioridad:** Alta | **Requerimientos relacionados:** `RF-09`, `RNF-03`, `RNF-05`
* **Criterios de aceptación:**
  1. Solo se presentan enlaces `https://` presentes en metadatos verificados y validados en vivo contra DNS anti-SSRF, bloqueando listados genéricos y categorías cruzadas.
  2. Se separan visualmente coincidencias de modelo exacto y opciones similares, usando `catalogo_precios_referenciales` como respaldo controlado.

### HU-06 · Auditoría de cláusulas y simulación de abono extraordinario
**Como** deudor, **quiero** revisar cláusulas contractuales en busca de penalizaciones y simular abonos extra a capital descontando posibles multas, **para** saber si me conviene adelantar pagos.  
* **Prioridad:** Alta | **Requerimientos relacionados:** `RF-08`, `RF-10`, `RNF-05`
* **Criterios de aceptación:**
  1. El Agente 2 detecta porcentaje de penalización anticipada y alimenta automáticamente el simulador determinista de amortización.
  2. El simulador calcula meses reducidos, intereses ahorrados brutos, penalización estimada y ahorro neto sin modificar cifras mediante IA.

### HU-07 · Administración de deudas actuales en colones y dólares
**Como** deudor, **quiero** registrar pagos parciales, pausar, archivar y filtrar mis obligaciones vigentes, **para** mantener actualizado mi excedente libre real.  
* **Prioridad:** Media | **Requerimientos relacionados:** `RF-05`, `RNF-02`
* **Criterios de aceptación:**
  1. Cada abono actualiza atómicamente saldo pendiente, meses restantes y conteo de pagos registrados, archivando la deuda automáticamente al liquidar el saldo.
  2. Existen filtros en tiempo real por estado, moneda y texto de búsqueda.

### HU-08 · Asistencia financiera conversacional y consejería normativa fail-closed
**Como** deudor, **quiero** consultar escenarios personales de presupuesto y dudas legales basadas en normativa costarricense, **para** recibir orientación educativa con citas verificadas y sin inventos.  
* **Prioridad:** Media | **Requerimientos relacionados:** `RF-11`, `RF-12`, `RNF-03`, `RNF-05`
* **Criterios de aceptación:**
  1. El Asistente Personal simula montos y plazos con cálculo determinista en servidor sin enviar PII a Groq.
  2. El Consejero RAG ejecuta recuperación en `documentos_rag` (Leyes 7472, 9859 y 8968) y responde en modo fail-closed si no halla sustento documental.

### HU-09 · Solicitud y revocación de acompañamiento financiero por consentimiento
**Como** deudor en sobreendeudamiento crítico, **quiero** autorizar o revocar el acceso de un asesor financiero a un análisis puntual, **para** recibir recomendaciones técnicas sin perder control sobre mi privacidad.  
* **Prioridad:** Alta | **Requerimientos relacionados:** `RF-13`, `RNF-01`, `RNF-04`
* **Criterios de aceptación:**
  1. Solo análisis con `DTI > 50.00%` son elegibles para crear caso con consentimiento explícito en `consentimientos_legales`.
  2. Al revocar (`POST /api/asesoria/casos/:id/revocar`), el caso desaparece inmediatamente de la bandeja del asesor y cualquier petición suya posterior recibe `403`.

### HU-10 · Atención de casos anonimizados en bandeja del asesor financiero
**Como** asesor financiero, **quiero** consultar los indicadores técnicos de casos autorizados (sin ver identidad del deudor) y apoyarme en un borrador orientativo, **para** emitir recomendaciones claras de reestructuración.  
* **Prioridad:** Alta | **Requerimientos relacionados:** `RF-13`, `RNF-01`, `RNF-04`
* **Criterios de aceptación:**
  1. `/asesor` solo muestra casos con consentimiento vigente y nunca expone nombre, correo ni identificador directo del deudor.
  2. Solo usuarios con rol `asesor_financiero` pueden acceder al endpoint y registrar recomendaciones.

### HU-11 · Administración operativa y sincronización cambiaria BCCR
**Como** administrador del sistema, **quiero** gestionar roles de usuarios, parámetros del sistema, sincronización cambiaria con el BCCR y reportes ejecutivos agregados, **para** mantener vigente la referencia oficial de la plataforma.  
* **Prioridad:** Alta | **Requerimientos relacionados:** `RF-14`, `RNF-04`, `RNF-05`
* **Criterios de aceptación:**
  1. El cambio de rol protege al último administrador activo e incrementa `token_version` del usuario modificado.
  2. La sincronización BCCR persiste compra/venta en `tipos_cambio` y dispara alertas vía Brevo si la variación alcanza el umbral parametrizado.

### HU-12 · Auditoría de gobernanza e informes de cumplimiento Ley N.º 8968
**Como** auditor de gobernanza, **quiero** inspeccionar bitácoras anónimas de agentes IA, consentimientos, solicitudes de eliminación y generar reportes multiidioma, **para** verificar cumplimiento normativo sin acceder a PII.  
* **Prioridad:** Alta | **Requerimientos relacionados:** `RF-15`, `RNF-04`, `RNF-08`
* **Criterios de aceptación:**
  1. Los registros muestran `hash_usuario_anonimo` (SHA-256) y marcas horarias con segundos (`HH:mm:ss`), sin correos ni nombres.
  2. El Agente 8 genera el informe de cumplimiento en el idioma activo del auditor sin recomendar jamás conservar correos tras una baja.

### HU-13 · Derecho de supresión definitiva con notificación real vía Brevo API v3
**Como** usuario de Solón Capital, **quiero** eliminar definitivamente mi cuenta confirmando mi contraseña y recibir confirmación por correo a cualquier proveedor externo, **para** ejercer efectivamente mi derecho al olvido bajo la Ley N.º 8968.  
* **Prioridad:** Alta | **Requerimientos relacionados:** `RF-16`, `RF-18`, `RNF-04`, `RNF-05`
* **Criterios de aceptación:**
  1. `DELETE /api/cuenta` valida la contraseña actual con `bcryptjs`, borra `usuarios` en transacción ACID y anonimiza bitácoras y consentimientos con SHA-256.
  2. Express envía la confirmación mediante Brevo API v3 HTTPS (con respaldo Resend y logging sin PII) y notifica a `WF3` en n8n con `{ solicitud_id, hash_anonimo, fecha_baja }`.
  3. Los 4 roles (`deudor`, `asesor_financiero`, `administrador` y `auditor_gobernanza`) disponen de acceso a `ModalBajaCuenta` directamente desde `/perfil` (`PerfilUsuarioPage.jsx`) con bloqueo `HTTP 409` controlado si el usuario es el único administrador activo.

### HU-14 · Accesibilidad visual e internacionalización transversal en escritorio y móvil
**Como** persona usuaria en computadora o teléfono móvil, **quiero** alternar tema oscuro/claro, idioma, tamaño tipográfico y filtros de daltonismo sin perder legibilidad ni desbordar la pantalla, **para** operar la plataforma en condiciones accesibles.  
* **Prioridad:** Media | **Requerimientos relacionados:** `RF-03`, `RNF-07`, `RNF-08`
* **Criterios de aceptación:**
  1. Los 5 diccionarios (`es`, `en`, `ja`, `pt`, `de`) conservan paridad exacta de llaves validada por Vitest.
  2. Las preferencias se persisten en `preferencias_usuario` por usuario autenticado y en móvil (`390x844`) no existe desbordamiento horizontal.
