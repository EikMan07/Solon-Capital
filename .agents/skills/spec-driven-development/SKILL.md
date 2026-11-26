---
name: spec-driven-development
description: >-
  Metodología completa para implementar Desarrollo Basado en Especificaciones
  (Spec-Driven Development / SDD) con agentes de IA, integrando los fundamentos
  de GitHub Spec Kit, el artículo de Kevin Welter y el paper "Design Docs Are
  All You Need" (SMART). Úsala siempre que el usuario quiera desarrollar una
  funcionalidad, módulo o sistema usando SDD o especificaciones previas, crear
  o estructurar artefactos `spec.md`, `design.md`/`DESIGN.md`, `tasks.md` y
  `evidence.md`, evitar el "vibe coding", pasar de un enfoque centrado en código
  a uno centrado en intención, diseñar worked examples verificables, elegir
  entre spec-first, spec-anchored o spec-as-source, o actualizar código tras
  un cambio de requisitos mediante regeneración y verificación controlada.
---

# Spec-Driven Development (SDD) con Agentes de IA

Esta skill establece un flujo disciplinado para construir y evolucionar software poniendo **la especificación y la intención en el centro del proceso**, antes de escribir código. Evita la deriva del *Vibe Coding* (prompts aislados, parches sucesivos y pérdida de contexto) conservando las decisiones en artefactos persistentes, versionados en Git y verificables.

## Cuándo aplicar SDD (y cuándo NO)

Antes de arrancar la cadena completa, evalúa el tamaño y riesgo del cambio (enfoque pragmático de Kevin Welter):

- **Aplica SDD completo (`spec` → `design` → `tasks` → `implement` → `evidence`):** Features multipaso, reglas de negocio críticas, nuevos módulos o APIs, cambios de arquitectura o datos, y cualquier cambio donde la seguridad o la consistencia a largo plazo importen.
- **Aplica SDD ligero (`spec-first` breve):** Cambios medianos acotados donde basta una especificación corta con criterios de aceptación y 2–3 *worked examples* antes de editar código.
- **No fuerces SDD pesado:** Correcciones triviales (un typo, un ajuste visual puntual o un bug evidente de una línea) donde generar cuatro archivos Markdown produce más burocracia que valor.

### Elegir el nivel de rigor (Birgitta Böckeler / Kevin Welter)

| Nivel | Cómo se gestiona la especificación | Cuándo conviene |
| :--- | :--- | :--- |
| **Spec-first** | Se redacta antes de implementar la tarea para alinear humano y agente. | Features puntuales o equipos que inician con SDD. |
| **Spec-anchored** | La especificación se mantiene viva en el repo tras finalizar y se actualiza ante cada cambio. | **Opción recomendada por defecto** para productos en evolución. |
| **Spec-as-source** | La especificación y el design doc (con *worked examples* e IR clara) son la fuente primaria; el código se regenera desde ellos (enfoque del paper *SMART*). | Dominios que cambian rápido con pruebas automatizadas sólidas que permiten regenerar módulos con fiabilidad. |

## Arquitectura de contexto (cada archivo responde una pregunta)

No mezcles reglas, requisitos, diseño técnico y evidencia en un mismo bloque. Cada artefacto cumple un rol distinto:

| Artefacto | Pregunta principal | Función |
| :--- | :--- | :--- |
| `AGENTS.md` | ¿Qué reglas debe respetar el agente? | Restricciones globales, seguridad y convenciones del repo (leer siempre primero junto con `docs/adr/` si existen). |
| `SKILL.md` | ¿Cómo ejecutar un procedimiento especializado? | Capacidades reutilizables (como esta skill). |
| `spec.md` | ¿Qué debe hacer el sistema y por qué? | Requisitos desde el punto de vista del usuario/negocio, alcance, no-alcance, **worked examples** y criterios de aceptación (sin imponer arquitectura prematura). |
| `design.md` / `DESIGN.md` | ¿Cómo se plantea la solución técnica? | Arquitectura, modelos/IR, contratos de API, decisiones técnicas, archivos afectados y riesgos. |
| `tasks.md` | ¿Qué trabajo concreto hay que ejecutar? | Descomposición en tareas atómicas, ordenadas y verificables. |
| `evidence.md` | ¿Cómo sabemos que funciona? | Trazabilidad requisito → prueba/salida real, resumen de `git diff` y confirmación humana. |

Para profundizar en cada plano consulta:
- [references/fundamentos-y-paradigma.md](references/fundamentos-y-paradigma.md) — Vibe Coding vs SDD, niveles de madurez y el paper *Design Docs Are All You Need*.
- [references/arquitectura-de-contexto.md](references/arquitectura-de-contexto.md) — Separación de fuentes de verdad, relación con ADRs y protocolo cuando cambia la intención.
- [references/guia-worked-examples.md](references/guia-worked-examples.md) — Cómo redactar requisitos verificables (EARS / Given-When-Then) y *worked examples* sin ambigüedad.

