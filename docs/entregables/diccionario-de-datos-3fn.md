# Diccionario de Datos 3FN — Solón Capital

* **Motor:** PostgreSQL · **ORM:** Sequelize v6 (`underscored: true`) · **Migraciones:** `20261126000001`–`20261213000001` (11 migraciones reversibles; 17 tablas de dominio + `SequelizeMeta` = 18 en esquema `public` + esquema `n8n`)
* **Convención:** nombres en `snake_case`, timestamps `created_at` y `updated_at` (`TIMESTAMPTZ`), dinero en `DECIMAL(12,2)`/`DECIMAL(14,2)`, tasas en `DECIMAL(7,4)`/`DECIMAL(10,4)`, catálogos en `VARCHAR` + `CHECK` (sin tipos `ENUM`).

---

## Dominio 1 — Usuarios, Preferencias y Deudas (`20261126000001`, `20261127000001`, `20261202000001`, `20261203000001`, `20261204000001`, `20261213000001`)

### 1. Tabla `usuarios`
| Columna | Tipo SQL | Nulabilidad | Default | Restricciones / Índices | Ley N.º 8968 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `INTEGER` (IDENTITY) | `NOT NULL` | Auto | `PRIMARY KEY` | Interno |
| `rol` | `VARCHAR(24)` | `NOT NULL` | `'deudor'` | `CHECK (rol IN ('deudor','asesor_financiero','administrador','auditor_gobernanza'))` | Restringido |
| `nombre` | `VARCHAR(120)` | `NOT NULL` | — | — | Restringido |
| `email` | `VARCHAR(160)` | `NOT NULL` | — | `UNIQUE` | Restringido |
| `password_hash` | `VARCHAR(100)` | `NULL` | `NULL` | Hash `bcryptjs` (12 rondas) o `NULL` en cuentas creadas por OAuth; excluido en `defaultScope` y `toJSON` | Restringido |
| `token_version` | `INTEGER` | `NOT NULL` | `1` | `CHECK (token_version >= 1)` | Interno |
| `moneda_preferida` | `VARCHAR(3)` | `NOT NULL` | `'CRC'` | `CHECK (moneda_preferida IN ('CRC','USD'))` | Restringido |
| `ingreso_neto_mensual` | `DECIMAL(12,2)` | `NULL` | `NULL` | `CHECK (ingreso_neto_mensual IS NULL OR ingreso_neto_mensual > 0)` | Sensible (art. 3) |
| `gastos_fijos_mensuales` | `DECIMAL(12,2)` | `NOT NULL` | `0` | `CHECK (gastos_fijos_mensuales >= 0)` | Sensible (art. 3) |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW()` | — | Operativo |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW()` | — | Operativo |

### 2. Tabla `preferencias_usuario` (`20261127000001`, `20261204000001`)
| Columna | Tipo SQL | Nulabilidad | Default | Restricciones / Índices | Ley N.º 8968 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | `NOT NULL` | Auto | `PRIMARY KEY` | Interno |
| `usuario_id` | `INTEGER` | `NOT NULL` | — | `FK -> usuarios(id) ON UPDATE CASCADE ON DELETE CASCADE`, índice único `uq_preferencias_usuario_usuario_id` | Restringido |
| `tema` | `VARCHAR(16)` | `NOT NULL` | `'dark'` | `CHECK (tema IN ('dark','light'))` | Operativo |
| `tamano_fuente` | `VARCHAR(16)` | `NOT NULL` | `'normal'` | `CHECK (tamano_fuente IN ('pequeno','normal','grande'))` | Operativo |
| `daltonismo` | `VARCHAR(24)` | `NOT NULL` | `'ninguno'` | `CHECK (daltonismo IN ('ninguno','protanopia','protanomalia','deuteranopia','deuteranomalia','tritanopia','tritanomalia','acromatopsia'))` | Operativo |
| `idioma` | `VARCHAR(8)` | `NOT NULL` | `'es'` | `CHECK (idioma IN ('es','en','ja','pt','de'))` | Operativo |
| `cursor_interactivo` | `BOOLEAN` | `NOT NULL` | `true` | — | Operativo |
| `fondo_animado` | `BOOLEAN` | `NOT NULL` | `true` | — | Operativo |
| `efecto_spotlight` | `BOOLEAN` | `NOT NULL` | `true` | — | Operativo |
| `animaciones_interfaz` | `BOOLEAN` | `NOT NULL` | `true` | — | Operativo |
| `densidad_interfaz` | `VARCHAR(16)` | `NOT NULL` | `'comoda'` | `CHECK (densidad_interfaz IN ('comoda','compacta'))` | Operativo |
| `avatar_mime` | `VARCHAR(32)` | `NULL` | `NULL` | `CHECK (avatar_mime IS NULL OR avatar_mime IN ('image/jpeg','image/png','image/webp'))` y coherencia mutua con `avatar_base64` | Restringido |
| `avatar_base64` | `TEXT` | `NULL` | `NULL` | `<= 512 KB`, validado por firma binaria real; `NULL` conjunto con `avatar_mime` | Restringido |
| `mostrar_consejo_diario` | `BOOLEAN` | `NOT NULL` | `true` | Activa o silencia el disparo automático diario al primer ingreso | Operativo |
| `ultimo_consejo_fecha` | `DATE` | `NULL` | `NULL` | Fecha Costa Rica (`America/Costa_Rica`) del último consejo visto | Operativo |
| `ultimo_consejo_indice` | `INTEGER` | `NULL` | `NULL` | `CHECK (ultimo_consejo_indice IS NULL OR (ultimo_consejo_indice >= 0 AND ultimo_consejo_indice <= 100))` (`chk_preferencias_ultimo_consejo_indice`) | Operativo |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW()` | — | Operativo |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW()` | — | Operativo |

