# Cronograma del Proyecto — Solón Capital

**Programa académico:** FWD Costa Rica — Proyecto Final Full Stack  
**Autor:** Eiker Manuel Abarca Murillo (`@EikMan07`)  
**Hitos oficiales:** Hito 1 (`3 de diciembre de 2026`), Hito 2 (`9 de diciembre de 2026`) y Defensa Final (`15 de diciembre de 2026`).

> [!NOTE]
> Este cronograma refleja únicamente el estado real verificado en el repositorio. Únicamente el QA Profundo consolidado, la verificación manual en producción y la Defensa Final permanecen como **Pendiente**.

---

## Hito 1 — Primer Avance (al 3 de diciembre de 2026)

| Fecha | Día | Actividad | RF / HU | Entregable | Estado |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-11-26` | Jueves | Definición de Governance Pack (`AGENTS.md`, `ADRs 0001–0003`, inventario de datos Ley N.º 8968, registro de riesgos OWASP) y especificación arquitectónica maestra | `RNF-03`, `RNF-04`, `RNF-06` | `docs/adr/`, `docs/gobernanza/`, `docs/designs/solon-capital.md`, `.github/governance-pack/` | Completado |
| `2026-11-26` | Jueves | Creación de esquema PostgreSQL en 3FN (`15` tablas de dominio mediante migraciones reversibles, restricciones `CHECK`, índice GIN FTS) y seeders normativos/comerciales | `RF-05`, `RF-12`, `RNF-06` | `backend/src/migrations/`, `backend/src/models/`, `docs/entregables/diagrama-er.md`, `diccionario-de-datos-3fn.md` | Completado |
| `2026-11-26` | Jueves | Desarrollo del núcleo Express: `env.js`, JWT en cookie `__Host-sid`, CSRF HMAC en 3 capas, RBAC 4 roles, motor financiero determinista e integraciones BCCR/Hacienda | `RF-01`, `RF-02`, `RF-07`, `RNF-01`, `RNF-02` | `backend/src/middlewares/`, `motorFinancieroService.js`, `bccrService.js`, `haciendaService.js` | Completado |
| `2026-11-26` | Jueves | Implementación de los 8 agentes IA sobre `groq-sdk`, enmascaramiento PII (`piiMasker.js`), anti-SSRF en Agente 3, RAG fail-closed y baja atómica Ley N.º 8968 | `RF-06`–`RF-16`, `HU-03`–`HU-13` | `backend/src/services/ia/`, `cuentaService.js`, `ragService.js` | Completado |
| `2026-11-26` | Jueves | Desarrollo de workflows n8n sin PII (`WF1`, `WF2`, `WF3`), Docker Compose y cron diario BCCR en GitHub Actions | `RF-14`, `RF-16`, `RNF-04` | `workflows-n8n/*.json`, `docker-compose.yml`, `.github/workflows/cron-bccr-diario.yml` | Completado |
| `2026-11-26` | Jueves | Construcción inicial del frontend React 19 + Vite 6 para los 4 roles, sesión en memoria y diseño Banca Privada Aeroespacial | `RF-01`–`RF-16`, `RNF-07` | `frontend/src/pages/`, `components/`, `routes/` | Completado |
| `2026-12-03` | Jueves | Cierre Hito 1 (Primer Avance): validación de QA local, migraciones de saldo inicial/progreso de deudas, comparador modelo exacto vs. similares y sincronización GitHub | `RF-05`, `RF-09`, `RF-10`, `HU-05`, `HU-07` | Pruebas Jest + Supertest, migraciones `20261202*` y `20261203*` | Completado |

---

## Hito 2 — Entrega Final y Segundo Avance (4 al 9 de diciembre de 2026)

| Fecha | Día | Actividad | RF / HU | Entregable | Estado |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-12-06` | Domingo | Implementación de Asistente Financiero Personal, Centro de Perfil Global con avatar, i18n completo en 5 idiomas (`es`, `en`, `ja`, `pt`, `de`) y 7 filtros SVG de daltonismo | `RF-03`, `RF-11`, `HU-08`, `HU-14` | `asistenteFinancieroService.js`, `PerfilUsuarioPage.jsx`, `frontend/src/i18n/` | Completado |
| `2026-12-06` | Domingo | Incorporación de Consejo Diario contextual (34 consejos), migración `preferencias_consejo_diario`, Bóveda de Solón Canvas v3.0, 22 mockups oficiales y suite Vitest + RTL | `RF-04`, `RNF-07`, `RNF-08`, `RNF-09` | `ModalConsejoDiario.jsx`, `BovedaSolonCanvas.jsx`, `docs/entregables/mockups.md`, `frontend/src/tests/` | Completado |
| `2026-12-06` | Domingo | Endurecimiento pre-producción para Supabase Session Pooler IPv4 `:5432`, Render (`TRUST_PROXY_HOPS=2`, `PORT`) y Vercel (`/api/:path*`) | `RNF-05`, `RNF-06` | `docs/entregables/guia-despliegue-produccion.md`, `frontend/vercel.json`, `config.js` | Completado |
| `2026-12-07` | Lunes | Despliegue en vivo (`v1.0.0`): Vercel, Render API, Render n8n `docker.io/n8nio/n8n:1.80.3` sobre esquema `n8n` en Supabase, Cron diario BCCR y cascada de 4 niveles en `bccrService.js` | `RF-14`, `RNF-05`, `RNF-09` | Servicios productivos HTTPS verificados `HTTP 200`, tag `v1.0.0`, `bccrService.test.js` | Completado |
| `2026-12-07` | Lunes | Mejoras UX post-despliegue: primer ingreso unisex con 12 máximas de Solón, Bóveda v3.0 reactiva solo en círculo orbital y script CLI `crear-cuentas-defensa.js` sin secretos en repositorio | `RF-04`, `RNF-04`, `RNF-08` | `backend/scripts/crear-cuentas-defensa.js`, `preferenciasService.js`, `consejosDiarios.js` | Completado |
| `2026-12-07` | Lunes | **Bloque 1 Pre-Defensa:** integración principal Brevo Transactional Email API v3 por HTTPS (respaldo Resend y logging sin PII), blindaje `notEmpty` + `and` en 3 workflows n8n, seeder 004 vía `DEMO_USERS_PASSWORD`, `emailService.test.js` y documentación completa en `docs/entregables/` | `RF-16`, `RNF-04`, `RNF-05`, `RNF-09`, `HU-13` | `emailService.js`, `emailService.test.js`, `workflows-n8n/*.json`, `anteproyecto-solon-capital.md/.pdf`, `libro-de-marca-v3.md`, `cronograma-proyecto.md`, `documentacion-agentes-y-apis.md` | Completado |
| `2026-12-07` | Lunes | **Bloque 2 Pre-Defensa:** migración #10 `tokens_recuperacion_password` (3FN), endpoints `/api/auth/olvide-password` y `/restablecer-password` con envío real Brevo API v3, vistas `/recuperar-password` y `/restablecer-password`, baja definitiva en `/perfil` para los 4 roles, `LegalPage.jsx` ampliada bajo Ley N.º 8968 y 5 idiomas (`es`, `en`, `ja`, `pt`, `de`) | `RF-17`, `RF-18`, `RNF-10`, `HU-13` | Migración #10, `authRecuperacion.test.js`, páginas React, pruebas Vitest y docs 3FN | Completado |
| `2026-12-07` | Lunes | **Bloque 3 Pre-Defensa:** pruebas unitarias aisladas (`adminService.test.js`, `haciendaService.test.js`, `agentesVisionYReportes.test.js`), cierre raíz de *open handles* en Jest (`21/21` suites, `125/125` pruebas) y sincronización documental integral | `RNF-09` | Nuevas suites unitarias (`100%` `adminService`, `98.61%` `haciendaService`, `100%` Agentes 1 y 7), `README.md`, `CHANGELOG.md`, `cronograma-proyecto.md` y `documentacion-agentes-y-apis.md` | Completado |
| `2026-12-09` | Miércoles | **Cierre Hito 2 (QA Profundo Consolidado y QA Manual en Producción):** validación integral pre-defensa en vivo (Vercel, Render API/n8n, Brevo y Supabase) | `RNF-09` | Evidencia de QA Profundo y verificación en producción | Pendiente |

---

## Hito 3 — Defensa Final (15 de diciembre de 2026)

| Fecha | Día | Actividad | RF / HU | Entregable | Estado |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-12-15` | Martes | Verificación previa en vivo de servicios HTTPS (`solon-capital.vercel.app`, `solon-capital-api.onrender.com`, `solon-capital-n8n.onrender.com`) considerando arranque en frío (`30–50 s` en Render) y demostración de los 4 roles con cuentas limpias de defensa | `RF-01`–`RF-18`, `HU-01`–`HU-14` | Demostración en vivo ante evaluación FWD Costa Rica | Pendiente |
