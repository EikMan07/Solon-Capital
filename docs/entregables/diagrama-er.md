# Diagrama Entidad-Relación (DER) y Normalización 3FN — Solón Capital

* **Autor:** Eiker Manuel Abarca Murillo (`@EikMan07`)
* **Programa:** FWD Costa Rica
* **Fuente de verdad:** [docs/designs/solon-capital.md](../designs/solon-capital.md)
* **Migraciones asociadas:** `backend/src/migrations/20261126000001` a `20261213000001` (11 migraciones reversibles; 17 tablas de dominio en 3FN + `SequelizeMeta` = 18 tablas en esquema `public`)

---

## 1. Diagrama Entidad-Relación (`erDiagram`)

```mermaid
erDiagram
    usuarios {
        INTEGER id PK
        VARCHAR rol
        VARCHAR nombre
        VARCHAR email UK
        VARCHAR password_hash
        INTEGER token_version
        VARCHAR moneda_preferida
        DECIMAL ingreso_neto_mensual
        DECIMAL gastos_fijos_mensuales
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    preferencias_usuario {
        INTEGER id PK
        INTEGER usuario_id FK
        VARCHAR tema
        VARCHAR tamano_fuente
        VARCHAR daltonismo
        VARCHAR idioma
        BOOLEAN cursor_interactivo
        BOOLEAN fondo_animado
        BOOLEAN efecto_spotlight
        BOOLEAN animaciones_interfaz
        VARCHAR densidad_interfaz
        VARCHAR avatar_mime
        TEXT avatar_base64
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    deudas_actuales {
        INTEGER id PK
        INTEGER usuario_id FK
        VARCHAR descripcion
        DECIMAL cuota_mensual
        VARCHAR moneda
        BOOLEAN activa
        INTEGER plazo_total_meses
        INTEGER meses_restantes
        DECIMAL saldo_pendiente
        DECIMAL saldo_inicial
        INTEGER pagos_registrados
        BOOLEAN archivada
        TIMESTAMPTZ archivada_en
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    tipos_cambio {
        INTEGER id PK
        DATE fecha UK
        DECIMAL compra_usd
        DECIMAL venta_usd
        VARCHAR fuente
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    comercios_conocidos {
        INTEGER id PK
        VARCHAR nombre_comercial
        VARCHAR razon_social
        VARCHAR identificacion_tributaria UK
        VARCHAR estado_tributario
        VARCHAR actividad_economica
        TIMESTAMPTZ ultima_consulta_hacienda
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    analisis_creditos {
        INTEGER id PK
        INTEGER usuario_id FK
        INTEGER comercio_id FK
        INTEGER tipo_cambio_id FK
        VARCHAR comercio_nombre_detectado
        VARCHAR nombre_producto
        VARCHAR moneda
        DECIMAL precio_contado
        DECIMAL prima
        DECIMAL cuota
        VARCHAR periodicidad
        INTEGER plazo_meses
        INTEGER numero_cuotas
        DECIMAL tasa_anual_nominal
        DECIMAL tasa_efectiva_anual
        BOOLEAN es_tasa_implicita
        BOOLEAN tiene_tasa_escalonada
        DECIMAL tasa_escalonada_anual
        INTEGER mes_inicio_escalonada
        DECIMAL costo_total_real
        DECIMAL intereses_totales
        DECIMAL dti_porcentaje
        VARCHAR tramo_dti
        DECIMAL excedente_libre_residual
        BOOLEAN deficit_flujo
        VARCHAR estado_validacion_tributaria
        BOOLEAN tipo_cambio_degradado
        TEXT resumen_salud_ia
        JSONB auditoria_clausulas_ia
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    simulaciones_amortizacion {
        INTEGER id PK
        INTEGER analisis_id FK
        DECIMAL abono_extra_mensual
        DECIMAL penalizacion_anticipada_pct
        DECIMAL monto_penalizacion_estimada
        INTEGER meses_reducidos
        DECIMAL intereses_ahorrados
        TEXT estrategia_ia
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    catalogo_precios_referenciales {
        INTEGER id PK
        INTEGER comercio_id FK
        VARCHAR nombre_producto
        VARCHAR categoria
        DECIMAL precio_contado
        VARCHAR moneda
        TEXT url_fuente
        TIMESTAMPTZ verificado_en
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    comparaciones_precio {
        INTEGER id PK
        INTEGER analisis_id FK
        INTEGER catalogo_id FK
        VARCHAR comercio_nombre
        VARCHAR nivel_coincidencia
        VARCHAR producto_encontrado
        VARCHAR motivo_clasificacion
        DECIMAL precio_contado
        VARCHAR moneda
        TEXT url_fuente
        VARCHAR origen
        BOOLEAN dato_por_validar
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    consentimientos_legales {
        INTEGER id PK
        INTEGER usuario_id FK
        VARCHAR hash_usuario_anonimo
        VARCHAR tipo
        VARCHAR version_documento
        BOOLEAN otorgado
        TIMESTAMPTZ otorgado_en
        TIMESTAMPTZ revocado_en
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    casos_asesoria {
        INTEGER id PK
        INTEGER usuario_id FK
        INTEGER analisis_id FK
        INTEGER asesor_id FK
        INTEGER consentimiento_id FK
        VARCHAR estado
        TEXT recomendacion_asesor
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    documentos_rag {
        INTEGER id PK
        VARCHAR codigo UK
        VARCHAR titulo
        VARCHAR categoria
        TEXT contenido_markdown
        TSVECTOR search_vector
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    bitacora_agentes_ia {
        INTEGER id PK
        INTEGER usuario_id FK
        VARCHAR hash_usuario_anonimo
        VARCHAR codigo_agente
        VARCHAR modelo_groq
        INTEGER latencia_ms
        INTEGER tokens_entrada
        INTEGER tokens_salida
        VARCHAR estado
        TEXT resumen_sin_pii
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    solicitudes_eliminacion {
        INTEGER id PK
        VARCHAR hash_usuario_anonimo
        VARCHAR estado
        BOOLEAN webhook_n8n_enviado
        TIMESTAMPTZ ejecutada_en
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    parametros_sistema {
        VARCHAR clave PK
        VARCHAR valor
        VARCHAR descripcion
        INTEGER actualizado_por FK
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    tokens_recuperacion_password {
        INTEGER id PK
        INTEGER usuario_id FK
        VARCHAR token_hash UK
        TIMESTAMPTZ expira_en
        TIMESTAMPTZ usado_en
        TIMESTAMPTZ creado_en
    }

    identidades_oauth {
        INTEGER id PK
        INTEGER usuario_id FK
        VARCHAR proveedor
        VARCHAR proveedor_usuario_id
        VARCHAR correo_proveedor
        TIMESTAMPTZ creado_en
        TIMESTAMPTZ actualizado_en
    }

    usuarios ||--o| preferencias_usuario : "configura 1:1 (CASCADE)"
    usuarios ||--o{ tokens_recuperacion_password : "genera recuperacion (CASCADE)"
    usuarios ||--o{ identidades_oauth : "vincula acceso externo (CASCADE)"
    usuarios ||--o{ deudas_actuales : "declara (CASCADE)"
    usuarios ||--o{ analisis_creditos : "realiza (CASCADE)"
    comercios_conocidos |o--o{ analisis_creditos : "emite oferta (SET NULL)"
    tipos_cambio ||--o{ analisis_creditos : "referencia tasa (RESTRICT)"
    analisis_creditos ||--o{ simulaciones_amortizacion : "simula (CASCADE)"
    comercios_conocidos ||--o{ catalogo_precios_referenciales : "ofrece (RESTRICT)"
    analisis_creditos ||--o{ comparaciones_precio : "compara (CASCADE)"
    catalogo_precios_referenciales |o--o{ comparaciones_precio : "respalda (SET NULL)"
    usuarios |o--o{ consentimientos_legales : "otorga (SET NULL)"
    usuarios ||--o{ casos_asesoria : "solicita como deudor (CASCADE)"
    usuarios |o--o{ casos_asesoria : "atiende como asesor (SET NULL)"
    analisis_creditos ||--o{ casos_asesoria : "origina caso (CASCADE)"
    consentimientos_legales ||--o{ casos_asesoria : "autoriza (RESTRICT)"
    usuarios |o--o{ bitacora_agentes_ia : "dispara (SET NULL)"
    usuarios |o--o{ parametros_sistema : "actualiza (SET NULL)"
```

