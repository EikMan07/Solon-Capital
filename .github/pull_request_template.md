## Governance Pack

Proyecto: Solón Capital — Plataforma web responsiva de análisis determinista de endeudamiento y defensa financiera del consumidor en Costa Rica.

### Checklist de cumplimiento mínimo

- [ ] El inventario (`docs/gobernanza/inventario-de-datos.md`) tiene **todos** los datos personales que el sistema guarda o envía, con su categoría de la Ley N.º 8968.
- [ ] El inventario incluye la sección «Lo que NO recolectamos».
- [ ] Hay tres ADRs (`0001`, `0002`, `0003`) con estado, fecha y una persona que decide.
- [ ] El ADR 0002 dice en frases verificables qué nunca decide la IA y qué calcula `motorFinancieroService.js`.
- [ ] Cada ADR tiene al menos una alternativa descartada y una sección «Cómo se verifica».
- [ ] El registro (`docs/gobernanza/registro-de-riesgos.md`) tiene al menos tres riesgos, cada uno con quién sale afectado y una mitigación verificable.
- [ ] `AGENTS.md` tiene al menos cinco reglas propias del proyecto, sus excepciones documentadas y sus skills declaradas.
- [ ] Nada de lo escrito contradice lo que el código hace hoy. Lo que es intención y no hecho está marcado como **Pendiente**.
- [ ] Las verificaciones ejecutadas (`node .github/governance-pack/verificar-pack.mjs` y, cuando aplique código, `lint-backend.js` y `audit-web-security.mjs`) aprobaron sin errores.

### Cambios o reemplazos de ADR en este PR

Ningún ADR obligatorio fue reemplazado; los ADRs `0001`, `0002` y `0003` se mantienen vigentes y documentan las decisiones de Solón Capital. Si un cambio futuro requiere modificar un ADR aceptado, se agregará un nuevo ADR en `docs/adr/` explicando el reemplazo.
