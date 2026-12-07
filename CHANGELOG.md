# Changelog

Todos los cambios notables de este proyecto se documentarán en este archivo siguiendo [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Especificación arquitectónica maestra en `docs/designs/solon-capital.md` y Governance Pack completo (`AGENTS.md`, ADRs `0001`–`0003`, `docs/gobernanza/inventario-de-datos.md`, `docs/gobernanza/registro-de-riesgos.md`, `.github/workflows/governance-pack.yml` y `verificar-pack.mjs`).
- Esquema PostgreSQL 3FN completo con 15 tablas de dominio a través de 9 migraciones reversibles (`20261126000001`–`20261204000001`) sin tipos `ENUM`, añadiendo `preferencias_usuario` (con campos de Consejo Diario `mostrar_consejo_diario`, `ultimo_consejo_fecha`, `ultimo_consejo_indice`), ciclo de vida de `deudas_actuales` (`saldo_inicial`, `saldo_pendiente`, `plazo_total_meses`, `meses_restantes`, `pagos_registrados`, `archivada`, `archivada_en`), clasificación en `comparaciones_precio` y penalización anticipada en `simulaciones_amortizacion`.
- Seeder `20261126000002-comercios-y-catalogo-cr.js` actualizado con 12 fichas individuales de producto (PDP) activas en Costa Rica verificadas HTTP `200` (Unimart, Walmart Costa Rica, Samsung Costa Rica e Intelec Costa Rica), más scripts `db:migrate:prod` y `db:seed:prod` en `backend/package.json` excluyendo datos demo.
- Backend Node.js 20 LTS + Express 4.21: motor financiero determinista (`motorFinancieroService.js`), 8 agentes IA sobre Groq (`groq-sdk`) con delimitadores anti-prompt-injection y `piiMasker.js`, seguimiento de Consejo Diario en `preferenciasService.js` y `usuarioController.js`, Asistente Financiero Personal (`asistenteFinancieroService.js`), Consejero RAG de 2 pasos fail-closed (`ragService.js`), BCCR SDDE + Hacienda + Resend HTTPS, gestión de deudas, edición `PATCH` y eliminación `DELETE /api/analisis/:id`, baja atómica Ley N.º 8968 (`DELETE /api/cuenta`) y suite Jest + Supertest (`15/15` suites, `93/93` pruebas).
- Orquestación asíncrona `workflows-n8n/` con Docker Compose (`n8nio/n8n:1.80.3`, esquema `n8n` en Supabase PostgreSQL), WF1 Onboarding, WF2 Cron BCCR y WF3 Baja Ley N.º 8968 con cero PII y retención máxima de 1 hora, junto a `.github/workflows/cron-bccr-diario.yml`.
- Frontend React 19 + Vite 6 bajo Libro de Marca v3.0 (Mar Egeo, Mármol Pentélico y Oro Ático) y arquitectura `frontend-react-structure`: 18 páginas para los 4 roles (`deudor`, `asesor_financiero`, `administrador`, `auditor_gobernanza`), sesión estrictamente en memoria, Centro de Perfil Global con avatar, 5 idiomas (`es`, `en`, `ja`, `pt`, `de` con `1,167` llaves), 7 filtros SVG de daltonismo, 3 tamaños de fuente, pantallas HTTP `401`/`403`/`404`/`429`, ciclo de vida orbital de deudas, panel inteligente por moneda, modales de edición/eliminación de análisis, Bóveda de Solón Canvas v3.0 interactiva con calibración de luminancia y suite unitaria/componente en Vitest + React Testing Library.
- Documentación de mockups oficiales (`docs/entregables/mockups.md`, 22 capturas PNG desktop/móvil y `galeria-mockups.html`) y guía paso a paso de despliegue pre-producción (`docs/entregables/guia-despliegue-produccion.md`).

### Changed
- Endurecida la configuración pre-despliegue para **Supabase PostgreSQL (Session Pooler IPv4 `:5432`) + Render + Vercel**: SSL automático para hosts `supabase.co`/`pooler.supabase.com` y `pool` acotado en `backend/src/config/config.js`, respaldo `PUERTO ?? PORT` y validación multi-origen `CORS_ORIGIN` (`obtenerOrigenesPermitidos`) en `env.js`, `app.js` y `csrf.js`, y rewrites sin URLs hardcodeadas en `frontend/vercel.json`.
- Actualizados ADRs, `inventario-de-datos.md`, `AGENTS.md`, `README.md`, `.env.example` y `workflows-n8n/README.md` reflejando la topología Supabase + Render + Vercel + Railway.
- Reforzado `comparadorComerciosAgent.js` con bloqueo de URLs de listado genérico o buscadores (`esUrlListadoGenerico`, `detectarHtmlListadoGenerico`), taxonomía ampliada de Costa Rica (`detectarCategoriaProducto`, `esAccesorioORepuesto`), validación fail-closed en `evaluarCoincidenciaProducto` y pre-filtrado estricto en respaldo SQL previo a la deduplicación por dominio.
- Corregida la skill `.agents/skills/bitacora-agente/` (`SKILL.md` y `scripts/append-bitacora.js`) e incorporada `.agents/skills/frontend-react-structure/`.

### Fixed
- Corregida la preservación de tasa implícita al editar cuotas temporalmente incoherentes en `FormularioConfirmacionEscaneo.jsx` y desacoplado el reinicio completo entre escaneos/ediciones.
- Corregidos ciclos de bloqueo de scroll, pérdida de signo negativo en déficit dentro de `CountUpNumero`, truncado responsivo en `.kpi-grid` e idempotencia de cierre en modales orbitales.
- Eliminadas filas históricas de listados genéricos y categorías cruzadas en `catalogo_precios_referenciales` y `comparaciones_precio` locales.

### Security
- Endurecida la defensa anti-SSRF por DNS en cada salto de redirección HTTP dentro de `verificarUrlEnVivo`, lectura acotada `<= 24576` bytes, detección soft-404 y exclusión de categorías cruzadas/accesorios por marca compartida.
- Validados `0` secretos reales en el índice e historial de Git y `0` alertas en `audit-web-security.mjs` tanto en `backend/` como en `frontend/`.
