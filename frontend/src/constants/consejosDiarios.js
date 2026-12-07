function crearEntradaConsejo(indice, rol, estado, categoria) {
  const num = String(indice).padStart(2, '0');
  return Object.freeze({
    indice,
    rol,
    estado,
    categoria,
    claveTitulo: `consejoDiario.items.${num}.titulo`,
    claveMensaje: `consejoDiario.items.${num}.mensaje`,
    claveAccion: `consejoDiario.items.${num}.accion`,
    claveContexto: `consejoDiario.contextos.${estado}`,
  });
}

export const CONSEJOS_DIARIOS = Object.freeze([
  // Deudor (0..15)
  crearEntradaConsejo(0, 'deudor', 'deudor_sin_perfil', 'solon'),
  crearEntradaConsejo(1, 'deudor', 'deudor_sin_perfil', 'presupuesto'),
  crearEntradaConsejo(2, 'deudor', 'deudor_critico', 'rescate'),
  crearEntradaConsejo(3, 'deudor', 'deudor_critico', 'rescate'),
  crearEntradaConsejo(4, 'deudor', 'deudor_critico', 'rescate'),
  crearEntradaConsejo(5, 'deudor', 'deudor_riesgo_alto', 'credito'),
  crearEntradaConsejo(6, 'deudor', 'deudor_riesgo_alto', 'presupuesto'),
  crearEntradaConsejo(7, 'deudor', 'deudor_atencion', 'credito'),
  crearEntradaConsejo(8, 'deudor', 'deudor_atencion', 'credito'),
  crearEntradaConsejo(9, 'deudor', 'deudor_cambiario', 'credito'),
  crearEntradaConsejo(10, 'deudor', 'deudor_cambiario', 'presupuesto'),
  crearEntradaConsejo(11, 'deudor', 'deudor_sin_deudas', 'presupuesto'),
  crearEntradaConsejo(12, 'deudor', 'deudor_sin_deudas', 'solon'),
  crearEntradaConsejo(13, 'deudor', 'deudor_saludable', 'credito'),
  crearEntradaConsejo(14, 'deudor', 'deudor_saludable', 'solon'),
  crearEntradaConsejo(15, 'deudor', 'deudor_saludable', 'presupuesto'),
  // Asesor financiero (20..25)
  crearEntradaConsejo(20, 'asesor_financiero', 'asesor_urgente', 'rescate'),
  crearEntradaConsejo(21, 'asesor_financiero', 'asesor_urgente', 'asesoria'),
  crearEntradaConsejo(22, 'asesor_financiero', 'asesor_pendientes', 'asesoria'),
  crearEntradaConsejo(23, 'asesor_financiero', 'asesor_pendientes', 'credito'),
  crearEntradaConsejo(24, 'asesor_financiero', 'asesor_al_dia', 'asesoria'),
  crearEntradaConsejo(25, 'asesor_financiero', 'asesor_al_dia', 'solon'),
  // Administrador (40..45)
  crearEntradaConsejo(40, 'administrador', 'admin_bccr_desactualizado', 'operacion'),
  crearEntradaConsejo(41, 'administrador', 'admin_bccr_desactualizado', 'rescate'),
  crearEntradaConsejo(42, 'administrador', 'admin_alerta_cambiaria', 'operacion'),
  crearEntradaConsejo(43, 'administrador', 'admin_alerta_cambiaria', 'credito'),
  crearEntradaConsejo(44, 'administrador', 'admin_operacion_estable', 'operacion'),
  crearEntradaConsejo(45, 'administrador', 'admin_operacion_estable', 'solon'),
  // Auditor de gobernanza (60..65)
  crearEntradaConsejo(60, 'auditor_gobernanza', 'auditor_incidencias_ia', 'gobernanza'),
  crearEntradaConsejo(61, 'auditor_gobernanza', 'auditor_incidencias_ia', 'rescate'),
  crearEntradaConsejo(62, 'auditor_gobernanza', 'auditor_bajas_recientes', 'gobernanza'),
  crearEntradaConsejo(63, 'auditor_gobernanza', 'auditor_bajas_recientes', 'gobernanza'),
  crearEntradaConsejo(64, 'auditor_gobernanza', 'auditor_cumplimiento_estable', 'gobernanza'),
  crearEntradaConsejo(65, 'auditor_gobernanza', 'auditor_cumplimiento_estable', 'solon'),
]);

export const TOTAL_CONSEJOS_DIARIOS = CONSEJOS_DIARIOS.length;

export const CONSEJOS_DIARIOS_MAPA = Object.freeze(
  Object.fromEntries(CONSEJOS_DIARIOS.map((item) => [item.indice, item]))
);

export const INDICE_RESPALDO_POR_ROL = Object.freeze({
  deudor: 0,
  asesor_financiero: 24,
  administrador: 44,
  auditor_gobernanza: 64,
});

export function obtenerConsejoDiarioPorIndice(indice, rol = 'deudor') {
  const rolSeguro = Object.prototype.hasOwnProperty.call(INDICE_RESPALDO_POR_ROL, rol)
    ? rol
    : 'deudor';

  const tieneIndiceValido =
    indice !== null &&
    indice !== undefined &&
    Number.isInteger(Number(indice));

  if (tieneIndiceValido) {
    const candidato = CONSEJOS_DIARIOS_MAPA[Number(indice)];
    if (candidato && (!rol || candidato.rol === rolSeguro)) {
      return candidato;
    }
  }

  const indiceRespaldo = INDICE_RESPALDO_POR_ROL[rolSeguro];
  return CONSEJOS_DIARIOS_MAPA[indiceRespaldo] || CONSEJOS_DIARIOS[0];
}

export const TOTAL_BIENVENIDAS_SOLON = 12;

export const BIENVENIDAS_SOLON = Object.freeze(
  Array.from({ length: TOTAL_BIENVENIDAS_SOLON }, (_, indice) => {
    const num = String(indice).padStart(2, '0');
    return Object.freeze({
      indice,
      claveTitulo: `consejoDiario.bienvenida.variantes.${num}.titulo`,
      claveCita: `consejoDiario.bienvenida.variantes.${num}.cita`,
      claveDescripcion: `consejoDiario.bienvenida.variantes.${num}.descripcion`,
    });
  })
);

export function obtenerBienvenidaPorIndice(indice) {
  const tieneIndiceValido =
    indice !== null &&
    indice !== undefined &&
    Number.isInteger(Number(indice));

  if (tieneIndiceValido) {
    const normalizado =
      ((Number(indice) % TOTAL_BIENVENIDAS_SOLON) + TOTAL_BIENVENIDAS_SOLON) %
      TOTAL_BIENVENIDAS_SOLON;
    return BIENVENIDAS_SOLON[normalizado] || BIENVENIDAS_SOLON[0];
  }

  return BIENVENIDAS_SOLON[0];
}
