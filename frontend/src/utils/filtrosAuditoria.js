import {
  etiquetaAgenteIa,
  etiquetaEstadoBaja,
  etiquetaEstadoBitacora,
  etiquetaTipoConsentimiento,
} from './formatters.js';
import {
  obtenerEtiquetaAgenteIa,
  obtenerEtiquetaEstadoBaja,
  obtenerEtiquetaEstadoBitacora,
  obtenerEtiquetaTipoConsentimiento,
  traducirResumenBitacora,
} from './etiquetasI18n.js';

export const FILTROS_BITACORA_INICIALES = Object.freeze({
  busqueda: '',
  agente: 'todos',
  estado: 'todos',
  fechaDesde: '',
  fechaHasta: '',
});

export const FILTROS_CONSENTIMIENTOS_INICIALES = Object.freeze({
  busqueda: '',
  tipo: 'todos',
  otorgado: 'todos',
  estado: 'todos',
  fechaDesde: '',
  fechaHasta: '',
});

export const FILTROS_BAJAS_INICIALES = Object.freeze({
  busqueda: '',
  estado: 'todos',
  notificacion: 'todos',
  fechaDesde: '',
  fechaHasta: '',
});

export function normalizarTextoBusqueda(valor) {
  return String(valor ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

export function obtenerFechaLocalIso(iso) {
  if (!iso) return '';
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return '';
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

function coincideRangoFechas(iso, fechaDesde, fechaHasta) {
  const desde = String(fechaDesde ?? '').trim();
  const hasta = String(fechaHasta ?? '').trim();
  if (!desde && !hasta) {
    return true;
  }
  const fechaLocal = obtenerFechaLocalIso(iso);
  if (!fechaLocal) {
    return false;
  }
  if (desde && fechaLocal < desde) {
    return false;
  }
  if (hasta && fechaLocal > hasta) {
    return false;
  }
  return true;
}

function normalizarFiltroEstadoBitacora(estadoRegistro) {
  const limpio = normalizarTextoBusqueda(estadoRegistro);
  if (limpio === 'degradado' || limpio === 'respaldo_activo' || limpio === 'fallback') {
    return 'respaldo_activo';
  }
  if (limpio === 'error' || limpio === 'error_controlado') {
    return 'error_controlado';
  }
  if (limpio === 'rate_limit' || limpio === 'timeout') {
    return 'rate_limit';
  }
  return limpio;
}

export function extraerOpcionesUnicas(registros, campo, formateador = null, locale = 'es') {
  if (!Array.isArray(registros) || !campo) {
    return [];
  }
  const vistos = new Set();
  const opciones = [];

  for (const item of registros) {
    if (!item || typeof item !== 'object') continue;
    const raw = item[campo];
    if (raw === null || raw === undefined || raw === '') continue;
    const valor = String(raw);
    if (vistos.has(valor)) continue;
    vistos.add(valor);
    opciones.push({
      valor,
      etiqueta: typeof formateador === 'function' ? formateador(valor) : valor,
    });
  }

  return opciones.sort((a, b) => a.etiqueta.localeCompare(b.etiqueta, locale || 'es'));
}

export function extraerAgentesUnicosBitacora(registros) {
  return extraerOpcionesUnicas(registros, 'codigo_agente', etiquetaAgenteIa);
}

export function hayFiltrosAuditoriaActivos(filtros = {}) {
  const actuales = filtros || {};
  if (normalizarTextoBusqueda(actuales.busqueda).length > 0) {
    return true;
  }
  const camposSelect = ['agente', 'estado', 'tipo', 'otorgado', 'notificacion'];
  for (const campo of camposSelect) {
    const val = actuales[campo];
    if (val && val !== 'todos') {
      return true;
    }
  }
  if (String(actuales.fechaDesde ?? '').trim() || String(actuales.fechaHasta ?? '').trim()) {
    return true;
  }
  return false;
}

export const hayFiltrosActivos = hayFiltrosAuditoriaActivos;

export function filtrarBitacoraIa(registros, filtros = FILTROS_BITACORA_INICIALES, opciones = {}) {
  if (!Array.isArray(registros)) {
    return [];
  }
  const { t } = opciones || {};
  const actuales = filtros || FILTROS_BITACORA_INICIALES;
  const termino = normalizarTextoBusqueda(actuales.busqueda);
  const agente = actuales.agente ?? 'todos';
  const estadoFiltro = actuales.estado ?? 'todos';
  const fechaDesde = actuales.fechaDesde ?? '';
  const fechaHasta = actuales.fechaHasta ?? '';

  return registros.filter((reg) => {
    if (!reg || typeof reg !== 'object') return false;

    if (agente !== 'todos' && reg.codigo_agente !== agente) {
      return false;
    }

    if (estadoFiltro !== 'todos') {
      const estadoRegNorm = normalizarFiltroEstadoBitacora(reg.estado);
      const estadoFiltroNorm = normalizarFiltroEstadoBitacora(estadoFiltro);
      if (estadoRegNorm !== estadoFiltroNorm) {
        return false;
      }
    }

    if (!coincideRangoFechas(reg.created_at || reg.creado_en, fechaDesde, fechaHasta)) {
      return false;
    }

    if (termino.length > 0) {
      const etiquetasTraducidas =
        typeof t === 'function'
          ? [
              obtenerEtiquetaAgenteIa(reg.codigo_agente, t),
              obtenerEtiquetaEstadoBitacora(reg.estado, t),
              traducirResumenBitacora(reg.resumen_sin_pii, t),
            ]
          : [];
      const camposTexto = [
        reg.codigo_agente,
        etiquetaAgenteIa(reg.codigo_agente),
        reg.modelo_groq,
        reg.resumen_sin_pii,
        reg.estado,
        etiquetaEstadoBitacora(reg.estado),
        ...etiquetasTraducidas,
      ]
        .map(normalizarTextoBusqueda)
        .join(' ');
      if (!camposTexto.includes(termino)) {
        return false;
      }
    }

    return true;
  });
}

export function filtrarConsentimientos(
  registros,
  filtros = FILTROS_CONSENTIMIENTOS_INICIALES,
  opciones = {}
) {
  if (!Array.isArray(registros)) {
    return [];
  }
  const { t } = opciones || {};
  const actuales = filtros || FILTROS_CONSENTIMIENTOS_INICIALES;
  const termino = normalizarTextoBusqueda(actuales.busqueda);
  const tipo = actuales.tipo ?? 'todos';
  const otorgado = actuales.otorgado ?? 'todos';
  const estado = actuales.estado ?? 'todos';
  const fechaDesde = actuales.fechaDesde ?? '';
  const fechaHasta = actuales.fechaHasta ?? '';

  return registros.filter((reg) => {
    if (!reg || typeof reg !== 'object') return false;

    if (tipo !== 'todos' && reg.tipo !== tipo) {
      return false;
    }

    if (otorgado === 'si' && reg.otorgado !== true) {
      return false;
    }
    if (otorgado === 'no' && reg.otorgado !== false) {
      return false;
    }

    const estadoDerivado = reg.hash_usuario_anonimo
      ? 'anonimizado'
      : reg.revocado_en
        ? 'revocado'
        : 'vigente';

    if (estado !== 'todos' && estadoDerivado !== estado) {
      return false;
    }

    if (!coincideRangoFechas(reg.otorgado_en || reg.created_at, fechaDesde, fechaHasta)) {
      return false;
    }

    if (termino.length > 0) {
      let etiquetasTraducidas = [];
      if (typeof t === 'function') {
        const claveEstadoTrad =
          estadoDerivado === 'anonimizado'
            ? 'auditoria.consentimientos.estadoAnonimizado'
            : estadoDerivado === 'revocado'
              ? 'auditoria.filtros.estadoRevocado'
              : 'auditoria.consentimientos.estadoVigente';
        etiquetasTraducidas = [
          obtenerEtiquetaTipoConsentimiento(reg.tipo, t),
          reg.hash_usuario_anonimo
            ? t('auditoria.consentimientos.estadoAnonimizado')
            : t('auditoria.consentimientos.cuentaActiva'),
          t(claveEstadoTrad),
        ];
      }
      const camposTexto = [
        reg.id !== undefined && reg.id !== null ? `#${reg.id}` : '',
        reg.hash_usuario_anonimo || 'cuenta activa',
        reg.version_documento,
        reg.tipo,
        etiquetaTipoConsentimiento(reg.tipo),
        estadoDerivado,
        ...etiquetasTraducidas,
      ]
        .map(normalizarTextoBusqueda)
        .join(' ');
      if (!camposTexto.includes(termino)) {
        return false;
      }
    }

    return true;
  });
}

export function filtrarSolicitudesBaja(registros, filtros = FILTROS_BAJAS_INICIALES, opciones = {}) {
  if (!Array.isArray(registros)) {
    return [];
  }
  const { t } = opciones || {};
  const actuales = filtros || FILTROS_BAJAS_INICIALES;
  const termino = normalizarTextoBusqueda(actuales.busqueda);
  const estado = actuales.estado ?? 'todos';
  const notificacion = actuales.notificacion ?? 'todos';
  const fechaDesde = actuales.fechaDesde ?? '';
  const fechaHasta = actuales.fechaHasta ?? '';

  return registros.filter((reg) => {
    if (!reg || typeof reg !== 'object') return false;

    if (estado !== 'todos' && reg.estado !== estado) {
      return false;
    }

    if (notificacion === 'confirmada' && reg.webhook_n8n_enviado !== true) {
      return false;
    }
    if (notificacion === 'pendiente' && reg.webhook_n8n_enviado !== false) {
      return false;
    }

    if (!coincideRangoFechas(reg.ejecutada_en || reg.created_at, fechaDesde, fechaHasta)) {
      return false;
    }

    if (termino.length > 0) {
      const etiquetaNotif = reg.webhook_n8n_enviado ? 'confirmada' : 'pendiente';
      const etiquetasTraducidas =
        typeof t === 'function'
          ? [
              obtenerEtiquetaEstadoBaja(reg.estado, t),
              reg.hash_usuario_anonimo ? '' : t('auditoria.bajas.anonimizado'),
              reg.webhook_n8n_enviado
                ? t('auditoria.filtros.notificacionConfirmada')
                : t('auditoria.filtros.notificacionPendiente'),
            ]
          : [];
      const camposTexto = [
        reg.id !== undefined && reg.id !== null ? `#${reg.id} ${reg.id}` : '',
        reg.hash_usuario_anonimo || 'anonimizado',
        reg.estado,
        etiquetaEstadoBaja(reg.estado),
        etiquetaNotif,
        ...etiquetasTraducidas,
      ]
        .map(normalizarTextoBusqueda)
        .join(' ');
      if (!camposTexto.includes(termino)) {
        return false;
      }
    }

    return true;
  });
}
