# Documentación Técnica de Agentes de IA e Integraciones Externas — Solón Capital

**Versión:** `1.1.0` (sincronizada con Bloques 1, 2 y 3 Pre-Defensa)  
**Política arquitectónica:** [ADR-0001](../adr/0001-modelo-y-proveedor-de-ia.md), [ADR-0002](../adr/0002-que-decide-la-ia.md) y [ADR-0003](../adr/0003-donde-viven-los-datos.md).

---

## 1. Los 8 Agentes de Inteligencia Artificial (`backend/src/services/ia/`)

Todos los agentes invocan exclusivamente **Groq API** mediante el cliente central [groqClient.js](../../backend/src/services/ia/groqClient.js) usando la llave del servidor (`GROQ_API_KEY`). Ningún agente realiza aritmética financiera ni emite decisiones crediticias vinculantes; toda salida JSON es validada con esquemas estrictos de **Zod** (`.strict()`), registrada en `bitacora_agentes_ia` y protegida frente a inyección de instrucciones mediante delimitación `` `<UNTRUSTED_DATA>` `` (OWASP LLM01).

### 1.1 Matriz Resumen

| Agente | Código en Bitácora | Archivo Principal | Modelo Real Vigente | Rol Backend | Vista Frontend |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **Agente 1** | `AGENTE_1_EXTRACTOR` | `extractorEtiquetasAgent.js` | `qwen/qwen3.8-27b` | `deudor` | `EscanerCreditoPage.jsx` |
| **Agente 2** | `AGENTE_2_AUDITOR_CONTRATOS` | `auditorContratosAgent.js` | `openai/gpt-oss-120b` | `deudor` | `DetalleAnalisisPage.jsx` |
| **Agente 3** | `AGENTE_3_COMPARADOR` | `comparadorComerciosAgent.js` | `openai/gpt-oss-120b` (`browser_search`) | `deudor` | `DetalleAnalisisPage.jsx` |
| **Agente 4** | `AGENTE_4_ESTRATEGA` | `estrategaAmortizacionAgent.js` | `openai/gpt-oss-120b` | `deudor` | `DetalleAnalisisPage.jsx` |
| **Agente 5** | `AGENTE_5_CONSEJERO_RAG` | `consejeroRagAgent.js` | `openai/gpt-oss-120b` | `deudor` | `ConsejeroRagPage.jsx` |
| **Agente 6** | `AGENTE_6_SALUD_FINANCIERA` | `saludFinancieraAgent.js` y `asistenteFinancieroAgent.js` | `openai/gpt-oss-120b` | `deudor` y `asesor_financiero` | `DetalleAnalisisPage.jsx`, `AsistenteFinancieroPage.jsx`, `AsesorBandejaPage.jsx` |
| **Agente 7** | `AGENTE_7_REPORTES` | `reportesEjecutivosAgent.js` | `openai/gpt-oss-120b` | `administrador` | `AdminPanelPage.jsx` |
| **Agente 8** | `AGENTE_8_CUMPLIMIENTO` | `cumplimientoLey8968Agent.js` | `openai/gpt-oss-120b` | `auditor_gobernanza` | `AuditorPanelPage.jsx` |

> [!NOTE]
> **Resolución de identificadores de modelo en `groqClient.js`:** `MODELOS_ACTIVOS_DEFECTO` define `vision: 'qwen/qwen3.8-27b'` y `texto/busqueda: 'openai/gpt-oss-120b'`. Adicionalmente, `MODELOS_DEPRECADOS_GROQ` remapea identificadores legados (`meta-llama/llama-4-scout-17b-16e-instruct` -> `qwen/qwen3.8-27b`, y `llama-3.3-70b-versatile`/`compound-beta` -> `openai/gpt-oss-120b`) si existieran variables anteriores.

---

### 1.2 Ficha Detallada por Agente