---

## 2. Cumplimiento de 1FN, 2FN y 3FN

### Primera Forma Normal (1FN)
* **Valores atómicos por celda**: ninguna tabla almacena listas separadas por comas ni arreglos textuales (`deudas_actuales` separa cada deuda en su propia fila; `simulaciones_amortizacion` separa cada escenario; `comparaciones_precio` separa cada tienda comparada; `preferencias_usuario` separa cada preferencia visual y de accesibilidad en atributos atómicos).
* **Ausencia de grupos repetitivos**: no existen columnas numeradas (`cuota1`, `cuota2`, `comercio1`).
* **Clave primaria explícita en las 17 tablas de dominio**: 16 tablas usan clave entera autoincremental (`id INTEGER`) y `parametros_sistema` usa `clave VARCHAR(60) PRIMARY KEY`.

### Segunda Forma Normal (2FN)
* Todas las tablas poseen claves primarias simples de un solo atributo, por lo que ningún atributo no clave puede depender parcialmente de una clave compuesta.
* Los atributos propios de cada simulación (`abono_extra_mensual`, `penalizacion_anticipada_pct`, `monto_penalizacion_estimada`, `meses_reducidos`, `intereses_ahorrados`) residen exclusivamente en `simulaciones_amortizacion` sin duplicar las condiciones del crédito de `analisis_creditos`.