### 3. Tabla `deudas_actuales` (`20261126000001`, `20261202000001`, `20261203000001`)
| Columna | Tipo SQL | Nulabilidad | Default | Restricciones / Índices | Ley N.º 8968 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `INTEGER` (IDENTITY) | `NOT NULL` | Auto | `PRIMARY KEY` | Interno |
| `usuario_id` | `INTEGER` | `NOT NULL` | — | `FK -> usuarios(id) ON DELETE CASCADE`, índices `idx_deudas_actuales_usuario_id`, `idx_deudas_actuales_usuario_estado` | Restringido |
| `descripcion` | `VARCHAR(160)` | `NOT NULL` | — | — | Crediticio / Sensible |
| `cuota_mensual` | `DECIMAL(12,2)` | `NOT NULL` | — | `CHECK (cuota_mensual > 0)` | Sensible / Crediticio |
| `moneda` | `VARCHAR(3)` | `NOT NULL` | — | `CHECK (moneda IN ('CRC','USD'))` | Crediticio |
| `activa` | `BOOLEAN` | `NOT NULL` | `true` | `CHECK (NOT (archivada = true AND activa = true))` | Crediticio |
| `plazo_total_meses` | `INTEGER` | `NULL` | `NULL` | `CHECK (plazo_total_meses IS NULL OR (plazo_total_meses >= 1 AND plazo_total_meses <= 600))` | Crediticio |
| `meses_restantes` | `INTEGER` | `NULL` | `NULL` | `CHECK (meses_restantes IS NULL OR (meses_restantes >= 0 AND meses_restantes <= 600))` y `<= plazo_total_meses` | Crediticio |
| `saldo_pendiente` | `DECIMAL(14,2)` | `NULL` | `NULL` | `CHECK (saldo_pendiente IS NULL OR saldo_pendiente >= 0)` | Sensible / Crediticio |
| `saldo_inicial` | `DECIMAL(14,2)` | `NULL` | `NULL` | `CHECK (saldo_inicial IS NULL OR saldo_inicial >= 0)` | Sensible / Crediticio |
| `pagos_registrados` | `INTEGER` | `NOT NULL` | `0` | `CHECK (pagos_registrados >= 0)` | Crediticio |
| `archivada` | `BOOLEAN` | `NOT NULL` | `false` | Parte de índice `idx_deudas_actuales_usuario_estado` | Crediticio |
| `archivada_en` | `TIMESTAMPTZ` | `NULL` | `NULL` | Fecha de liquidación/archivo automático | Operativo |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW()` | — | Operativo |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW()` | — | Operativo |

---

## Dominio 2 — Créditos, Tipos de Cambio, Comercios y Comparaciones (`20261126000002`, `20261202000002`)