#### Agente 1 — Extractor Visual de Etiquetas (`extractorEtiquetasAgent.js`)
* **Objetivo de negocio:** extraer campos estructurados desde la fotografía de una cotización o etiqueta comercial en tienda física.
* **Rol autorizado y endpoint:** `deudor` en `POST /api/analisis/escanear`.
* **Entradas:** imagen JPEG comprimida en el cliente (`<= 1024px`, `< 1 MB`), validada por firma binaria en memoria RAM tras aceptación explícita de privacidad.
* **Salida esperada:** JSON estricto con `nombre_producto`, `comercio_nombre`, `cedula_juridica`, `moneda`, `precio_contado`, `prima`, `cuota`, `periodicidad`, `plazo_meses`, `tasa_anual_nominal`, `confianza_campos` y `campos_faltantes`.
* **Modelo y proveedor:** `qwen/qwen3.8-27b` en Groq API (`ejecutarAgenteVision`).
* **Protección de datos y degradación:** `0 s` de retención de la imagen en disco o BD; si Groq falla o responde `429`, degrada a `modo_manual: true` sin interrumpir el análisis y marca campos de confianza `baja` para validación humana.
* **Pantalla:** `/escaner` (`EscanerCreditoPage.jsx` + `FormularioConfirmacionEscaneo.jsx`).

#### Agente 2 — Auditor Informativo de Cláusulas (`auditorContratosAgent.js`)
* **Objetivo de negocio:** analizar texto de cláusulas de crédito para detectar alertas de penalización por pago anticipado, porcentaje asociado y saltos de tasa promocional a ordinaria.
* **Rol autorizado y endpoint:** `deudor` en `POST /api/analisis/:id/auditar-clausulas`.
* **Entradas:** `{ textoClausulas, nombreUsuario }`.
* **Salida esperada:** `{ riesgo_penalizacion_anticipada, porcentaje_penalizacion_detectado, salto_tasa_detectado, tasas_detectadas, alertas, resumen_sin_dictamen }` validado con `schemaAuditoriaContratos` (sin emitir dictamen legal).
* **Modelo y proveedor:** `openai/gpt-oss-120b` en Groq API (`ejecutarAgenteTexto`).
* **Protección de datos y degradación:** enmascaramiento previo con `piiMasker.js` y respaldo determinista por expresiones regulares (`construirRespaldoAuditor` y `extraerPorcentajePenalizacionTexto`).
* **Pantalla:** `/analisis/:id` (`DetalleAnalisisPage.jsx`).

#### Agente 3 — Comparador Verificado de Comercios (`comparadorComerciosAgent.js`)
* **Objetivo de negocio:** localizar precios de contado reales en comercios de Costa Rica para comparar contra el costo total financiado, distinguiendo coincidencia de modelo exacto vs. opciones similares.
* **Rol autorizado y endpoint:** `deudor` en `POST /api/analisis/:id/comparar-precios`.
* **Entradas:** datos del producto y moneda del análisis (`nombre_producto`, `precio_contado`, `moneda`).
* **Salida esperada:** lista clasificada de precios con URL `https://`, comercio, precio de contado, moneda y nivel (`modelo_exacto` o `similar`).
* **Modelo y proveedor:** `openai/gpt-oss-120b` con herramienta nativa `tools: [{ type: 'browser_search' }]` en Groq (`ejecutarAgenteBusqueda`).
* **Protección de datos y degradación:** conserva únicamente URLs presentes literalmente en `executed_tools`, ejecuta verificación HTTP en vivo con resolución DNS anti-SSRF (`<= 24576 B`), bloquea listados genéricos (`esUrlListadoGenerico`, `detectarHtmlListadoGenerico`), filtra categorías cruzadas y accesorios por marca compartida en modo fail-closed (`evaluarCoincidenciaProducto`), y usa `catalogo_precios_referenciales` en PostgreSQL como respaldo SQL (etiquetando `[DATO POR VALIDAR]` si `verificado_en` supera 30 días).
* **Pantalla:** `/analisis/:id` (`DetalleAnalisisPage.jsx`).

