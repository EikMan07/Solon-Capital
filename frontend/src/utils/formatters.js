export function tieneValorNumerico(valor) {
  return valor !== undefined && valor !== null && valor !== '' && Number.isFinite(Number(valor));
}

export function formatearMoneda(monto, moneda = 'CRC') {
  if (!tieneValorNumerico(monto)) {
    return 'Sin definir';
  }
  const numero = Number(monto);
  const prefijo = moneda === 'USD' ? 'US$' : '₡';
  const texto = numero.toLocaleString('es-CR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${prefijo}${texto}`;
}

export function formatearPorcentaje(valor, decimales = 2) {
  if (!tieneValorNumerico(valor)) {
    return 'Sin definir';
  }
  return `${Number(valor).toFixed(decimales)}%`;
}

export function formatearFecha(isoString) {
  if (!isoString) return 'Sin registro';
  const fecha = new Date(isoString);
  if (Number.isNaN(fecha.getTime())) return String(isoString);
  return fecha.toLocaleDateString('es-CR', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  });
}

export function obtenerBytesUtf8(texto) {
  return new TextEncoder().encode(String(texto ?? '')).length;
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
