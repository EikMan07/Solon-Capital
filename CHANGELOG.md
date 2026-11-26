# Changelog

Todos los cambios notables de este proyecto se documentarán en este archivo siguiendo [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Especificación técnica y plan de implementación aprobados tras revisión EGM/Goldfish en `docs/designs/solon-capital.md` (11 blockers resueltos, 14 tablas en 3FN, 4 migraciones por dominio, 8 agentes sobre Groq API y 3 workflows n8n sin PII).
- Governance Pack completado en rama `docs/governance-pack` (`AGENTS.md`, `docs/adr/0001`–`0003`, `docs/gobernanza/inventario-de-datos.md`, `docs/gobernanza/registro-de-riesgos.md` y `.github/pull_request_template.md`).
- Archivos base de higiene y documentación operativa: `.gitignore`, `README.md`, `CHANGELOG.md`, `SECURITY.md` y `bitacora_agente.md`.

### Changed
- Corregida la skill `.agents/skills/bitacora-agente/` (`SKILL.md` y `scripts/append-bitacora.js`) para resolver dinámicamente hacia `./bitacora_agente.md` en la raíz de `Solon-Capital`.
