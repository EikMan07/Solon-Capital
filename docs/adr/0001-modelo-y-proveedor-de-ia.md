# ADR-0001: Usar Groq API (`groq-sdk`) con tres modelos especializados desde el servidor para los 8 agentes de IA

- Estado: Aceptado
- Fecha: 2026-11-26
- Decide: Eiker Manuel Abarca Murillo (@EikMan07), Arquitecto y Desarrollador Full-Stack

## Contexto

Solón Capital requiere ejecutar 8 agentes de IA especializados en `backend/src/services/ia/`: extracción multimodal de fotografías de etiquetas y cotizaciones, auditoría textual de cláusulas contractuales, búsqueda web de precios de contado con enlaces reales, traducción de simulaciones de amortización, consejería conversacional sobre corpus RAG en PostgreSQL, explicación de salud financiera, reportes ejecutivos agregados y auditoría de cumplimiento de la Ley N.º 8968. El proyecto es desarrollado por 1 persona para FWD Costa Rica en 14 días, opera en español para Costa Rica, debe mantener latencias bajas en web móvil/PC y no puede exponer llaves de API en el navegador ni tolerar costos elevados.

## Decisión

Todos los agentes de IA consumen exclusivamente **Groq API** mediante el SDK oficial `groq-sdk` desde `backend/src/services/ia/groqClient.js`, leyendo `GROQ_API_KEY` únicamente desde variables de entorno del servidor en Render. Los identificadores de modelo se externalizan en variables de entorno y se asignan por tipo de carga:

- `GROQ_MODEL_VISION` (`meta-llama/llama-4-scout-17b-16e-instruct`): Agente 1 (`extractorEtiquetasAgent.js`), recibiendo imágenes comprimidas en cliente (`<= 1024px`, `< 1 MB` JPEG) únicamente en memoria RAM.
- `GROQ_MODEL_TEXT` (`llama-3.3-70b-versatile`): Agentes 2, 4, 5, 6, 7 y 8 ejecutados mediante configuración declarativa en `agentesConfig.js` y un corredor compartido en `groqClient.js` con temperatura baja y validación estricta de salida JSON mediante Zod.
- `GROQ_MODEL_SEARCH` (`compound-beta`): Agente 3 (`comparadorComerciosAgent.js`), con filtro obligatorio que conserva únicamente URLs `https://` presentes literalmente en los metadatos `executed_tools` devueltos por Groq, respaldado por `catalogo_precios_referenciales` en PostgreSQL.

Toda invocación pasa primero por `piiMasker.js` (para cargas textuales), envuelve datos externos en delimitadores `` `<UNTRUSTED_DATA>` `` (escapando cierres previos) y registra latencia, modelo, tokens y estado en `bitacora_agentes_ia`.

## Alternativas descartadas

- **Google Gemini 2.5 Flash como modelo único**: descartada para estandarizar toda la capa de IA en `groq-sdk` con una sola llave (`GROQ_API_KEY`), parámetros independientes por clase de carga (`max_tokens` y temperatura) y separación explícita entre visión (`llama-4-scout`), texto estructurado (`llama-3.3-70b-versatile`) y búsqueda con herramientas (`compound-beta`).
- **Web scraping en tiempo real con Puppeteer o Playwright**: descartada por alto consumo de RAM/CPU incompatible con contenedores gratuitos de Render, bloqueos frecuentes por WAF/Cloudflare y timeouts durante demostraciones en vivo.
- **Prescindir de IA en extracción y comparación**: descartada porque obligaría al consumidor a transcribir manualmente etiquetas completas en tienda y eliminaría el comparador asistido y los 8 agentes requeridos por la rúbrica académica.

## Consecuencias

Se centraliza el control de acceso, auditoría y validación Zod en `groqClient.js`, con costo mensual nulo dentro del nivel gratuito de Groq durante desarrollo y evaluación académica. Como riesgo operativo, 6 agentes comparten el presupuesto de tokens de `llama-3.3-70b-versatile` (riesgo de respuestas HTTP `429`); por ello se imponen `max_tokens` acotados, `rateLimit` por `req.usuario.id` en todos los endpoints de IA, reutilización de resultados ya persistidos (`resumen_salud_ia`), máximo 1 reintento acotado (`<= 2 s`) y degradación inmediata hacia ingreso manual (Agente 1), catálogo SQL (Agente 3) o plantilla determinista (Agente 6).

## Cómo se verifica

- Configuración de modelos y variables en `backend/src/config/env.js` y `backend/src/services/ia/groqClient.js`.
- Tabla de agentes en `backend/src/services/ia/agentesConfig.js` y escritura verificada en `bitacora_agentes_ia`.
- Pruebas unitarias e integración con mocks HTTP `429` y filtros `executed_tools` en `backend/tests/unit/comparadorFilter.test.js` y `backend/tests/integration/analisisDegradacion.test.js`.