### 4. Tabla `tipos_cambio`
| Columna | Tipo SQL | Nulabilidad | Default | Restricciones / Índices | Ley N.º 8968 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `INTEGER` (IDENTITY) | `NOT NULL` | Auto | `PRIMARY KEY` | Irrestricto |
| `fecha` | `DATE` | `NOT NULL` | — | `UNIQUE` | Irrestricto |
| `compra_usd` | `DECIMAL(10,4)` | `NOT NULL` | — | `CHECK (compra_usd > 0)` | Irrestricto |
| `venta_usd` | `DECIMAL(10,4)` | `NOT NULL` | — | `CHECK (venta_usd > 0)` | Irrestricto |
| `fuente` | `VARCHAR(40)` | `NOT NULL` | `'BCCR'` | — | Irrestricto |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW()` | — | Operativo |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW()` | — | Operativo |

### 5. Tabla `comercios_conocidos`
| Columna | Tipo SQL | Nulabilidad | Default | Restricciones / Índices | Ley N.º 8968 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `INTEGER` (IDENTITY) | `NOT NULL` | Auto | `PRIMARY KEY` | Irrestricto |
| `nombre_comercial` | `VARCHAR(120)` | `NOT NULL` | — | — | Irrestricto |
| `razon_social` | `VARCHAR(180)` | `NOT NULL` | — | — | Irrestricto |
| `identificacion_tributaria` | `VARCHAR(20)` | `NOT NULL` | — | `UNIQUE` | Irrestricto |
| `estado_tributario` | `VARCHAR(40)` | `NOT NULL` | — | — | Irrestricto |
| `actividad_economica` | `VARCHAR(200)` | `NULL` | `NULL` | — | Irrestricto |
| `ultima_consulta_hacienda` | `TIMESTAMPTZ` | `NULL` | `NULL` | Cache TTL 7 días | Operativo |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW()` | — | Operativo |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW()` | — | Operativo |

### 6. Tabla `analisis_creditos`
| Columna | Tipo SQL | Nulabilidad | Default | Restricciones / Índices | Ley N.º 8968 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `INTEGER` (IDENTITY) | `NOT NULL` | Auto | `PRIMARY KEY` | Interno |
| `usuario_id` | `INTEGER` | `NOT NULL` | — | `FK -> usuarios(id) ON DELETE CASCADE`, índice `idx_analisis_creditos_usuario_id` | Restringido |
| `comercio_id` | `INTEGER` | `NULL` | `NULL` | `FK -> comercios_conocidos(id) ON DELETE SET NULL`, índice `idx_analisis_creditos_comercio_id` | Irrestricto |
| `tipo_cambio_id` | `INTEGER` | `NOT NULL` | — | `FK -> tipos_cambio(id) ON DELETE RESTRICT`, índice `idx_analisis_creditos_tipo_cambio_id` | Irrestricto |
| `comercio_nombre_detectado` | `VARCHAR(120)` | `NULL` | `NULL` | Texto detectado cuando `comercio_id` es nulo | Crediticio |
| `nombre_producto` | `VARCHAR(180)` | `NOT NULL` | — | — | Crediticio |
| `moneda` | `VARCHAR(3)` | `NOT NULL` | — | `CHECK (moneda IN ('CRC','USD'))` | Crediticio |
| `precio_contado` | `DECIMAL(12,2)` | `NOT NULL` | — | `CHECK (precio_contado > 0)` | Crediticio |
| `prima` | `DECIMAL(12,2)` | `NOT NULL` | `0` | `CHECK (prima >= 0)` | Crediticio |
| `cuota` | `DECIMAL(12,2)` | `NOT NULL` | — | `CHECK (cuota > 0)` | Crediticio |
| `periodicidad` | `VARCHAR(12)` | `NOT NULL` | — | `CHECK (periodicidad IN ('semanal','quincenal','mensual'))` | Crediticio |
| `plazo_meses` | `INTEGER` | `NOT NULL` | — | `CHECK (plazo_meses > 0)` | Crediticio |
| `numero_cuotas` | `INTEGER` | `NOT NULL` | — | `CHECK (numero_cuotas > 0)` | Crediticio |
| `tasa_anual_nominal` | `DECIMAL(7,4)` | `NOT NULL` | — | `CHECK (tasa_anual_nominal >= 0)` | Crediticio |
| `tasa_efectiva_anual` | `DECIMAL(7,4)` | `NOT NULL` | — | `CHECK (tasa_efectiva_anual >= 0)` | Crediticio |
| `es_tasa_implicita` | `BOOLEAN` | `NOT NULL` | `false` | — | Crediticio |
| `tiene_tasa_escalonada` | `BOOLEAN` | `NOT NULL` | `false` | — | Crediticio |
| `tasa_escalonada_anual` | `DECIMAL(7,4)` | `NULL` | `NULL` | — | Crediticio |
| `mes_inicio_escalonada` | `INTEGER` | `NULL` | `NULL` | `CHECK (mes_inicio_escalonada IS NULL OR mes_inicio_escalonada > 1)` | Crediticio |
| `costo_total_real` | `DECIMAL(12,2)` | `NOT NULL` | — | Instantánea histórica determinista | Crediticio |
| `intereses_totales` | `DECIMAL(12,2)` | `NOT NULL` | — | — | Crediticio |
| `dti_porcentaje` | `DECIMAL(6,2)` | `NOT NULL` | — | — | Crediticio |
| `tramo_dti` | `VARCHAR(30)` | `NOT NULL` | — | `CHECK (tramo_dti IN ('saludable','precaucion','riesgo_alto','sobreendeudamiento_critico'))` | Crediticio |
| `excedente_libre_residual` | `DECIMAL(12,2)` | `NOT NULL` | — | — | Crediticio |
| `deficit_flujo` | `BOOLEAN` | `NOT NULL` | `false` | — | Crediticio |
| `estado_validacion_tributaria` | `VARCHAR(24)` | `NOT NULL` | — | `CHECK (estado_validacion_tributaria IN ('verificado','inactivo','dato_por_validar'))` | Irrestricto |
| `tipo_cambio_degradado` | `BOOLEAN` | `NOT NULL` | `false` | — | Operativo |
| `resumen_salud_ia` | `TEXT` | `NULL` | `NULL` | Generado por Agente 6 (sin PII) | Crediticio |
| `auditoria_clausulas_ia` | `JSONB` | `NULL` | `NULL` | Generado por Agente 2 | Crediticio |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW()` | — | Operativo |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW()` | — | Operativo |

