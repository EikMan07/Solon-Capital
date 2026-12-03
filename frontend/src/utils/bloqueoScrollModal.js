let bloqueosActivos = 0;
let overflowOriginal = '';

/**
 * Adquiere un bloqueo de scroll sobre document.body con conteo de referencias
 * para garantizar relevos limpios entre modales consecutivos.
 */
export function adquirirBloqueoScrollModal(doc = typeof document !== 'undefined' ? document : null) {
  if (!doc || !doc.body || !doc.body.style) {
    return () => {};
  }

  if (bloqueosActivos === 0) {
    overflowOriginal = doc.body.style.overflow || '';
    doc.body.style.overflow = 'hidden';
  }
  bloqueosActivos += 1;

  let liberado = false;
  return () => {
    if (liberado) return;
    liberado = true;
    bloqueosActivos = Math.max(0, bloqueosActivos - 1);
    if (bloqueosActivos === 0 && doc.body && doc.body.style) {
      doc.body.style.overflow = overflowOriginal;
      overflowOriginal = '';
    }
  };
}
