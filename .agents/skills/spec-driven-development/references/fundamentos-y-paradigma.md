# Fundamentos Teóricos y Paradigma de Spec-Driven Development (SDD)

Síntesis técnica basada en *Investigación — Spec-Driven Development*, el artículo *Spec-Driven Development mit KI-Agenten* de Kevin Welter (`kevinwelter.com/blog/spec-driven-development`), *GitHub Spec Kit* y el paper *Design Docs Are All You Need* (Kushnir et al., 2026).

---

## 1. El problema del Vibe Coding

El **Vibe Coding** consiste en describir un deseo en lenguaje natural en el chat y dejar que un agente de IA genere o parchee código mensaje tras mensaje, a menudo aceptando el resultado sin una especificación previa ni verificación sistemática.

Sirve para prototipos rápidos o experimentos desechables, pero falla en software real por una razón estructural: **una petición aislada solo contiene una fracción del contexto del proyecto**. Cuando reglas, restricciones y decisiones no se persisten en artefactos accesibles al agente:
- Cada nueva interacción puede reinterpretar el problema.
- Aparecen implementaciones inconsistentes y decisiones contradictorias.
- Los parches locales rompen otras partes del sistema y degradan la seguridad o privacidad.
- Se pierde la trazabilidad de *por qué* se tomó cada decisión.

---

## 2. Vibe Coding vs. Spec-Driven Development

| Aspecto | Vibe Coding | Spec-Driven Development (SDD) |
| :--- | :--- | :--- |
| **Punto de partida** | Prompt o petición inmediata en chat | Especificación e intención escrita del sistema |
| **Contexto** | Efímero; depende de la conversación actual | Persistido en artefactos versionados (`spec.md`, `design.md`, etc.) |
| **Proceso** | Generación y corrección iterativa a prueba y error | Especificar → Planificar/Diseñar → Tareas → Implementar → Verificar |
| **Rol del código** | Es el resultado principal que se parchea directamente | Es una implementación derivada de una intención documentada |
| **Cambios** | Nuevas instrucciones ad-hoc o parches sucesivos | Se actualiza el artefacto de intención y se revisa o regenera el código |
| **Trazabilidad** | Difícil reconstruir por qué existe una decisión | Los documentos y el `git diff` explican la intención y los cambios |

---

## 3. El cambio de paradigma: de código a intención

- **Enfoque centrado en código:** `requisito → código → parches → deuda técnica`
- **Enfoque SDD:** `especificación → diseño → tareas → implementación → verificación`
- **Cuando cambia la intención:** `cambio en especificación/diseño → revisión o regeneración → verificación`

La jerarquía se invierte: en lugar de escribir documentación *después* de programar (que envejece de inmediato), la especificación es un **artefacto activo de construcción** que define qué se construye, por qué y cómo se comprobará que está terminado antes de escribir una sola línea de código.

---

## 4. Los tres niveles de rigor en SDD (Birgitta Böckeler / Kevin Welter)

Adoptar SDD no es todo o nada; existen tres niveles de madurez:

1. **Spec-first:** Se redacta una especificación antes de iniciar una tarea para guiar el trabajo del agente y validar el resultado al terminar.
2. **Spec-anchored:** La especificación se conserva viva en el repositorio tras concluir la implementación y actúa como ancla para evolución, mantenimiento y auditoría futura.
3. **Spec-as-source:** La especificación / documento de diseño es el artefacto primario del repositorio; los humanos editan únicamente los documentos de intención y los agentes regeneran la implementación.

---

## 5. El paper *«Design Docs Are All You Need»* (SMART)

- **Autores y referencia:** Samuel Kushnir, Kimia Noorbakhsh, Kavya Sreedhar, Liqun Cheng, Ming Liu, Parthasarathy Ranganathan, Mohammad Alizadeh, Fred Kjolstad y Suvinay Subramanian (arXiv:2609.05364, septiembre 2026).
- **Caso de estudio:** **SMART**, biblioteca de modelado simbólico de rendimiento para sistemas de Machine Learning, un dominio donde nuevos modelos y hardware invalidan constantemente las suposiciones de frameworks tradicionales.
- **Propuesta extrema (`spec-as-source`):** El repositorio contiene mínimo código manual; el artefacto duradero es un grafo de documentos de diseño en lenguaje natural desde el cual los agentes regeneran el código completo (logrando reproducir modelos de referencia auditados, incluido serving de DeepSeek-V3 en TPU, con precisión al nivel del redondeo).
- **Dos pilares que hacen fiable la regeneración:**
  1. **Worked Examples (ejemplos trabajados paso a paso):** Demuestran dentro del contexto cómo una entrada concreta se transforma en una salida esperada.
  2. **Representación Intermedia (IR) mínima y recursiva:** Un modelo conceptual compacto y bien definido (p. ej. expresiones simbólicas de costo) que elimina ambigüedad en la generación.

### Matiz práctico y equilibrio (Kevin Welter + investigación)
- SDD **no** obliga a borrar código fuente ni a regenerarlo todo desde cero en cada proyecto.
- Hay que evitar el antipatrón de generar **montañas de Markdown que nadie lee**: cada documento debe ser conciso, verificable y proporcional a la complejidad de la tarea.
- **SDD nunca sustituye** la revisión de código humana, las pruebas automatizadas, el control de versiones (Git) ni el criterio de ingeniería.