### 7. Tabla `simulaciones_amortizacion` (`20261126000002`, `20261202000002`)
| Columna | Tipo SQL | Nulabilidad | Default | Restricciones / Índices | Ley N.º 8968 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `INTEGER` (IDENTITY) | `NOT NULL` | Auto | `PRIMARY KEY` | Interno |
| `analisis_id` | `INTEGER` | `NOT NULL` | — | `FK -> analisis_creditos(id) ON DELETE CASCADE`, índice `idx_simulaciones_amortizacion_analisis_id` | Crediticio |
| `abono_extra_mensual` | `DECIMAL(12,2)` | `NOT NULL` | — | `CHECK (abono_extra_mensual > 0)` | Crediticio |
| `penalizacion_anticipada_pct` | `DECIMAL(5,2)` | `NOT NULL` | `0` | `CHECK (penalizacion_anticipada_pct >= 0 AND penalizacion_anticipada_pct <= 50)` | Crediticio |
| `monto_penalizacion_estimada` | `DECIMAL(14,2)` | `NOT NULL` | `0` | `CHECK (monto_penalizacion_estimada >= 0)` | Crediticio |
| `meses_reducidos` | `INTEGER` | `NOT NULL` | — | `CHECK (meses_reducidos >= 0)` | Crediticio |
| `intereses_ahorrados` | `DECIMAL(12,2)` | `NOT NULL` | — | `CHECK (intereses_ahorrados >= 0)` | Crediticio |
| `estrategia_ia` | `TEXT` | `NULL` | `NULL` | Generado por Agente 4 | Crediticio |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW()` | — | Operativo |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW()` | — | Operativo |