## Flujo operativo en 5 fases (con compuertas humanas)

No saltes directamente al código. Avanza fase por fase respetando las compuertas de validación:

### Fase 0: Inicializar el paquete SDD
Si la feature aún no tiene carpeta de especificación (por ejemplo `specs/<nombre-feature>/`), inicialízala usando el script incluido:

```bash
node .agents/Skills/spec-driven-development/scripts/sdd-cli.mjs init specs/<nombre-feature> "<Título de la feature>"
```

Esto crea `spec.md`, `design.md`, `tasks.md` y `evidence.md` a partir de las plantillas de `assets/templates/`. Antes de redactar, revisa `AGENTS.md` y `docs/adr/` del repositorio para respetar restricciones vigentes.

### Fase 1: Especificar (`spec.md`) — *Qué y Por qué*
Redacta `spec.md` enfocado en comportamiento observable y valor de usuario, evitando decisiones de implementación prematuras:
1. Problema, objetivo y **por qué** se construye.
2. **Alcance** y **Fuera de alcance** (límites explícitos para impedir que el agente invente extras).
3. Requisitos funcionales y restricciones no funcionales con redacción comprobable (consulta [references/guia-worked-examples.md](references/guia-worked-examples.md)).
4. **Worked Examples (obligatorios en lógica de negocio):** al menos 2–3 ejemplos concretos entrada → transformación paso a paso → salida esperada (incluyendo casos borde).
5. **Criterios de aceptación (Definition of Done)** medibles y binarios.

> **Compuerta 1:** Presenta `spec.md` (o sus puntos críticos y preguntas abiertas) al usuario y confirma alineación antes de diseñar o codificar.

### Fase 2: Planificar y Diseñar (`design.md`) — *Cómo técnico*
Deriva `design.md` directamente desde `spec.md`:
1. Arquitectura, componentes y flujo de datos.
2. Modelo de datos / Representación Intermedia (IR) mínima y clara.
3. Contratos (endpoints, tipos, firmas de funciones, estados de error).
4. Mapa exacto de archivos a crear o modificar y dependencias.
5. Riesgos técnicos, impactos en seguridad/ADRs y estrategia de pruebas.

> **Compuerta 2:** Verifica que el diseño no contradiga `spec.md`, `AGENTS.md` ni ningún ADR aceptado.

### Fase 3: Descomponer en Tareas (`tasks.md`)
Convierte `design.md` en una secuencia de tareas atómicas y ordenadas:
- Cada tarea debe referenciar los requisitos (`REQ-XX`) que satisface, los archivos que toca y cómo se verifica de forma aislada.
- Evita tareas vagas como *"implementar backend"*; usa incrementos pequeños y comprobables.

### Fase 4: Implementar (o Regenerar) desde los artefactos
Ejecuta `tasks.md` en orden, marcando cada ítem a medida que se completa:
- Trata el código como un **resultado derivado** de `spec.md` y `design.md`.
- Si durante la implementación descubres una ambigüedad o cambio necesario de regla, **detente y actualiza primero `spec.md` o `design.md`** en lugar de aplicar un parche silencioso en el código.

### Fase 5: Converger y Verificar (`evidence.md`)
Comprueba el resultado estrictamente contra `spec.md` (no contra "sensaciones"):
1. Ejecuta pruebas automatizadas (unitarias, integración, validadores) cubriendo todos los *worked examples* y casos borde.
2. Documenta en `evidence.md` la matriz de trazabilidad (`REQ-XX` → prueba/evidencia real), comandos ejecutados, resultados y resumen del `git diff`.
3. Ejecuta el verificador determinístico del paquete SDD:

```bash
node .agents/Skills/spec-driven-development/scripts/sdd-cli.mjs verify specs/<nombre-feature>
```

## Protocolo cuando cambia la intención (evolución sin parches)

Cuando cambie una regla de negocio o requisito en un proyecto `spec-anchored` o `spec-as-source`:
1. **Edita primero `spec.md`** (regla, criterios de aceptación y *worked examples*).
2. **Actualiza `design.md`** si cambian contratos, modelos o decisiones técnicas.
3. **Registra las tareas afectadas en `tasks.md`**.
4. **Actualiza o regenera el código y sus pruebas** a partir de la nueva especificación.
5. **Verifica con pruebas y `git diff`** y actualiza `evidence.md`.

> **Principio rector:** SDD no elimina la revisión humana, las pruebas, Git ni el criterio de ingeniería; los hace más efectivos al anclar cada cambio a una intención explícita y evitar muros de Markdown innecesarios.