#### Agente 4 — Estratega de Amortización (`estrategaAmortizacionAgent.js`)
* **Objetivo de negocio:** redactar pasos accionables y advertencia de liquidez sobre una simulación determinista de abonos extraordinarios a capital.
* **Rol autorizado y endpoint:** `deudor` en `POST /api/analisis/:id/simular-amortizacion`.
* **Entradas:** métricas ya calculadas por `motorFinancieroService.js` (`abono_extra_mensual`, `meses_reducidos`, `intereses_ahorrados`, `penalizacion_anticipada_pct`, `monto_penalizacion_estimada`, `ahorro_neto_intereses`, `conviene_abono_neto`, `excedente_libre_residual`, `deficit_flujo`).
* **Salida esperada:** `{ recomendacion_principal, pasos_accionables, advertencia_liquidez }` (`schemaEstrategaAmortizacion`).
* **Modelo y proveedor:** `openai/gpt-oss-120b` en Groq API.
* **Protección de datos y degradación:** solo recibe métricas numéricas anónimas; si Groq falla, utiliza `construirRespaldoEstratega`.
* **Pantalla:** `/analisis/:id` (`DetalleAnalisisPage.jsx`).

#### Agente 5 — Consejero Normativo Costarricense RAG (`consejeroRagAgent.js`)
* **Objetivo de negocio:** responder preguntas sobre derechos del consumidor financiero citando exclusivamente el corpus propio de Solón Capital (`documentos_rag`).
* **Rol autorizado y endpoint:** `deudor` en `POST /api/rag/consultar`.
* **Entradas:** pregunta del usuario saneada y fichas normativas recuperadas mediante `ragService.js` en PostgreSQL (`search_vector` GIN en español con dos pasos).
* **Salida esperada:** `{ respuesta_markdown, citas: [{ codigo, titulo }] }` verificando que cada cita exista en las fichas recuperadas.
* **Modelo y proveedor:** `openai/gpt-oss-120b` en Groq API.
* **Protección de datos y degradación:** `piiMasker.js` antes de Groq; si la búsqueda SQL retorna 0 fichas responde en modo **fail-closed** (`RESPUESTA_FAIL_CLOSED`) sin llamar a Groq ni inventar artículos; si Groq falla, construye extracto verificado de las fichas recuperadas (`construirRespaldoRag`).
* **Pantalla:** `/consejero` (`ConsejeroRagPage.jsx`).

#### Agente 6 — Educador de Salud Financiera, Asistente Personal y Borrador del Asesor (`saludFinancieraAgent.js` y `asistenteFinancieroAgent.js`)
* **Objetivo de negocio:** explicar en lenguaje natural el diagnóstico determinista de un análisis (`generarResumenSalud`), asistir en conversaciones presupuestarias con simulaciones deterministas en tiempo real (`asistenteFinancieroAgent.js`) y generar borradores orientativos para casos autorizados en la bandeja del asesor (`asesoriaService.generarBorradorIaCaso`).
* **Roles autorizados y endpoints:** `deudor` en `POST /api/analisis/:id/resumen-salud` y `POST /api/asistente/conversar`; `asesor_financiero` en `POST /api/asesoria/casos/:id/borrador-ia` (verificando consentimiento vigente no revocado).
* **Entradas:** métricas numéricas exactas con separación explícita entre `moneda_credito` y `moneda_perfil`, exposición cambiaria y contexto determinista anónimo.
* **Salida esperada:** `schemaResumenSalud` (`resumen_ejecutivo`, `alertas_clave`, `recomendaciones_practicas`) o `schemaAsistenteFinanciero` (`respuesta`, `recomendaciones`, `siguiente_pregunta_sugerida`).
* **Modelo y proveedor:** `openai/gpt-oss-120b` en Groq API.
* **Protección de datos y degradación:** enmascaramiento PII de usuario e historial (`piiMasker.js`), post-procesador monetario y anti-jerga (`sanitizarTextoSaludFinanciera`, `formatearRespuestaAsistente`), y plantillas deterministas de respaldo (`construirPlantillaRespaldo` y `generarRespaldoConversacionalDeterminista`).
* **Pantallas:** `/analisis/:id` (`DetalleAnalisisPage.jsx`), `/asistente` (`AsistenteFinancieroPage.jsx`) y `/asesor` (`AsesorBandejaPage.jsx`).