### 8. Tabla `catalogo_precios_referenciales`
| Columna | Tipo SQL | Nulabilidad | Default | Restricciones / Índices | Ley N.º 8968 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `INTEGER` (IDENTITY) | `NOT NULL` | Auto | `PRIMARY KEY` | Irrestricto |
| `comercio_id` | `INTEGER` | `NOT NULL` | — | `FK -> comercios_conocidos(id) ON DELETE RESTRICT`, índice `idx_catalogo_precios_comercio_id` | Irrestricto |
| `nombre_producto` | `VARCHAR(180)` | `NOT NULL` | — | — | Irrestricto |
| `categoria` | `VARCHAR(80)` | `NOT NULL` | — | — | Irrestricto |
| `precio_contado` | `DECIMAL(12,2)` | `NOT NULL` | — | `CHECK (precio_contado > 0)` | Irrestricto |
| `moneda` | `VARCHAR(3)` | `NOT NULL` | — | `CHECK (moneda IN ('CRC','USD'))` | Irrestricto |
| `url_fuente` | `TEXT` | `NOT NULL` | — | `CHECK (url_fuente ~ '^https://')`; URL directa a ficha individual de producto (PDP) verificada | Irrestricto |
| `verificado_en` | `TIMESTAMPTZ` | `NOT NULL` | — | Marca `[DATO POR VALIDAR]` si > 30 días | Operativo |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW()` | — | Operativo |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW()` | — | Operativo |

### 9. Tabla `comparaciones_precio` (`20261126000002`, `20261202000002`)
| Columna | Tipo SQL | Nulabilidad | Default | Restricciones / Índices | Ley N.º 8968 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `INTEGER` (IDENTITY) | `NOT NULL` | Auto | `PRIMARY KEY` | Irrestricto |
| `analisis_id` | `INTEGER` | `NOT NULL` | — | `FK -> analisis_creditos(id) ON DELETE CASCADE`, índices `idx_comparaciones_precio_analisis_id`, `idx_comparaciones_analisis_nivel` | Crediticio |
| `catalogo_id` | `INTEGER` | `NULL` | `NULL` | `FK -> catalogo_precios_referenciales(id) ON DELETE SET NULL`, índice `idx_comparaciones_precio_catalogo_id` | Irrestricto |
| `comercio_nombre` | `VARCHAR(120)` | `NOT NULL` | — | Instantánea histórica (excepción documentada en `AGENTS.md`) | Irrestricto |
| `nivel_coincidencia` | `VARCHAR(20)` | `NOT NULL` | `'similar'` | `CHECK (nivel_coincidencia IN ('modelo_exacto','similar'))` | Operativo |
| `producto_encontrado` | `VARCHAR(220)` | `NULL` | `NULL` | Título comercial verificado del artículo en tienda | Irrestricto |
| `motivo_clasificacion` | `VARCHAR(240)` | `NULL` | `NULL` | Trazabilidad de emparejamiento del Agente 3 | Operativo |
| `precio_contado` | `DECIMAL(12,2)` | `NOT NULL` | — | `CHECK (precio_contado > 0)` | Irrestricto |
| `moneda` | `VARCHAR(3)` | `NOT NULL` | — | `CHECK (moneda IN ('CRC','USD'))` | Irrestricto |
| `url_fuente` | `TEXT` | `NOT NULL` | — | `CHECK (url_fuente ~ '^https://')` | Irrestricto |
| `origen` | `VARCHAR(20)` | `NOT NULL` | — | `CHECK (origen IN ('busqueda_web','catalogo_sql'))` | Operativo |
| `dato_por_validar` | `BOOLEAN` | `NOT NULL` | `false` | — | Operativo |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW()` | — | Operativo |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW()` | — | Operativo |

---

## Dominio 3 — Asesoría y Corpus RAG (`20261126000003-asesoria-y-rag.js`)

### 10. Tabla `consentimientos_legales`
| Columna | Tipo SQL | Nulabilidad | Default | Restricciones / Índices | Ley N.º 8968 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `INTEGER` (IDENTITY) | `NOT NULL` | Auto | `PRIMARY KEY` | Interno |
| `usuario_id` | `INTEGER` | `NULL` | `NULL` | `FK -> usuarios(id) ON DELETE SET NULL`, índice `idx_consentimientos_legales_usuario_id` | Restringido |
| `hash_usuario_anonimo` | `VARCHAR(64)` | `NULL` | `NULL` | Poblado al anonimizar tras baja | No personal (hash) |
| `tipo` | `VARCHAR(30)` | `NOT NULL` | — | `CHECK (tipo IN ('terminos_privacidad','acompanamiento_asesor'))` | Restringido |
| `version_documento` | `VARCHAR(20)` | `NOT NULL` | — | — | Operativo |
| `otorgado` | `BOOLEAN` | `NOT NULL` | `true` | — | Restringido |
| `otorgado_en` | `TIMESTAMPTZ` | `NOT NULL` | — | — | Restringido |
| `revocado_en` | `TIMESTAMPTZ` | `NULL` | `NULL` | — | Restringido |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW()` | — | Operativo |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW()` | — | Operativo |

