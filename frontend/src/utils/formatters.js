const FORMATEADOR_MONEDA_COMAS = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function tieneValorNumerico(valor) {
  if (valor === undefined || valor === null || valor === '') {
    return false;
  }
  if (typeof valor === 'string') {
    const limpio = valor.replace(/,/g, '').trim();
    if (!limpio || limpio === '.' || limpio === '-' || limpio === '-.') {
      return false;
    }
    return Number.isFinite(Number(limpio));
  }
  return Number.isFinite(Number(valor));
}

export function limpiarNumeroCrudo(valor, { permitirDecimales = true, maxDecimales = 2 } = {}) {
  if (valor === null || valor === undefined) {
    return '';
  }

  const texto = String(valor);
  if (!texto) {
    return '';
  }

  if (!permitirDecimales) {
    const soloDigitos = texto.replace(/[^0-9]/g, '');
    if (!soloDigitos) {
      return '';
    }
    return soloDigitos.replace(/^0+(?=\d)/, '');
  }

  const soloPermitidos = texto.replace(/[^0-9.]/g, '');
  if (!soloPermitidos) {
    return '';
  }

  const idxPunto = soloPermitidos.indexOf('.');
  if (idxPunto === -1) {
    return soloPermitidos.replace(/^0+(?=\d)/, '');
  }

  let parteEntera = soloPermitidos.slice(0, idxPunto).replace(/[^0-9]/g, '');
  const parteDecimal = soloPermitidos
    .slice(idxPunto + 1)
    .replace(/[^0-9]/g, '')
    .slice(0, Math.max(0, maxDecimales));

  if (parteEntera === '') {
    parteEntera = '0';
  } else {
    parteEntera = parteEntera.replace(/^0+(?=\d)/, '');
  }

  return `${parteEntera}.${parteDecimal}`;
}

export function formatearNumeroConComas(valor, { permitirDecimales = true, maxDecimales = 2 } = {}) {
  if (valor === '' || valor === null || valor === undefined) {
    return '';
  }

  const crudo = limpiarNumeroCrudo(valor, { permitirDecimales, maxDecimales });
  if (!crudo) {
    return '';
  }

  const tienePunto = crudo.includes('.');
  const [parteEntera, parteDecimal = ''] = crudo.split('.');
  const enteraAgrupada = parteEntera.replace(/\B(?=(\d{3})+(?!\d))/g, ',');

  return tienePunto ? `${enteraAgrupada}.${parteDecimal}` : enteraAgrupada;
}

export function parsearNumeroFormateado(valor) {
  if (valor === '' || valor === null || valor === undefined) {
    return null;
  }
  if (typeof valor === 'number') {
    return Number.isFinite(valor) ? valor : null;
  }

  const crudo = String(valor).replace(/,/g, '').trim();
  if (!crudo || crudo === '.' || crudo === '-' || crudo === '-.') {
    return null;
  }

  const numero = Number(crudo);
  return Number.isFinite(numero) ? numero : null;
}

export function formatearNumero(valor, { minDecimales = 0, maxDecimales = 2 } = {}) {
  const numero = parsearNumeroFormateado(valor);
  if (numero === null) {
    return 'Sin definir';
  }
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: minDecimales,
    maximumFractionDigits: maxDecimales,
  }).format(numero);
}

export function normalizarMoneda(moneda, respaldo = 'CRC') {
  const limpio = String(moneda ?? '').trim().toUpperCase();
  if (limpio === 'USD' || limpio === 'CRC') {
    return limpio;
  }
  const respaldoLimpio = String(respaldo ?? 'CRC').trim().toUpperCase();
  return respaldoLimpio === 'USD' ? 'USD' : 'CRC';
}

export function formatearMoneda(monto, moneda = 'CRC') {
  const numero = parsearNumeroFormateado(monto);
  if (numero === null) {
    return 'Sin definir';
  }
  const negativo = numero < 0;
  const codigoMoneda = normalizarMoneda(moneda);
  const prefijo = codigoMoneda === 'USD' ? 'US$' : '₡';
  const texto = FORMATEADOR_MONEDA_COMAS.format(Math.abs(numero));
  return `${negativo ? '-' : ''}${prefijo}${texto}`;
}

export const formatearMonto = formatearMoneda;

export function formatearPorcentaje(valor, decimales = 2) {
  const numero = parsearNumeroFormateado(valor);
  if (numero === null) {
    return 'Sin definir';
  }
  return `${numero.toFixed(decimales)}%`;
}

const LOCALES_POR_IDIOMA = Object.freeze({
  es: 'es-CR',
  en: 'en-US',
  ja: 'ja-JP',
  pt: 'pt-BR',
  de: 'de-DE',
});

export function obtenerLocalePorIdioma(idioma) {
  const codigo = String(idioma ?? 'es').trim().toLowerCase();
  return LOCALES_POR_IDIOMA[codigo] || 'es-CR';
}

