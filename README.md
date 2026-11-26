# Solón Capital

Plataforma web responsiva (PC y móvil) de análisis determinista de endeudamiento y defensa financiera del consumidor en Costa Rica.

* **Autor:** Eiker Manuel Abarca Murillo (`@EikMan07`)
* **Programa académico:** FWD Costa Rica
* **Fuente de verdad técnica (`spec-anchored`):** [docs/designs/solon-capital.md](docs/designs/solon-capital.md)

## Arquitectura y Stack

* **Frontend:** React + Vite desplegado en **Vercel** (rewrite mismo origen `/api/:path*` hacia Render y `server.proxy` local en `vite.config.js`).
* **Backend:** Node.js 20 LTS (CommonJS) + Express + Sequelize v6 en **Render** (`TRUST_PROXY_HOPS=2`, cookie `__Host-sid` `HttpOnly` + `SameSite=Lax`, CSRF en `src/middlewares/csrf.js`, `bcryptjs` 12 rondas, `token_version` + tope absoluto de 8 h).
* **Base de Datos:** PostgreSQL en **Neon** (14 tablas en 3FN en 4 migraciones por dominio en esquema `public` + esquema `n8n` para persistencia de n8n).
* **Inteligencia Artificial:** Groq API (`groq-sdk`) con 8 agentes auditados en `bitacora_agentes_ia` (`meta-llama/llama-4-scout-17b-16e-instruct`, `llama-3.3-70b-versatile`, `compound-beta`). Toda matemática financiera corre en código determinista (`motorFinancieroService.js`).
* **Automatización y Correo:** 3 workflows en **n8n** Docker (**Railway**) con cero PII (`EXECUTIONS_DATA_SAVE_ON_SUCCESS=none`, retención máxima `1 h`), correo transaccional enviado desde Express vía **Resend API HTTPS** (puerto 443) y cron diario BCCR en **GitHub Actions** (`14:00 UTC` / `8:00 a. m. CST`).
* **Identidad Visual (Libro de Marca v3.0):** Paleta Mar Egeo, Mármol Pentélico y Oro Ático (`#070B14`, `#0F2942`, `#1B5E8A`, `#38BDF8`, `#C99A3B`, `#E0B44E`, `#F4F6F9`) con tipografías Sora, Inter, JetBrains Mono y Newsreader.

## Estructura de Gobernanza y Repositorio

* [AGENTS.md](AGENTS.md): reglas del repositorio, excepciones documentadas y skills activas en `.agents/skills/`.
* [docs/designs/solon-capital.md](docs/designs/solon-capital.md): especificación arquitectónica y plan de implementación por fases (Hito 1: 3 de diciembre de 2026; Hito 2: 9 de diciembre de 2026).
* [docs/adr/](docs/adr/README.md): Registros de Decisión Arquitectónica (`0001`–`0003` en estado `Aceptado`).
* [docs/gobernanza/inventario-de-datos.md](docs/gobernanza/inventario-de-datos.md) y [docs/gobernanza/registro-de-riesgos.md](docs/gobernanza/registro-de-riesgos.md): inventario bajo Ley N.º 8968 y matriz de riesgos OWASP LLM / Web.
* `backend/` y `frontend/`: se crearán a partir de la Fase 1 conforme al plan aprobado.

## Verificación de Gobernanza (Gate 0)

```bash
node .github/governance-pack/verificar-pack.mjs
```