### 11. Tabla `casos_asesoria`
| Columna | Tipo SQL | Nulabilidad | Default | Restricciones / Índices | Ley N.º 8968 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `INTEGER` (IDENTITY) | `NOT NULL` | Auto | `PRIMARY KEY` | Interno |
| `usuario_id` | `INTEGER` | `NOT NULL` | — | `FK -> usuarios(id) ON DELETE CASCADE`, índice `idx_casos_asesoria_usuario_id` | Restringido |
| `analisis_id` | `INTEGER` | `NOT NULL` | — | `FK -> analisis_creditos(id) ON DELETE CASCADE`, índice `idx_casos_asesoria_analisis_id`, índice único parcial `idx_casos_asesoria_analisis_activo` (`WHERE estado IN ('abierto','en_revision')`) | Crediticio |
| `asesor_id` | `INTEGER` | `NULL` | `NULL` | `FK -> usuarios(id) ON DELETE SET NULL`, índice `idx_casos_asesoria_asesor_id` | Restringido |
| `consentimiento_id` | `INTEGER` | `NOT NULL` | — | `FK -> consentimientos_legales(id) ON DELETE RESTRICT`, índice `idx_casos_asesoria_consentimiento_id` | Restringido |
| `estado` | `VARCHAR(24)` | `NOT NULL` | `'abierto'` | `CHECK (estado IN ('abierto','en_revision','cerrado_asesor','revocado_usuario'))` | Operativo |
| `recomendacion_asesor` | `TEXT` | `NULL` | `NULL` | — | Crediticio |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW()` | — | Operativo |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW()` | — | Operativo |

### 12. Tabla `documentos_rag`
| Columna | Tipo SQL | Nulabilidad | Default | Restricciones / Índices | Ley N.º 8968 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `INTEGER` (IDENTITY) | `NOT NULL` | Auto | `PRIMARY KEY` | Irrestricto |
| `codigo` | `VARCHAR(32)` | `NOT NULL` | — | `UNIQUE` | Irrestricto |
| `titulo` | `VARCHAR(180)` | `NOT NULL` | — | — | Irrestricto |
| `categoria` | `VARCHAR(80)` | `NOT NULL` | — | — | Irrestricto |
| `contenido_markdown` | `TEXT` | `NOT NULL` | — | — | Irrestricto |
| `search_vector` | `TSVECTOR` | `GENERATED` | `STORED` | `to_tsvector('spanish', titulo \|\| ' ' \|\| contenido_markdown)`, índice `GIN` `idx_documentos_rag_search_vector` | Irrestricto |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW()` | — | Operativo |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW()` | — | Operativo |

---

## Dominio 4 — Gobernanza y Auditoría (`20261126000004-gobernanza-y-auditoria.js`)

### 13. Tabla `bitacora_agentes_ia`
| Columna | Tipo SQL | Nulabilidad | Default | Restricciones / Índices | Ley N.º 8968 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `INTEGER` (IDENTITY) | `NOT NULL` | Auto | `PRIMARY KEY` | Interno |
| `usuario_id` | `INTEGER` | `NULL` | `NULL` | `FK -> usuarios(id) ON DELETE SET NULL`, índice `idx_bitacora_agentes_ia_usuario_id` | Operativo |
| `hash_usuario_anonimo` | `VARCHAR(64)` | `NULL` | `NULL` | Poblado tras baja definitiva | No personal (hash) |
| `codigo_agente` | `VARCHAR(40)` | `NOT NULL` | — | — | Operativo |
| `modelo_groq` | `VARCHAR(80)` | `NOT NULL` | — | — | Operativo |
| `latencia_ms` | `INTEGER` | `NOT NULL` | — | — | Operativo |
| `tokens_entrada` | `INTEGER` | `NOT NULL` | `0` | — | Operativo |
| `tokens_salida` | `INTEGER` | `NOT NULL` | `0` | — | Operativo |
| `estado` | `VARCHAR(20)` | `NOT NULL` | — | `CHECK (estado IN ('exito','error','rate_limit','degradado'))` | Operativo |
| `resumen_sin_pii` | `TEXT` | `NOT NULL` | — | Libre de PII | Operativo |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW()` | — | Operativo |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW()` | — | Operativo |