#### Agente 7 — Analista de Reportes Ejecutivos (`reportesEjecutivosAgent.js`)
* **Objetivo de negocio:** sintetizar tendencias operativas y concentración de sobreendeudamiento sobre estadísticas globales completamente anónimas.
* **Rol autorizado y endpoint:** `administrador` en `POST /api/admin/reporte-ejecutivo`.
* **Entradas:** conteos y promedios SQL agregados (`total_usuarios`, `total_analisis`, `analisis_criticos`, `total_casos_asesoria`, `dti_promedio`).
* **Salida esperada:** `{ resumen_ejecutivo, tendencias, alertas_agregadas }` (`schemaReportesEjecutivos`).
* **Modelo y proveedor:** `openai/gpt-oss-120b` en Groq API.
* **Protección de datos y degradación:** cero datos personales en entrada o salida; fallback en `construirRespaldoEjecutivo`.
* **Pantalla:** `/admin` (`AdminPanelPage.jsx`).

#### Agente 8 — Auditor de Cumplimiento Ley N.º 8968 (`cumplimientoLey8968Agent.js`)
* **Objetivo de negocio:** evaluar agregados anónimos de bitácoras de IA, consentimientos legales y solicitudes de eliminación definitiva en el idioma activo del auditor.
* **Rol autorizado y endpoint:** `auditor_gobernanza` en `POST /api/auditoria/reporte-cumplimiento`.
* **Entradas:** totales agregados anónimos (`total_ejecuciones_ia`, `ejecuciones_error_o_rate_limit`, `consentimientos_anonimizados`, `total_eliminaciones`, `eliminaciones_sin_correo`, `idioma_objetivo`).
* **Salida esperada:** `{ estado_general, hallazgos, recomendaciones_gobernanza }` en el idioma solicitado (`es`, `en`, `ja`, `pt`, `de`).
* **Modelo y proveedor:** `openai/gpt-oss-120b` en Groq API.
* **Protección de datos y degradación:** bloquea recomendaciones que sugieran retener correos tras una baja (`esRecomendacionProhibidaPii`) y usa plantillas multilingües de respaldo (`construirRespaldoCumplimiento`).
* **Pantalla:** `/auditoria` (`AuditorPanelPage.jsx`).

---

## 2. APIs Externas, Correo HTTPS y Orquestación n8n

