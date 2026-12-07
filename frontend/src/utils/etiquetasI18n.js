export function obtenerEtiquetaRol(rol, t) {
  const mapa = {
    deudor: 'rol.deudor',
    asesor_financiero: 'rol.asesorFinanciero',
    administrador: 'rol.administrador',
    auditor_gobernanza: 'rol.auditorGobernanza',
  };
  return t(mapa[rol] || 'rol.usuario');
}

export function obtenerEtiquetaAgenteIa(codigo, t) {
  const mapa = {
    AGENTE_1_EXTRACTOR: 'agente.extractor',
    AGENTE_2_AUDITOR_CONTRATOS: 'agente.auditorContratos',
    AGENTE_3_COMPARADOR: 'agente.comparador',
    AGENTE_4_ESTRATEGA: 'agente.estratega',
    AGENTE_5_CONSEJERO_RAG: 'agente.consejeroRag',
    AGENTE_6_SALUD_FINANCIERA: 'agente.saludFinanciera',
    AGENTE_7_REPORTES: 'agente.reportes',
    AGENTE_8_CUMPLIMIENTO: 'agente.cumplimiento',
  };
  return t(mapa[codigo] || 'agente.generico');
}

export function obtenerEtiquetaEstadoBitacora(estado, t) {
  const mapa = {
    exito: 'estadoBitacora.exito',
    degradado: 'estadoBitacora.degradado',
    respaldo_activo: 'estadoBitacora.degradado',
    fallback_determinista: 'estadoBitacora.degradado',
    error: 'estadoBitacora.error',
    error_controlado: 'estadoBitacora.error',
    rate_limit: 'estadoBitacora.rateLimit',
    timeout: 'estadoBitacora.rateLimit',
  };
  return t(mapa[estado] || 'estadoBitacora.registrado');
}

export function obtenerEtiquetaTipoConsentimiento(tipo, t) {
  const mapa = {
    terminos_privacidad: 'tipoConsentimiento.terminosPrivacidad',
    acompanamiento_asesor: 'tipoConsentimiento.acompanamientoAsesor',
  };
  return t(mapa[tipo] || 'tipoConsentimiento.generico');
}

export function obtenerEtiquetaEstadoBaja(estado, t) {
  const mapa = {
    completada: 'estadoBaja.completada',
    completada_sin_correo: 'estadoBaja.completadaSinCorreo',
    pendiente: 'estadoBaja.pendiente',
  };
  return t(mapa[estado] || 'estadoBaja.registrada');
}

export function obtenerEtiquetaEstadoAsesoria(estado, t) {
  const mapa = {
    abierto: 'estadoAsesoria.abierto',
    pendiente_asesor: 'estadoAsesoria.pendienteAsesor',
    en_revision: 'estadoAsesoria.enRevision',
    cerrado_asesor: 'estadoAsesoria.cerradoAsesor',
    revocado_usuario: 'estadoAsesoria.revocadoUsuario',
  };
  return t(mapa[estado] || 'estadoAsesoria.enSeguimiento');
}

export function obtenerEtiquetaEstadoCumplimiento(estado, t) {
  const norm = String(estado || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '_');
  const mapa = {
    con_observaciones_operativas: 'estadoCumplimiento.conObservaciones',
    conforme_sin_incidentes_criticos: 'estadoCumplimiento.conformeSinIncidentes',
    operativo_conforme: 'estadoCumplimiento.operativoConforme',
  };
  if (mapa[norm]) {
    return t(mapa[norm]);
  }
  return estado ? String(estado).replace(/_/g, ' ') : t('estadoCumplimiento.conforme');
}

export function obtenerEtiquetaParametro(clave, t) {
  const mapa = {
    variacion_cambiaria_alerta_pct: 'parametro.variacionCambiariaAlerta',
  };
  if (mapa[clave]) {
    return t(mapa[clave]);
  }
  return String(clave || '')
    .replace(/_/g, ' ')
    .replace(/^\w/, (c) => c.toUpperCase());
}

export function obtenerEtiquetaPeriodicidad(periodicidad, t) {
  const mapa = {
    semanal: 'periodicidad.semanal',
    quincenal: 'periodicidad.quincenal',
    mensual: 'periodicidad.mensual',
  };
  return t(mapa[periodicidad] || 'periodicidad.mensual');
}

export function obtenerEtiquetaMoneda(moneda, t) {
  return String(moneda || '').toUpperCase() === 'USD' ? t('moneda.usd') : t('moneda.crc');
}