### 14. Tabla `solicitudes_eliminacion`
| Columna | Tipo SQL | Nulabilidad | Default | Restricciones / Índices | Ley N.º 8968 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `INTEGER` (IDENTITY) | `NOT NULL` | Auto | `PRIMARY KEY` | Interno |
| `hash_usuario_anonimo` | `VARCHAR(64)` | `NOT NULL` | — | Sin `usuario_id` ni correo | No personal (hash) |
| `estado` | `VARCHAR(30)` | `NOT NULL` | `'completada'` | `CHECK (estado IN ('completada','completada_sin_correo'))` | Operativo |
| `webhook_n8n_enviado` | `BOOLEAN` | `NOT NULL` | `false` | — | Operativo |
| `ejecutada_en` | `TIMESTAMPTZ` | `NOT NULL` | — | — | Operativo |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW()` | — | Operativo |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW()` | — | Operativo |

### 15. Tabla `parametros_sistema`
| Columna | Tipo SQL | Nulabilidad | Default | Restricciones / Índices | Ley N.º 8968 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `clave` | `VARCHAR(60)` | `NOT NULL` | — | `PRIMARY KEY` | Irrestricto |
| `valor` | `VARCHAR(120)` | `NOT NULL` | — | — | Irrestricto |
| `descripcion` | `VARCHAR(240)` | `NOT NULL` | — | — | Irrestricto |
| `actualizado_por` | `INTEGER` | `NULL` | `NULL` | `FK -> usuarios(id) ON DELETE SET NULL`, índice `idx_parametros_sistema_actualizado_por` | Operativo |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW()` | — | Operativo |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | `NOW()` | — | Operativo |

### 16. Tabla `tokens_recuperacion_password` (`20261207000001`)
| Columna | Tipo SQL | Nulabilidad | Default | Restricciones / Índices | Ley N.º 8968 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `INTEGER` (IDENTITY) | `NOT NULL` | Auto | `PRIMARY KEY` | Interno |
| `usuario_id` | `INTEGER` | `NOT NULL` | — | `FK -> usuarios(id) ON UPDATE CASCADE ON DELETE CASCADE`, índice `idx_tokens_recuperacion_usuario_id` | Restringido |
| `token_hash` | `VARCHAR(64)` | `NOT NULL` | — | `UNIQUE` (`uq_tokens_recuperacion_token_hash`), hash SHA-256 (sin token plano) | Restringido (hash) |
| `expira_en` | `TIMESTAMPTZ` | `NOT NULL` | — | `CHECK (expira_en > creado_en)` (`chk_tokens_recuperacion_expira_posterior`) | Operativo |
| `usado_en` | `TIMESTAMPTZ` | `NULL` | `NULL` | Marca uso único o invalidación previa | Operativo |
| `creado_en` | `TIMESTAMPTZ` | `NOT NULL` | `CURRENT_TIMESTAMP` | Fecha de emisión | Operativo |

### 17. Tabla `identidades_oauth` (`20261213000001`)
| Columna | Tipo SQL | Nulabilidad | Default | Restricciones / Índices | Ley N.º 8968 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `INTEGER` (IDENTITY) | `NOT NULL` | Auto | `PRIMARY KEY` | Interno |
| `usuario_id` | `INTEGER` | `NOT NULL` | — | `FK -> usuarios(id) ON UPDATE CASCADE ON DELETE CASCADE`, índice `idx_identidades_oauth_usuario_id` | Restringido |
| `proveedor` | `VARCHAR(20)` | `NOT NULL` | — | `CHECK (proveedor IN ('google','github'))` (`chk_identidades_oauth_proveedor`) | Restringido |
| `proveedor_usuario_id` | `VARCHAR(191)` | `NOT NULL` | — | Único por proveedor (`uq_identidades_oauth_proveedor_sub`), excluido en `toJSON` | Restringido |
| `correo_proveedor` | `VARCHAR(255)` | `NULL` | `NULL` | Correo verificado reportado por el proveedor; único por `(usuario_id, proveedor)` (`uq_identidades_oauth_usuario_proveedor`) | Restringido |
| `creado_en` | `TIMESTAMPTZ` | `NOT NULL` | `CURRENT_TIMESTAMP` | Fecha de vinculación | Operativo |
| `actualizado_en` | `TIMESTAMPTZ` | `NOT NULL` | `CURRENT_TIMESTAMP` | Última verificación del vínculo | Operativo |
