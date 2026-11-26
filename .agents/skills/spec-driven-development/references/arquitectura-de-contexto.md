# Arquitectura de Contexto y Ciclo de Vida de Artefactos SDD

En Spec-Driven Development el contexto no es un prompt gigante ni un único documento monolítico. Cada archivo responde a una pregunta específica y tiene un ritmo de cambio distinto.

---

## 1. Separación de fuentes de verdad

| Artefacto | Alcance | Pregunta que responde | Quién lo modifica y cuándo |
| :--- | :--- | :--- | :--- |
| **`AGENTS.md`** | Todo el repositorio | *¿Qué reglas, límites y convenciones debe respetar el agente?* | Equipo/humano cuando cambian normas de seguridad, datos o estilo del proyecto. |
| **`docs/adr/*.md`** | Todo el repositorio | *¿Qué decisiones arquitectónicas irrevocables o estructurales están vigentes?* | Equipo/humano al aceptar o reemplazar una decisión (un cambio de feature no contradice un ADR sin proponer uno nuevo). |
| **`SKILL.md`** | Capacidad reutilizable | *¿Cómo debe ejecutarse un procedimiento técnico específico?* | Cuando se crea o mejora un flujo repetible (auditorías, commits, SDD, backend). |
| **`spec.md`** | Por feature / módulo | *¿Qué debe hacer el sistema, por qué y cómo comprobamos que cumple?* | Al iniciar una feature o cambiar una regla de negocio. Describe el **qué** sin acoplarse a detalles internos innecesarios. |
| **`design.md` / `DESIGN.md`** | Por feature / módulo | *¿Cómo se construye técnicamente la solución?* | Al derivar arquitectura, modelo de datos/IR, contratos de API y plan de pruebas a partir de `spec.md`. |
| **`tasks.md`** | Por feature / iteración | *¿Qué pasos atómicos hay que ejecutar y en qué orden?* | Al descomponer `design.md` en trabajo ejecutable y marcar avance real. |
| **`evidence.md`** | Por feature / release | *¿Qué pruebas y resultados demuestran que el código cumple `spec.md`?* | Al finalizar la implementación y tras cada ciclo de regeneración o cambio. |

---

## 2. Organización recomendada en el repositorio

Para proyectos con múltiples funcionalidades (`spec-anchored`), agrupa los artefactos por capacidad o cambio dentro de `specs/`:

```text
proyecto/
├── AGENTS.md                   # Reglas globales del agente
├── docs/
│   ├── adr/                    # Decisiones de arquitectura (ADRs)
│   └── gobernanza/             # Inventario de datos, riesgos, etc.
└── specs/
    └── <slug-feature>/
        ├── spec.md             # Qué, por qué, alcance, worked examples, criterios
        ├── design.md           # Cómo técnico, IR/esquemas, contratos, riesgos
        ├── tasks.md            # Tareas secuenciales verificables
        └── evidence.md         # Trazabilidad, resultados de pruebas, git diff
```

Para herramientas o proyectos pequeños con un único módulo central (estilo `spec-as-source` / demo), `spec.md`, `DESIGN.md`, `tasks.md` y `evidence.md` pueden vivir en una sola carpeta dedicada del módulo.

---

## 3. Reglas de oro entre artefactos

1. **No mezclar `spec.md` con `design.md`:**
   - Si en `spec.md` escribes *"usar un índice B-Tree en PostgreSQL con Sequelize"*, estás atando el requisito a una solución técnica. Deja los detalles de tecnología, tablas, rutas internas y librerías para `design.md`.
   - Excepción: restricciones reales del cliente o negocio (ej. *"debe operar en español"*, *"cumplir NIST SP 800-63B-4"*, *"tiempo de respuesta < 300 ms"*) sí pertenecen a `spec.md` como requisitos no funcionales.
2. **Trazabilidad explícita por identificadores:**
   - Numera los requisitos en `spec.md` (`REQ-01`, `REQ-02`...) y los ejemplos (`EX-01`, `EX-02`...).
   - Referencia esos mismos IDs en `tasks.md` (`T-01 → REQ-01`) y en `evidence.md` (`REQ-01 → test X pasó`). Así ninguna parte de la especificación se queda sin implementar ni sin probar.
3. **Mantener la concisión (context engineering):**
   - Cada documento debe ser lo bastante preciso para eliminar ambigüedad y lo bastante breve para que un humano lo revise en pocos minutos.
   - Usa tablas, listas verificables y *worked examples* en lugar de párrafos redundantes.

---

## 4. Flujo ante un cambio de requisito (ejemplo práctico)

Supón un carrito de compras ya implementado bajo SDD:
- **Regla original en `spec.md`:** envío cuesta \$5 salvo que el total supere \$100.
- **Cambio de negocio:** ahora el envío es gratis a partir de \$75 y los clientes VIP tienen envío gratis siempre.

Secuencia correcta en SDD:
1. Actualizar `spec.md`: modificar la regla `REQ-03` y actualizar/añadir los *worked examples* (`EX-03`, `EX-04`) con las nuevas entradas y salidas exactas.
2. Revisar `design.md`: comprobar si cambia la firma, el modelo o los casos borde (si no cambia la arquitectura, anotar la revisión).
3. Actualizar `tasks.md`: listar las tareas concretas de ajuste de lógica y pruebas unitarias.
4. Ajustar o regenerar la implementación y las pruebas.
5. Ejecutar pruebas, revisar `git diff` y registrar la evidencia actualizada en `evidence.md`.

El cambio queda completamente auditable: cualquiera puede ver en Git primero la nueva intención en `spec.md` y después su reflejo exacto en el código y en las pruebas.