export function obtenerEtiquetaTramoDti(tramo, t) {
  const mapa = {
    saludable: 'tramoDti.saludable',
    precaucion: 'tramoDti.precaucion',
    riesgo_alto: 'tramoDti.riesgoAlto',
    sobreendeudamiento_critico: 'tramoDti.critico',
  };
  return t(mapa[tramo] || 'tramoDti.precaucion');
}

const CODIGOS_POR_NUMERO_AGENTE = Object.freeze({
  1: 'AGENTE_1_EXTRACTOR',
  2: 'AGENTE_2_AUDITOR_CONTRATOS',
  3: 'AGENTE_3_COMPARADOR',
  4: 'AGENTE_4_ESTRATEGA',
  5: 'AGENTE_5_CONSEJERO_RAG',
  6: 'AGENTE_6_SALUD_FINANCIERA',
  7: 'AGENTE_7_REPORTES',
  8: 'AGENTE_8_CUMPLIMIENTO',
});

export function traducirResumenBitacora(resumen, t) {
  const texto = String(resumen ?? '').trim();
  if (!texto) return '';

  const matchBusqueda = texto.match(
    /^B[uú]squeda web ejecutada en (AGENTE_\d_[A-Z_]+)\s*\(herramientas=(\d+)\)$/i
  );
  if (matchBusqueda) {
    const cantidad = matchBusqueda[2];
    return t('auditoria.resumen.busquedaWeb')
      .replace('{agente}', obtenerEtiquetaAgenteIa(matchBusqueda[1], t))
      .replace('{n}', cantidad);
  }

  const matchEjecucion = texto.match(/^Ejecuci[oó]n exitosa de (AGENTE_\d_[A-Z_]+)$/i);
  if (matchEjecucion) {
    return t('auditoria.resumen.ejecucionExitosa').replace(
      '{agente}',
      obtenerEtiquetaAgenteIa(matchEjecucion[1], t)
    );
  }

  const matchExtraccion = texto.match(/^Extracci[oó]n visual exitosa de (AGENTE_\d_[A-Z_]+)$/i);
  if (matchExtraccion) {
    return t('auditoria.resumen.extraccionVisualExitosa').replace(
      '{agente}',
      obtenerEtiquetaAgenteIa(matchExtraccion[1], t)
    );
  }

  const matchRateLimit = texto.match(
    /^Fallo controlado\s*\(rate_limit[^)]*\)\s*en .*?(AGENTE_\d_[A-Z_]+)$/i
  );
  if (matchRateLimit) {
    return t('auditoria.resumen.limiteFrecuencia').replace(
      '{agente}',
      obtenerEtiquetaAgenteIa(matchRateLimit[1], t)
    );
  }

  const matchFallo = texto.match(
    /^Fallo controlado\s*(?:\([^)]*\))?\s*en .*?(AGENTE_\d_[A-Z_]+)$/i
  );
  if (matchFallo) {
    return t('auditoria.resumen.falloControlado').replace(
      '{agente}',
      obtenerEtiquetaAgenteIa(matchFallo[1], t)
    );
  }

  if (/^Degradaci[oó]n a catalogo_precios_referenciales en Agente 3$/i.test(texto)) {
    return t('auditoria.resumen.respaldoCatalogo');
  }

  if (/^Degradaci[oó]n controlada a ingreso manual en Agente 1$/i.test(texto)) {
    return t('auditoria.resumen.respaldoManual');
  }

  const matchPlantilla = texto.match(
    /^(?:Uso de )?plantilla(?: determinista)? de respaldo(?: aplicada)? en Agente (\d)$/i
  );
  if (matchPlantilla) {
    const codigo = CODIGOS_POR_NUMERO_AGENTE[Number(matchPlantilla[1])];
    return t('auditoria.resumen.plantillaRespaldo').replace(
      '{agente}',
      obtenerEtiquetaAgenteIa(codigo, t)
    );
  }

  if (/^Respaldo extractivo directo sobre fichas RAG en Agente 5$/i.test(texto)) {
    return t('auditoria.resumen.respaldoExtractivoRag');
  }

  if (/^Respuesta fail-closed en RAG:\s*0 fichas coincidentes$/i.test(texto)) {
    return t('auditoria.resumen.ragSinCoincidencias');
  }

  return texto.replace(/AGENTE_\d_[A-Z_]+/g, (codigo) => obtenerEtiquetaAgenteIa(codigo, t));
}