| Integración | Servicio / Endpoint Real | Propósito Funcional | Timeout y Resiliencia | Privacidad y Evidencia en Sistema |
| :--- | :--- | :--- | :--- | :--- |
| **BCCR SDDE (Indicadores 317/318)** | `https://apim.bccr.fi.cr/SDDE/api/Bccr.GE.SDDE.Publico.Indicadores.API/indicadoresEconomicos` (`bccrService.js`) | Obtener cotización oficial de compra y venta USD en Costa Rica para deudas y análisis multimoneda. | `8000 ms`, cabeceras `User-Agent` y `Accept`, cascada en **4 niveles**: 1) BCCR SDDE (`BCCR_TOKEN`), 2) Hacienda `/indicadores/tc/dolar`, 3) `open.er-api.com`, 4) caché en tabla `tipos_cambio` (marca `[DATO POR VALIDAR]` si `> 72 h`). | No envía datos de usuarios; visible en `AdminPanelPage.jsx` (`/admin`), `DetalleAnalisisPage.jsx` y `AsistenteFinancieroPage.jsx`. |
| **Ministerio de Hacienda — Tipo de Cambio** | `https://api.hacienda.go.cr/indicadores/tc/dolar` (`bccrService.js`) | Respaldo oficial costarricense cuando BCCR SDDE rechaza o excede timeout desde nube. | `8000 ms`, nivel 2 automático dentro de `sincronizarTipoCambioBccr()`. | Cero PII; reflejado en `tipos_cambio.fuente` y `/admin`. |
| **Ministerio de Hacienda — Situación Tributaria** | `https://api.hacienda.go.cr/fe/ae?identificacion=...` (`haciendaService.js`) | Validar condición tributaria del comercio por cédula jurídica (`3-XXX-XXXXXX`). | `4000 ms`, caché local en `comercios_conocidos` por **7 días**, degradación controlada a `dato_por_validar`. | Envía únicamente cédula jurídica del comercio (preservada por `piiMasker.js`); visible con insignia en `DetalleAnalisisPage.jsx`. |
| **Open Exchange Rates (`open.er-api.com`)** | `https://open.er-api.com/v6/latest/USD` (`bccrService.js`) | Nivel 3 referencial cuando BCCR y Hacienda están simultáneamente inalcanzables. | `8000 ms`, estima compra con factor `0.988` y marca fuente referencial. | Cero PII; respaldo transparente en `tipos_cambio`. |
| **Brevo Transactional Email API v3 (Principal)** | `https://api.brevo.com/v3/smtp/email` (`emailService.js`) | Enviar correos reales a cualquier destinatario externo (bienvenida, recuperación de contraseña `/api/auth/olvide-password` con enlace de 30 min, confirmación de baja Ley N.º 8968 y alertas cambiarias BCCR). | `6000 ms` vía `fetch` HTTPS (`api-key`), **sin `nodemailer` ni SMTP**; logging `console.warn` sin PII ni secretos ante fallo HTTP/timeout y activación automática de respaldo Resend. | Ejecución exclusiva desde Express; nunca bloquea registro ni baja definitiva en BD y no expone tokens en respuesta ni logs. |
| **Resend API (Respaldo Opcional)** | `https://api.resend.com/emails` (`emailService.js`) | Respaldo transaccional HTTPS si Brevo falla o no está configurado (`RESEND_API_KEY` / `EMAIL_API_KEY`). | `4000 ms` vía `fetch` HTTPS, logging estructurado sin PII ni credenciales. | Mismo encapsulamiento en servidor Express; cero exposición en frontend o n8n. |
| **n8n `1.80.3` + Cron GitHub Actions** | `https://solon-capital-n8n.onrender.com` (`workflows-n8n/01..03*.json` + `cron-bccr-diario.yml`) | Desacoplar auditoría de alta (`WF1`), disparo diario BCCR a las `14:00 UTC` / `8:00 a. m.` CST (`WF2`) y trazabilidad de baja (`WF3`). | Autenticación fail-closed con validación `notEmpty` + `equals` sobre `$env.N8N_WEBHOOK_SECRET` y cabecera `X-N8N-Secret`; retención `none` en éxito (`1 h` en error); timeouts `4000 ms` / `10000 ms`. | **Cero PII y cero nodos de correo** en los 3 JSON; `WF1` y `WF3` invocados por `n8nClientService.js`; `WF2` dispara `POST /api/webhooks/n8n/sincronizar-bccr`. |

---

## 3. Cobertura Automatizada Verificada de Agentes e Integraciones

Resultados reales verificados con `cd backend && npm test -- --coverage --detectOpenHandles` (`21/21` suites, `125/125` pruebas aprobadas y `0` *open handles*):

| Módulo | Sentencias | Ramas | Funciones | Líneas | Suite Principal Asociada |
| :--- | :---: | :---: | :---: | :---: | :--- |
| `motorFinancieroService.js` | `98.47%` | `89.93%` | `100.00%` | `98.36%` | `motorFinanciero.test.js` |
| `piiMasker.js` | `100.00%` | `96.77%` | `100.00%` | `100.00%` | `piiMasker.test.js` |
| `comparadorComerciosAgent.js` | `98.57%` | `87.61%` | `95.83%` | `99.35%` | `comparadorFilter.test.js` |
| `adminService.js` | `100.00%` | `96.15%` | `100.00%` | `100.00%` | `adminService.test.js` |
| `haciendaService.js` | `98.61%` | `92.00%` | `85.71%` | `100.00%` | `haciendaService.test.js` |
| `extractorEtiquetasAgent.js` (Agente 1) | `100.00%` | `85.71%` | `100.00%` | `100.00%` | `agentesVisionYReportes.test.js` |
| `reportesEjecutivosAgent.js` (Agente 7) | `100.00%` | `100.00%` | `100.00%` | `100.00%` | `agentesVisionYReportes.test.js` |
| `bccrService.js` | `91.45%` | `70.76%` | `63.63%` | `93.85%` | `bccrService.test.js` |
| `emailService.js` | `84.09%` | `54.87%` | `66.66%` | `88.09%` | `emailService.test.js` y `authRecuperacion.test.js` |
