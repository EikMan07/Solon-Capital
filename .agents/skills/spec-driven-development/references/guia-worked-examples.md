# Guía de Requisitos Verificables y Worked Examples

Uno de los hallazgos centrales del paper *Design Docs Are All You Need* (SMART) y de las prácticas modernas de SDD (GitHub Spec Kit, Kiro, Kevin Welter) es que **la prosa ambigua produce implementaciones ambiguas**. Dos técnicas eliminan esa ambigüedad: requisitos verificables y *worked examples* paso a paso.

---

## 1. Requisitos verificables (sin palabras vagas)

Evita términos subjetivos como *"rápido"*, *"seguro"*, *"intuitivo"*, *"manejar errores adecuadamente"*. Usa en su lugar patrones comprobables:

### Patrón EARS (Easy Approach to Requirements Syntax)
- **Ubicuo:** *El sistema debe `<acción medible>`.*
- **Por evento:** *Cuando `<disparador>`, el sistema debe `<respuesta observable>`.*
- **Por estado:** *Mientras `<estado activo>`, el sistema debe `<comportamiento>`.*
- **Condicional / excepción:** *Si `<condición no deseada>`, entonces el sistema debe `<manejo exacto y código/mensaje>`.*

### Patrón Given / When / Then (criterios de aceptación)
- **Dado** un cliente con tipo `normal` y un carrito con subtotal `\$60.00`,
- **Cuando** solicita el cálculo del total,
- **Entonces** el sistema aplica `5%` de descuento (`-\$3.00`), suma `\$5.00` de envío y devuelve total `\$62.00`.

---

## 2. Worked Examples (ejemplos trabajados paso a paso)

Un *worked example* no solo declara la regla abstracta: muestra **cómo una entrada concreta se transforma paso a paso en la salida esperada**. Sirve al agente como demostración *in-context* y además se traduce 1 a 1 en casos de prueba automatizados.

### Ejemplo de referencia: Carrito de compras con descuentos y envío

**Reglas documentadas (`spec.md`):**
- `REQ-01`: Clientes `normal` reciben `5%` de descuento si el subtotal es estrictamente mayor a `\$50.00`.
- `REQ-02`: Clientes `vip` reciben `10%` de descuento sin mínimo de compra.
- `REQ-03`: El envío cuesta `\$5.00`, salvo que el total tras descuento supere `\$100.00`, en cuyo caso el envío es `\$0.00`.
- `REQ-04`: Redondeo a 2 decimales al final de cada cálculo parcial (half-up o especificado en `design.md`).

**Worked Examples (`spec.md`):**

| ID | Entrada | Transformación paso a paso | Salida esperada |
| :--- | :--- | :--- | :--- |
| `EX-01` | `{ tipoCliente: "normal", subtotal: 40.00 }` | 1) Subtotal `40.00 <= 50.00` → descuento `0.00`. 2) Subtotal con descuento = `40.00 <= 100.00` → envío `5.00`. 3) Total = `40.00 + 5.00`. | `{ descuento: 0.00, envio: 5.00, total: 45.00 }` |
| `EX-02` | `{ tipoCliente: "normal", subtotal: 80.00 }` | 1) Subtotal `80.00 > 50.00` → descuento `5%` = `4.00`. 2) Subtotal con descuento = `76.00 <= 100.00` → envío `5.00`. 3) Total = `76.00 + 5.00`. | `{ descuento: 4.00, envio: 5.00, total: 81.00 }` |
| `EX-03` | `{ tipoCliente: "vip", subtotal: 120.00 }` | 1) Cliente `vip` → descuento `10%` = `12.00`. 2) Subtotal con descuento = `108.00 > 100.00` → envío `0.00`. 3) Total = `108.00`. | `{ descuento: 12.00, envio: 0.00, total: 108.00 }` |
| `EX-04` (borde) | `{ tipoCliente: "normal", subtotal: 105.00 }` | 1) Descuento `5%` = `5.25`. 2) Subtotal con descuento = `99.75 <= 100.00` (el umbral de envío se evalúa **después** del descuento) → envío `5.00`. 3) Total = `104.75`. | `{ descuento: 5.25, envio: 5.00, total: 104.75 }` |

Observa el valor de `EX-04`: sin ese caso borde, un agente podría evaluar el umbral de `\$100` *antes* del descuento y producir `\$99.75` en lugar de `\$104.75`. Un solo *worked example* elimina la ambigüedad por completo.

---

## 3. Lista rápida para revisar tus Worked Examples

Antes de pasar de `spec.md` a `design.md`, comprueba:
- [ ] ¿Hay al menos un ejemplo de camino feliz (happy path)?
- [ ] ¿Hay al menos un ejemplo de frontera/umbral (ej. `== 50.00`, `== 100.00`, límite máximo)?
- [ ] ¿Hay al menos un ejemplo de error o entrada inválida (con estado HTTP o código de error esperado)?
- [ ] ¿Puede cada ejemplo convertirse directamente en un test automatizado?
