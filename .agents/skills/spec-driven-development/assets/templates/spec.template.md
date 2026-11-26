# Spec: {{FEATURE_TITLE}}

- **Estado:** Borrador | En revisión | Aprobado
- **Nivel SDD:** `spec-anchored` (ajustar a `spec-first` o `spec-as-source` si aplica)
- **Fecha:** {{DATE}}

---

## 1. Problema y Objetivo (Por qué)
<!-- Describe qué problema resuelve esta funcionalidad, para quién y por qué importa. -->
<Completar problema y objetivo>

## 2. Alcance y Límites

### Dentro de alcance
- <Comportamiento incluido 1>
- <Comportamiento incluido 2>

### Fuera de alcance (explícito)
- <Lo que NO se construirá en esta iteración>

## 3. Requisitos Verificables (Qué)
<!-- Usa redacción comprobable (EARS o similar). Evita decisiones técnicas internas aquí. -->

- **REQ-01:** Cuando <evento/condición>, el sistema debe <comportamiento medible>.
- **REQ-02:** Si <condición inválida/error>, el sistema debe <respuesta exacta>.

### Restricciones no funcionales (si aplican)
- **RNF-01:** <Seguridad, privacidad, latencia, accesibilidad o cumplimiento normativo>

## 4. Worked Examples (Ejemplos trabajados paso a paso)
<!-- Obligatorios para lógica de negocio: incluye happy path, caso borde y caso de error. -->

| ID | Entrada | Transformación paso a paso | Salida esperada |
| :--- | :--- | :--- | :--- |
| **EX-01** | `<entrada feliz>` | 1) <paso 1> 2) <paso 2> | `<salida esperada>` |
| **EX-02** | `<caso borde>` | 1) <paso 1> 2) <paso 2> | `<salida esperada>` |
| **EX-03** | `<entrada inválida>` | 1) <validación que falla> | `<error/estado esperado>` |

## 5. Criterios de Aceptación (Definition of Done)
- [ ] **AC-01:** <Condición binaria verificable vinculada a REQ-01>
- [ ] **AC-02:** Todos los worked examples (`EX-01`..`EX-03`) están cubiertos por pruebas automatizadas que pasan.
- [ ] **AC-03:** No se introducen regresiones en la funcionalidad existente ni violaciones a `AGENTS.md` / ADRs.