### Tercera Forma Normal (3FN)
* **Separación de entidades de referencia y perfil extendido**: las preferencias de accesibilidad e interfaz viven separadas en relación 1:1 en `preferencias_usuario` (evitando contaminar `usuarios` con 11 atributos visuales o `avatar_base64`); los datos tributarios de comercios viven en `comercios_conocidos`; los tipos de cambio oficiales del BCCR viven en `tipos_cambio`; las fichas del corpus legal viven en `documentos_rag`; y los productos individuales verificados de respaldo viven en `catalogo_precios_referenciales`.
* **Consolidación sin pérdida de 3FN**: los 3 campos escalares 1:1 del perfil socioeconómico (`moneda_preferida`, `ingreso_neto_mensual`, `gastos_fijos_mensuales`) dependen únicamente de `usuarios.id` (sin dependencias transitivas) y los 4 roles fijos viven en `usuarios.rol` con restricción `CHECK`, evitando `JOIN`s innecesarios en cada verificación de `authMiddleware`.
* **Indexación explícita de claves foráneas e índices compuestos**: todas las columnas FK cuentan con su índice explícito (`idx_*` / `uq_preferencias_usuario_usuario_id`) además de índices compuestos para estado de deudas (`idx_deudas_actuales_usuario_estado`) y ordenamiento de comparaciones (`idx_comparaciones_analisis_nivel`).

---

## 3. Excepciones Controladas Documentadas (`AGENTS.md`)

1. **Cuatro roles fijos con RBAC estricto (`usuarios.rol`)**: la rúbrica académica de FWD Costa Rica exige `deudor`, `asesor_financiero`, `administrador` y `auditor_gobernanza` validados mediante `CHECK` en BD y middleware en servidor.
2. **Borrado físico irreversible en `usuarios` (Ley N.º 8968)**: `DELETE /api/cuenta` ejecuta `DELETE` físico sobre `usuarios` (`ON DELETE CASCADE` sobre `preferencias_usuario`, `tokens_recuperacion_password`, `identidades_oauth`, `deudas_actuales`, `analisis_creditos`, `simulaciones_amortizacion`, `comparaciones_precio` y `casos_asesoria`), acompañado de `ON DELETE SET NULL` + `hash_usuario_anonimo` irreversible en `consentimientos_legales` y `bitacora_agentes_ia`, y registro anónimo en `solicitudes_eliminacion`.
3. **Precisión monetaria `DECIMAL(12,2)` / `DECIMAL(14,2)`**: se emplea `DECIMAL(12,2)` y `DECIMAL(14,2)` en lugar de `DECIMAL(10,2)` para representar montos elevados en colones costarricenses sin desbordamiento.
4. **Instantáneas históricas inmutables (`analisis_creditos` y `comparaciones_precio`)**:
   * `analisis_creditos` conserva los valores calculados (`dti_porcentaje`, `tramo_dti`, `excedente_libre_residual`, `costo_total_real`) al momento de su creación para que cambios posteriores en el salario o en `tipos_cambio` no alteren diagnósticos históricos ya emitidos.
   * `comparaciones_precio` conserva `comercio_nombre`, `producto_encontrado`, `nivel_coincidencia`, `motivo_clasificacion`, `precio_contado` y `url_fuente` como instantánea histórica de la oferta verificada tanto para resultados web (`catalogo_id IS NULL`) como para respaldos de `catalogo_precios_referenciales`.
