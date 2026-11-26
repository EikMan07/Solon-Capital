# ADR-0002: La IA extrae, explica y compara; toda matemática financiera y decisión vinculante corre en código determinista con confirmación humana

- Estado: Aceptado
- Fecha: 2026-11-26
- Decide: Eiker Manuel Abarca Murillo (@EikMan07), Arquitecto y Desarrollador Full-Stack

## Contexto

Solón Capital aconseja a consumidores en Costa Rica sobre el costo real de créditos comerciales, tasas escalonadas, abonos extra a capital y capacidad de pago frente a su salario neto. Si un modelo de lenguaje calcula intereses o anualidades, inventa tasas o precios sin fuente o emite dictámenes crediticios automáticos, el usuario puede tomar decisiones financieras perjudiciales basadas en errores aritméticos o alucinaciones.

## Decisión

Se establece una frontera estricta entre código determinista, intervención humana e IA:

- Toda la aritmética financiera se ejecuta exclusivamente en `backend/src/services/motorFinancieroService.js`: conteo real de cuotas (`numero_cuotas`), normalización de periodicidad, `costo_total_real`, `intereses_totales`, despeje numérico de la Tasa Interna de Retorno (TIR) implícita por bisección (reportando Tasa Nominal Anual [TNA] y Tasa Efectiva Anual [TEA]), proyección de tasas escalonadas, simulación mes a mes de abonos extra a capital, conversión cambiaria CRC/USD (`venta_usd` para USD a CRC y `compra_usd` para CRC a USD), clasificación continua en los 4 tramos fijos de DTI (`<= 25.00%` Saludable, `25.01%–35.00%` Precaución, `35.01%–50.00%` Riesgo Alto, `> 50.00%` Sobreendeudamiento Crítico) y Excedente Libre Residual con bandera `deficit_flujo`.
- Los 8 agentes de IA nunca puntúan, ordenan perfiles, aprueban/rechazan créditos ni modifican cifras calculadas. Sus funciones se limitan a: extraer JSON de etiquetas (Agente 1), señalar alertas textuales en cláusulas (Agente 2), listar precios locales con URL `https://` verificada literalmente en `executed_tools` (Agente 3), redactar recomendaciones sobre simulaciones ya calculadas (Agente 4), responder dudas citando fichas recuperadas de `documentos_rag` o responder *fail-closed* si hay 0 fichas (Agente 5), explicar métricas anónimas (Agente 6) y resumir agregados ejecutivos o de auditoría (Agentes 7 y 8).
- **Confirmación humana obligatoria**: el usuario debe confirmar o completar en pantalla los cuatro campos esenciales no despejables (`precio_contado`, `cuota`, `periodicidad`, `plazo_meses`; `prima` toma `0.00` por defecto) y revisar cualquier campo extraído con confianza `baja` antes de invocar `POST /api/analisis/calcular`.
- **Alcance estricto de `[DATO POR VALIDAR]`**: se muestra únicamente en (1) consultas externas degradadas (Hacienda sin respuesta o sin cédula jurídica, o tipo de cambio BCCR con antigüedad mayor a 72 horas calendario), (2) campos extraídos con confianza `baja` por el Agente 1 antes del cálculo, y (3) precios de `catalogo_precios_referenciales` con más de 30 días desde `verificado_en`. Cualquier precio web sin URL `https://` en `executed_tools` se descarta por completo.

## Alternativas descartadas

- **Delegar el cálculo de amortización, TIR o DTI al LLM**: descartada por errores aritméticos no deterministas e imposibilidad de auditar resultados reproducibles frente a fórmulas financieras exactas.
- **Mostrar precios de búsqueda web sin URL etiquetados como `[DATO POR VALIDAR]`**: descartada porque expondría al consumidor a precios inventados por el modelo aunque llevaran una advertencia visual.
- **Parametrizar los tramos de DTI como reglas dinámicas editables en base de datos**: descartada por riesgo de inconsistencia en fronteras numéricas y carga innecesaria; los 4 tramos permanecen constantes en código.

## Consecuencias

Garantiza exactitud matemática verificable, trazabilidad de fuentes comerciales y ausencia de decisiones automatizadas opacas sobre personas (alineado con NIST AI RMF y OWASP LLM09). Requiere un paso breve de revisión manual cuando una etiqueta física está incompleta o borrosa, lo cual reduce el riesgo de calcular sobre datos erróneos.

## Cómo se verifica

- Pruebas unitarias deterministas (`WE-01` a `WE-04`) en `backend/tests/unit/motorFinanciero.test.js` comprobando `TNA = 35.70%` / `TEA = 42.16%` en `WE-01`, `meses_reducidos = 17` / `intereses_ahorrados = 329296.60` en `WE-02` y fronteras continuas DTI en `WE-03`.
- Filtro estricto de URLs en `backend/tests/unit/comparadorFilter.test.js` y `CHECK (url_fuente ~ '^https://')` en migración `002_creditos_y_comercios.js`.
- Flujo separado en UI (`FormularioConfirmacionEscaneo.jsx` en `EscanerCreditoPage.jsx`) entre `POST /api/analisis/escanear` y `POST /api/analisis/calcular`.