export function formatearFecha(isoString, locale = 'es-CR') {
  if (!isoString) return '—';
  let fecha;
  if (typeof isoString === 'string') {
    const matchDia = isoString.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (matchDia) {
      fecha = new Date(Number(matchDia[1]), Number(matchDia[2]) - 1, Number(matchDia[3]));
    } else {
      fecha = new Date(isoString);
    }
  } else {
    fecha = new Date(isoString);
  }
  if (Number.isNaN(fecha.getTime())) return String(isoString);
  try {
    return fecha.toLocaleDateString(locale || 'es-CR', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
    });
  } catch {
    return String(isoString);
  }
}

export function formatearFechaHora(isoString, locale = 'es-CR') {
  if (!isoString) return '—';
  const fecha = new Date(isoString);
  if (Number.isNaN(fecha.getTime())) return '—';
  try {
    const texto = new Intl.DateTimeFormat(locale || 'es-CR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
      hourCycle: 'h23',
    }).format(fecha);
    return texto.replace(/\b24:(\d{2}:\d{2})\b/, '00:$1');
  } catch {
    return '—';
  }
}

export function obtenerLongitudTexto(texto) {
  return String(texto ?? '').length;
}

export function rutaInicioPorRol(rol) {
  if (rol === 'asesor_financiero') return '/asesor';
  if (rol === 'administrador') return '/admin';
  if (rol === 'auditor_gobernanza') return '/auditoria';
  return '/panel';
}

export function etiquetaRol(rol) {
  if (rol === 'deudor') return 'Persona usuaria';
  if (rol === 'asesor_financiero') return 'Asesor financiero';
  if (rol === 'administrador') return 'Administrador';
  if (rol === 'auditor_gobernanza') return 'Auditor de gobernanza';
  return 'Usuario';
}

export function etiquetaEstadoAsesoria(estado) {
  const mapa = {
    pendiente_asesor: 'Pendiente de revisión',
    en_revision: 'En revisión',
    cerrado_asesor: 'Recomendación emitida',
    revocado_usuario: 'Consentimiento revocado',
  };
  return mapa[estado] || 'En seguimiento';
}

export function etiquetaParametro(clave) {
  const mapa = {
    variacion_cambiaria_alerta_pct: 'Umbral de variación cambiaria para alerta',
  };
  if (mapa[clave]) return mapa[clave];
  return String(clave || '')
    .replace(/_/g, ' ')
    .replace(/^\w/, (c) => c.toUpperCase());
}

export function etiquetaAgenteIa(codigo) {
  const mapa = {
    AGENTE_1_EXTRACTOR: 'Extractor visual de etiquetas',
    AGENTE_2_AUDITOR_CONTRATOS: 'Auditor de cláusulas',
    AGENTE_3_COMPARADOR: 'Comparador de precios',
    AGENTE_4_ESTRATEGA: 'Estratega de amortización',
    AGENTE_5_CONSEJERO_RAG: 'Consejero normativo',
    AGENTE_6_SALUD_FINANCIERA: 'Explicador de salud financiera',
    AGENTE_7_REPORTES: 'Analista de reportes ejecutivos',
    AGENTE_8_CUMPLIMIENTO: 'Auditor de cumplimiento normativo',
  };
  return mapa[codigo] || 'Asistente inteligente';
}

export function etiquetaEstadoBitacora(estado) {
  const mapa = {
    exito: 'Completado',
    degradado: 'Respaldo activo',
    error: 'Error controlado',
    rate_limit: 'Límite temporal',
  };
  return mapa[estado] || 'Registrado';
}

export function etiquetaTipoConsentimiento(tipo) {
  const mapa = {
    terminos_privacidad: 'Términos y privacidad',
    acompanamiento_asesor: 'Acompañamiento financiero',
  };
  return mapa[tipo] || 'Consentimiento registrado';
}

export function etiquetaEstadoBaja(estado) {
  const mapa = {
    completada: 'Completada',
    completada_sin_correo: 'Completada sin correo',
    pendiente: 'Pendiente',
  };
  return mapa[estado] || 'Registrada';
}

export function etiquetaEstadoCumplimiento(estado) {
  const mapa = {
    con_observaciones_operativas: 'Con observaciones operativas',
    conforme_sin_incidentes_criticos: 'Conforme sin incidentes críticos',
    operativo_conforme: 'Operativo conforme',
  };
  return mapa[estado] || String(estado || 'Conforme').replace(/_/g, ' ');
}

export function limpiarTextoVisibleAuditoria(texto) {
  return String(texto || '')
    .replace(/bitacora_agentes_ia/gi, 'bitácora de asistentes inteligentes')
    .replace(/completada_sin_correo/gi, 'completada sin correo')
    .replace(/\(fallos\/rate-limit:\s*(\d+)\)/gi, 'con $1 incidencias temporales')
    .replace(/con_observaciones_operativas/gi, 'Con observaciones operativas')
    .replace(/conforme_sin_incidentes_criticos/gi, 'Conforme sin incidentes críticos')
    .replace(/AGENTE_\d_[A-Z_]+/g, (m) => etiquetaAgenteIa(m));
}
