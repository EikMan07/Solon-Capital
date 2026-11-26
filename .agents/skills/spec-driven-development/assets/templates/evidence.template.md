# Evidence: {{FEATURE_TITLE}}

- **Spec:** [spec.md](./spec.md)
- **Design:** [design.md](./design.md)
- **Tasks:** [tasks.md](./tasks.md)
- **Fecha de verificación:** {{DATE}}

---

## 1. Matriz de Trazabilidad (Spec → Implementación → Verificación)

| Requisito / Ejemplo | Implementación (archivo:símbolo) | Evidencia de verificación | Estado |
| :--- | :--- | :--- | :---: |
| `REQ-01` | `<archivo:función>` | `<nombre del test o salida verificada>` | Pendiente |
| `EX-01` | `<archivo:función>` | `<test ejecutado y resultado>` | Pendiente |

## 2. Comandos y Resultados de Pruebas
```text
<Pegar aquí el comando ejecutado y el resumen real de salida: tests pasados, linters, builds>
```

## 3. Resumen de Cambios (`git diff --stat`)
```text
<Pegar aquí el resumen de archivos creados/modificados>
```

## 4. Checklist de Convergencia Final
- [ ] Todos los criterios de aceptación de `spec.md` se cumplen con evidencia real.
- [ ] No existen cambios de comportamiento en código que contradigan `spec.md` o `design.md`.
- [ ] Las pruebas usan únicamente datos sintéticos/inventados y no exponen secretos ni datos personales.
- [ ] Revisión humana completada.
