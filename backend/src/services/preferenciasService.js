'use strict';

const { Op } = require('sequelize');
const {
  sequelize,
  Usuario,
  PreferenciaUsuario,
  DeudaActual,
  AnalisisCredito,
  CasoAsesoria,
  TipoCambio,
  BitacoraAgenteIa,
  SolicitudEliminacion,
  ConsentimientoLegal,
} = require('../models');
const { NotFoundError, ValidationError } = require('../utils/errors');
const { MAX_AVATAR_BYTES } = require('../middlewares/uploadMiddleware');

const POOLS_CONSEJOS_POR_ESTADO = Object.freeze({
  // Deudor (0..15)
  deudor_sin_perfil: Object.freeze([0, 1]),
  deudor_critico: Object.freeze([2, 3, 4]),
  deudor_riesgo_alto: Object.freeze([5, 6]),
  deudor_atencion: Object.freeze([7, 8]),
  deudor_cambiario: Object.freeze([9, 10]),
  deudor_sin_deudas: Object.freeze([11, 12]),
  deudor_saludable: Object.freeze([13, 14, 15]),
  // Asesor financiero (20..25)
  asesor_urgente: Object.freeze([20, 21]),
  asesor_pendientes: Object.freeze([22, 23]),
  asesor_al_dia: Object.freeze([24, 25]),
  // Administrador (40..45)
  admin_bccr_desactualizado: Object.freeze([40, 41]),
  admin_alerta_cambiaria: Object.freeze([42, 43]),
  admin_operacion_estable: Object.freeze([44, 45]),
  // Auditor de gobernanza (60..65)
  auditor_incidencias_ia: Object.freeze([60, 61]),
  auditor_bajas_recientes: Object.freeze([62, 63]),
  auditor_cumplimiento_estable: Object.freeze([64, 65]),
});

const ESTADOS_POR_ROL = Object.freeze({
  deudor: Object.freeze([
    'deudor_sin_perfil',
    'deudor_critico',
    'deudor_riesgo_alto',
    'deudor_atencion',
    'deudor_cambiario',
    'deudor_sin_deudas',
    'deudor_saludable',
  ]),
  asesor_financiero: Object.freeze([
    'asesor_urgente',
    'asesor_pendientes',
    'asesor_al_dia',
  ]),
  administrador: Object.freeze([
    'admin_bccr_desactualizado',
    'admin_alerta_cambiaria',
    'admin_operacion_estable',
  ]),
  auditor_gobernanza: Object.freeze([
    'auditor_incidencias_ia',
    'auditor_bajas_recientes',
    'auditor_cumplimiento_estable',
  ]),
});

const ESTADO_BASE_POR_ROL = Object.freeze({
  deudor: 'deudor_saludable',
  asesor_financiero: 'asesor_al_dia',
  administrador: 'admin_operacion_estable',
  auditor_gobernanza: 'auditor_cumplimiento_estable',
});

const INDICES_VALIDOS_POR_ROL = Object.freeze(
  Object.fromEntries(
    Object.entries(ESTADOS_POR_ROL).map(([rol, estados]) => [
      rol,
      new Set(estados.flatMap((estado) => POOLS_CONSEJOS_POR_ESTADO[estado] || [])),
    ])
  )
);

const TOTAL_CONSEJOS_DIARIOS = Object.values(POOLS_CONSEJOS_POR_ESTADO).reduce(
  (acc, pool) => acc + pool.length,
  0
);

const TOTAL_BIENVENIDAS_SOLON = 12;
const OFFSET_BIENVENIDA_POR_ROL = Object.freeze({
  deudor: 0,
  asesor_financiero: 3,
  administrador: 6,
  auditor_gobernanza: 9,
});

const HORAS_DESACTUALIZACION_BCCR = 72;
const UMBRAL_VARIACION_CAMBIARIA_PCT = 1;
const TIPO_CAMBIO_RESPALDO_COMPRA_USD = 505;
const TIPO_CAMBIO_RESPALDO_VENTA_USD = 510;
const DELTA_TC_EJEMPLO_CRC = 20;

function redondearNumero(valor, decimales = 2) {
  const num = Number(valor);
  if (!Number.isFinite(num)) return 0;
  return Number(num.toFixed(decimales));
}

function construirEjemploDatosRespaldo(rol) {
  const rolSeguro = normalizarRolContexto(rol);
  if (rolSeguro === 'asesor_financiero') {
    return { casos_pendientes: 0, casos_activos: 0, casos_totales: 0 };
  }
  if (rolSeguro === 'administrador') {
    return {
      venta_usd: null,
      compra_usd: null,
      usuarios_activos: 0,
      analisis_totales: 0,
    };
  }
  if (rolSeguro === 'auditor_gobernanza') {
    return {
      eventos_ia: 0,
      consentimientos_activos: 0,
      solicitudes_baja: 0,
    };
  }
  return {
    moneda: 'CRC',
    tiene_perfil_financiero: false,
    ingreso_neto: null,
    gastos_esenciales: 0,
    cuotas_vigentes: 0,
    limite_saludable_25: null,
    margen_seguro_25: null,
    exceso_sobre_25: null,
    excedente_libre: null,
    porcentaje_comprometido: null,
    deudas_activas_count: 0,
    cuotas_otra_moneda: 0,
    otra_moneda: 'USD',
    impacto_subida_tc_20: 0,
  };
}

const PREFERENCIAS_DEFAULT = Object.freeze({
  tema: 'dark',
  tamano_fuente: 'normal',
  daltonismo: 'ninguno',
  idioma: 'es',
  cursor_interactivo: true,
  fondo_animado: true,
  efecto_spotlight: true,
  animaciones_interfaz: true,
  densidad_interfaz: 'comoda',
  mostrar_consejo_diario: true,
});

const CAMPOS_PREFERENCIAS = [
  'tema',
  'tamano_fuente',
  'daltonismo',
  'idioma',
  'cursor_interactivo',
  'fondo_animado',
  'efecto_spotlight',
  'animaciones_interfaz',
  'densidad_interfaz',
  'mostrar_consejo_diario',
];

function normalizarRolContexto(rol) {
  return Object.prototype.hasOwnProperty.call(ESTADO_BASE_POR_ROL, rol) ? rol : 'deudor';
}

function esIndiceValidoParaRol(indice, rol) {
  if (indice === null || indice === undefined || !Number.isInteger(Number(indice))) {
    return false;
  }
  const rolSeguro = normalizarRolContexto(rol);
  return INDICES_VALIDOS_POR_ROL[rolSeguro].has(Number(indice));
}

function obtenerFechaHoyCostaRica(fecha = new Date()) {
  const fechaObj = fecha instanceof Date ? fecha : new Date(fecha);
  const segura = Number.isNaN(fechaObj.getTime()) ? new Date() : fechaObj;
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Costa_Rica',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(segura);
}

function normalizarFechaDateOnly(valor) {
  if (!valor) return null;
  if (typeof valor === 'string') {
    const match = valor.trim().match(/^(\d{4}-\d{2}-\d{2})/);
    return match ? match[1] : null;
  }
  if (valor instanceof Date && !Number.isNaN(valor.getTime())) {
    return valor.toISOString().slice(0, 10);
  }
  return null;
}

function calcularDiasDesdeEpoca(fechaIso) {
  const match = String(fechaIso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return 0;
  const anio = Number(match[1]);
  const mes = Number(match[2]);
  const dia = Number(match[3]);
  return Math.floor(Date.UTC(anio, mes - 1, dia) / 86400000);
}

function calcularIndiceBienvenida(usuarioId, rol = 'deudor') {
  const rolSeguro = normalizarRolContexto(rol);
  const offsetRol = OFFSET_BIENVENIDA_POR_ROL[rolSeguro] ?? 0;
  const tieneIdEntero =
    usuarioId !== null &&
    usuarioId !== undefined &&
    Number.isInteger(Number(usuarioId)) &&
    Number(usuarioId) >= 0;
  const idNormalizado = tieneIdEntero ? Number(usuarioId) : 1;
  const desplazamiento = (idNormalizado - 1) * 5 + offsetRol;
  return ((desplazamiento % TOTAL_BIENVENIDAS_SOLON) + TOTAL_BIENVENIDAS_SOLON) % TOTAL_BIENVENIDAS_SOLON;
}

async function resolverUsuarioParaContexto(usuarioOId) {
  if (!usuarioOId) return null;
  if (typeof usuarioOId === 'object' && usuarioOId.id && usuarioOId.rol) {
    return usuarioOId;
  }
  const idNumerico = typeof usuarioOId === 'object' ? usuarioOId.id : usuarioOId;
  if (!idNumerico) return null;
  return Usuario.findByPk(idNumerico, {
    attributes: ['id', 'rol', 'moneda_preferida', 'ingreso_neto_mensual', 'gastos_fijos_mensuales'],
  });
}

async function evaluarContextoDeudor(usuario) {
  const monedaPreferida = usuario.moneda_preferida === 'USD' ? 'USD' : 'CRC';
  const otraMoneda = monedaPreferida === 'USD' ? 'CRC' : 'USD';
  const gastosBase = redondearNumero(Math.max(0, Number(usuario.gastos_fijos_mensuales || 0)), 2);
  const ingreso = Number(usuario.ingreso_neto_mensual);

  if (!Number.isFinite(ingreso) || ingreso <= 0) {
    return {
      rol_contexto: 'deudor',
      estado_contexto: 'deudor_sin_perfil',
      ejemplo_datos: {
        moneda: monedaPreferida,
        tiene_perfil_financiero: false,
        ingreso_neto: null,
        gastos_esenciales: gastosBase,
        cuotas_vigentes: 0,
        limite_saludable_25: null,
        margen_seguro_25: null,
        exceso_sobre_25: null,
        excedente_libre: null,
        porcentaje_comprometido: null,
        deudas_activas_count: 0,
        cuotas_otra_moneda: 0,
        otra_moneda: otraMoneda,
        impacto_subida_tc_20: 0,
      },
    };
  }

  const [deudasActivas, analisisRecientes, ultimoTipoCambio] = await Promise.all([
    DeudaActual.findAll({
      where: { usuario_id: usuario.id, activa: true, archivada: false },
      attributes: ['cuota_mensual', 'moneda'],
    }),
    AnalisisCredito.findAll({
      where: { usuario_id: usuario.id },
      order: [['created_at', 'DESC']],
      limit: 3,
      attributes: ['dti_porcentaje', 'moneda', 'deficit_flujo'],
    }),
    TipoCambio.findOne({
      order: [['fecha', 'DESC']],
      attributes: ['compra_usd', 'venta_usd'],
    }),
  ]);

  const compraUsd =
    ultimoTipoCambio && Number(ultimoTipoCambio.compra_usd) > 0
      ? Number(ultimoTipoCambio.compra_usd)
      : TIPO_CAMBIO_RESPALDO_COMPRA_USD;
  const ventaUsd =
    ultimoTipoCambio && Number(ultimoTipoCambio.venta_usd) > 0
      ? Number(ultimoTipoCambio.venta_usd)
      : TIPO_CAMBIO_RESPALDO_VENTA_USD;

  let cuotasEnMonedaBase = 0;
  let cuotasOtraMoneda = 0;
  let tieneDescalceCambiario = false;

  for (const deuda of deudasActivas) {
    const cuota = Number(deuda.cuota_mensual || 0);
    const monedaDeuda = deuda.moneda === 'USD' ? 'USD' : 'CRC';
    if (monedaDeuda !== monedaPreferida) {
      tieneDescalceCambiario = true;
    }
    if (cuota > 0) {
      if (monedaDeuda === monedaPreferida) {
        cuotasEnMonedaBase += cuota;
      } else {
        cuotasOtraMoneda += cuota;
        if (monedaPreferida === 'CRC' && monedaDeuda === 'USD') {
          cuotasEnMonedaBase += cuota * ventaUsd;
        } else {
          cuotasEnMonedaBase += cuota / compraUsd;
        }
      }
    }
  }

  for (const analisis of analisisRecientes) {
    const monedaAnalisis = analisis.moneda === 'USD' ? 'USD' : 'CRC';
    if (monedaAnalisis !== monedaPreferida) {
      tieneDescalceCambiario = true;
    }
  }

  const ingresoRedondeado = redondearNumero(ingreso, 2);
  const cuotasVigentes = redondearNumero(cuotasEnMonedaBase, 2);
  const limiteSaludable25 = redondearNumero(ingresoRedondeado * 0.25, 2);
  const margenSeguro25 = redondearNumero(Math.max(0, limiteSaludable25 - cuotasVigentes), 2);
  const excesoSobre25 = redondearNumero(Math.max(0, cuotasVigentes - limiteSaludable25), 2);
  const excedenteLibre = redondearNumero(ingresoRedondeado - gastosBase - cuotasVigentes, 2);
  const porcentajeComprometido = redondearNumero((cuotasEnMonedaBase / ingreso) * 100, 1);
  const cuotasOtraRedondeada = redondearNumero(cuotasOtraMoneda, 2);
  const impactoSubidaTc20 =
    monedaPreferida === 'CRC' && cuotasOtraRedondeada > 0
      ? redondearNumero(cuotasOtraRedondeada * DELTA_TC_EJEMPLO_CRC, 2)
      : 0;

  const ejemploDatos = {
    moneda: monedaPreferida,
    tiene_perfil_financiero: true,
    ingreso_neto: ingresoRedondeado,
    gastos_esenciales: gastosBase,
    cuotas_vigentes: cuotasVigentes,
    limite_saludable_25: limiteSaludable25,
    margen_seguro_25: margenSeguro25,
    exceso_sobre_25: excesoSobre25,
    excedente_libre: excedenteLibre,
    porcentaje_comprometido: porcentajeComprometido,
    deudas_activas_count: deudasActivas.length,
    cuotas_otra_moneda: cuotasOtraRedondeada,
    otra_moneda: otraMoneda,
    impacto_subida_tc_20: impactoSubidaTc20,
  };

  const ultimoAnalisis = analisisRecientes[0] || null;
  const dtiUltimoAnalisis =
    ultimoAnalisis &&
    ultimoAnalisis.dti_porcentaje !== null &&
    ultimoAnalisis.dti_porcentaje !== undefined
      ? Number(ultimoAnalisis.dti_porcentaje)
      : 0;
  const dtiDeudasPct = (cuotasEnMonedaBase / ingreso) * 100;
  const cargaEfectiva = Math.max(dtiDeudasPct, dtiUltimoAnalisis);
  const excedeIngreso = cuotasEnMonedaBase + gastosBase > ingreso;

  if (
    dtiUltimoAnalisis >= 50 ||
    dtiDeudasPct >= 50 ||
    excedeIngreso ||
    Boolean(ultimoAnalisis?.deficit_flujo)
  ) {
    return {
      rol_contexto: 'deudor',
      estado_contexto: 'deudor_critico',
      ejemplo_datos: ejemploDatos,
    };
  }
  if (cargaEfectiva >= 35) {
    return {
      rol_contexto: 'deudor',
      estado_contexto: 'deudor_riesgo_alto',
      ejemplo_datos: ejemploDatos,
    };
  }
  if (cargaEfectiva >= 25) {
    return {
      rol_contexto: 'deudor',
      estado_contexto: 'deudor_atencion',
      ejemplo_datos: ejemploDatos,
    };
  }
  if (tieneDescalceCambiario) {
    return {
      rol_contexto: 'deudor',
      estado_contexto: 'deudor_cambiario',
      ejemplo_datos: ejemploDatos,
    };
  }
  if (deudasActivas.length === 0) {
    return {
      rol_contexto: 'deudor',
      estado_contexto: 'deudor_sin_deudas',
      ejemplo_datos: ejemploDatos,
    };
  }
  return {
    rol_contexto: 'deudor',
    estado_contexto: 'deudor_saludable',
    ejemplo_datos: ejemploDatos,
  };
}

async function evaluarContextoAsesor() {
  const [casosActivos, casosTotales] = await Promise.all([
    CasoAsesoria.findAll({
      where: {
        estado: { [Op.in]: ['abierto', 'en_revision'] },
      },
      include: [
        {
          model: AnalisisCredito,
          as: 'analisis',
          attributes: ['dti_porcentaje'],
        },
      ],
      attributes: ['id', 'estado'],
    }),
    CasoAsesoria.count(),
  ]);

  const ejemploDatos = {
    casos_pendientes: casosActivos.filter((c) => c.estado === 'abierto').length,
    casos_activos: casosActivos.length,
    casos_totales: Number(casosTotales || 0),
  };

  const hayUrgente = casosActivos.some(
    (caso) => Number(caso.analisis?.dti_porcentaje || 0) >= 35
  );
  if (hayUrgente) {
    return {
      rol_contexto: 'asesor_financiero',
      estado_contexto: 'asesor_urgente',
      ejemplo_datos: ejemploDatos,
    };
  }
  if (casosActivos.length > 0) {
    return {
      rol_contexto: 'asesor_financiero',
      estado_contexto: 'asesor_pendientes',
      ejemplo_datos: ejemploDatos,
    };
  }
  return {
    rol_contexto: 'asesor_financiero',
    estado_contexto: 'asesor_al_dia',
    ejemplo_datos: ejemploDatos,
  };
}

async function evaluarContextoAdministrador() {
  const [ultimos, usuariosActivos, analisisTotales] = await Promise.all([
    TipoCambio.findAll({
      order: [['fecha', 'DESC']],
      limit: 2,
      attributes: ['fecha', 'compra_usd', 'venta_usd', 'updated_at', 'created_at'],
    }),
    Usuario.count(),
    AnalisisCredito.count(),
  ]);

  const tcActual = ultimos && ultimos.length > 0 ? ultimos[0] : null;
  const ventaUsd =
    tcActual && tcActual.venta_usd !== undefined && tcActual.venta_usd !== null
      ? redondearNumero(tcActual.venta_usd, 2)
      : null;
  const compraUsd =
    tcActual && tcActual.compra_usd !== undefined && tcActual.compra_usd !== null
      ? redondearNumero(tcActual.compra_usd, 2)
      : null;

  const ejemploDatos = {
    venta_usd: ventaUsd,
    compra_usd: compraUsd,
    usuarios_activos: Number(usuariosActivos || 0),
    analisis_totales: Number(analisisTotales || 0),
  };

  if (!tcActual) {
    return {
      rol_contexto: 'administrador',
      estado_contexto: 'admin_bccr_desactualizado',
      ejemplo_datos: ejemploDatos,
    };
  }

  const fechaReciente = normalizarFechaDateOnly(tcActual.fecha);
  const fechaHoyCr = obtenerFechaHoyCostaRica();
  const diasDiferencia = calcularDiasDesdeEpoca(fechaHoyCr) - calcularDiasDesdeEpoca(fechaReciente);
  if (!fechaReciente || diasDiferencia * 24 > HORAS_DESACTUALIZACION_BCCR) {
    return {
      rol_contexto: 'administrador',
      estado_contexto: 'admin_bccr_desactualizado',
      ejemplo_datos: ejemploDatos,
    };
  }

  if (ultimos.length >= 2) {
    const ventaActual = Number(ultimos[0].venta_usd);
    const ventaPrevia = Number(ultimos[1].venta_usd);
    if (ventaActual > 0 && ventaPrevia > 0) {
      const variacionPct = (Math.abs(ventaActual - ventaPrevia) / ventaPrevia) * 100;
      if (variacionPct >= UMBRAL_VARIACION_CAMBIARIA_PCT) {
        return {
          rol_contexto: 'administrador',
          estado_contexto: 'admin_alerta_cambiaria',
          ejemplo_datos: ejemploDatos,
        };
      }
    }
  }

  return {
    rol_contexto: 'administrador',
    estado_contexto: 'admin_operacion_estable',
    ejemplo_datos: ejemploDatos,
  };
}

async function evaluarContextoAuditor() {
  const hace7Dias = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const [
    incidenciasIa,
    bajasRecientes,
    revocacionesRecientes,
    eventosIa,
    consentimientosActivos,
    solicitudesBaja,
  ] = await Promise.all([
    BitacoraAgenteIa.count({
      where: {
        estado: { [Op.in]: ['error', 'degradado'] },
        created_at: { [Op.gte]: hace7Dias },
      },
    }),
    SolicitudEliminacion.count({
      where: {
        ejecutada_en: { [Op.gte]: hace7Dias },
      },
    }),
    ConsentimientoLegal.count({
      where: {
        revocado_en: { [Op.gte]: hace7Dias },
      },
    }),
    BitacoraAgenteIa.count(),
    ConsentimientoLegal.count({
      where: {
        otorgado: true,
        revocado_en: null,
      },
    }),
    SolicitudEliminacion.count(),
  ]);

  const ejemploDatos = {
    eventos_ia: Number(eventosIa || 0),
    consentimientos_activos: Number(consentimientosActivos || 0),
    solicitudes_baja: Number(solicitudesBaja || 0),
  };

  if (incidenciasIa > 0) {
    return {
      rol_contexto: 'auditor_gobernanza',
      estado_contexto: 'auditor_incidencias_ia',
      ejemplo_datos: ejemploDatos,
    };
  }
  if (bajasRecientes > 0 || revocacionesRecientes > 0) {
    return {
      rol_contexto: 'auditor_gobernanza',
      estado_contexto: 'auditor_bajas_recientes',
      ejemplo_datos: ejemploDatos,
    };
  }
  return {
    rol_contexto: 'auditor_gobernanza',
    estado_contexto: 'auditor_cumplimiento_estable',
    ejemplo_datos: ejemploDatos,
  };
}

async function evaluarContextoConsejoUsuario(usuarioOId) {
  const rolRespaldo = normalizarRolContexto(
    typeof usuarioOId === 'object' ? usuarioOId?.rol : 'deudor'
  );
  try {
    const usuario = await resolverUsuarioParaContexto(usuarioOId);
    if (!usuario) {
      return {
        rol_contexto: rolRespaldo,
        estado_contexto: ESTADO_BASE_POR_ROL[rolRespaldo],
        ejemplo_datos: construirEjemploDatosRespaldo(rolRespaldo),
      };
    }

    const rol = normalizarRolContexto(usuario.rol);
    if (rol === 'asesor_financiero') {
      return await evaluarContextoAsesor();
    }
    if (rol === 'administrador') {
      return await evaluarContextoAdministrador();
    }
    if (rol === 'auditor_gobernanza') {
      return await evaluarContextoAuditor();
    }
    return await evaluarContextoDeudor(usuario);
  } catch {
    return {
      rol_contexto: rolRespaldo,
      estado_contexto: ESTADO_BASE_POR_ROL[rolRespaldo],
      ejemplo_datos: construirEjemploDatosRespaldo(rolRespaldo),
    };
  }
}

function calcularEstadoConsejoDiario(
  preferencia,
  fechaHoyCr = obtenerFechaHoyCostaRica(),
  contexto = null
) {
  const rolContexto = normalizarRolContexto(contexto?.rol_contexto || 'deudor');
  const estadoSolicitado = contexto?.estado_contexto;
  const estadoContexto =
    estadoSolicitado && Object.prototype.hasOwnProperty.call(POOLS_CONSEJOS_POR_ESTADO, estadoSolicitado)
      ? estadoSolicitado
      : ESTADO_BASE_POR_ROL[rolContexto];

  const pool =
    POOLS_CONSEJOS_POR_ESTADO[estadoContexto] ||
    POOLS_CONSEJOS_POR_ESTADO[ESTADO_BASE_POR_ROL[rolContexto]];

  const mostrarActivo =
    typeof preferencia?.mostrar_consejo_diario === 'boolean'
      ? preferencia.mostrar_consejo_diario
      : PREFERENCIAS_DEFAULT.mostrar_consejo_diario;

  const ultimaFecha = normalizarFechaDateOnly(preferencia?.ultimo_consejo_fecha);
  const yaVistoHoy = Boolean(ultimaFecha && ultimaFecha === fechaHoyCr);
  const esBienvenida = !ultimaFecha;
  const bienvenidaIndice = calcularIndiceBienvenida(preferencia?.usuario_id, rolContexto);

  const rawIndice = preferencia?.ultimo_consejo_indice;
  const tieneUltimoIndice =
    rawIndice !== null && rawIndice !== undefined && Number.isInteger(Number(rawIndice));
  const ultimoIndice = tieneUltimoIndice ? Number(rawIndice) : null;

  let indice;
  if (yaVistoHoy && ultimoIndice !== null && pool.includes(ultimoIndice)) {
    indice = ultimoIndice;
  } else {
    const dias = calcularDiasDesdeEpoca(fechaHoyCr);
    const usuarioIdNum = Number.isInteger(Number(preferencia?.usuario_id))
      ? Math.abs(Number(preferencia.usuario_id))
      : 0;
    const posicionBase = ((dias + usuarioIdNum) % pool.length + pool.length) % pool.length;
    indice = pool[posicionBase];
    if (pool.length >= 2 && ultimoIndice !== null && indice === ultimoIndice) {
      indice = pool[(posicionBase + 1) % pool.length];
    }
  }

  const estado = {
    mostrar_hoy: Boolean(mostrarActivo && !yaVistoHoy),
    ya_visto_hoy: yaVistoHoy,
    es_bienvenida: esBienvenida,
    bienvenida_indice: bienvenidaIndice,
    fecha_hoy: fechaHoyCr,
    indice,
    rol_contexto: rolContexto,
    estado_contexto: estadoContexto,
  };

  if (contexto && Object.prototype.hasOwnProperty.call(contexto, 'ejemplo_datos')) {
    estado.ejemplo_datos = contexto.ejemplo_datos;
  }

  return estado;
}

function serializarPreferencias(registro, usuarioId = null, contexto = null) {
  const plano = registro
    ? typeof registro.get === 'function'
      ? registro.get({ plain: true })
      : registro
    : null;
  const baseConsejo = plano
    ? {
        ...plano,
        usuario_id: plano.usuario_id ?? usuarioId,
      }
    : {
        usuario_id: usuarioId,
        mostrar_consejo_diario: PREFERENCIAS_DEFAULT.mostrar_consejo_diario,
        ultimo_consejo_fecha: null,
        ultimo_consejo_indice: null,
      };
  const consejoDiario = calcularEstadoConsejoDiario(
    baseConsejo,
    obtenerFechaHoyCostaRica(),
    contexto
  );

  if (!registro) {
    return {
      ...PREFERENCIAS_DEFAULT,
      consejo_diario: consejoDiario,
    };
  }
  return {
    tema: registro.tema ?? PREFERENCIAS_DEFAULT.tema,
    tamano_fuente: registro.tamano_fuente ?? PREFERENCIAS_DEFAULT.tamano_fuente,
    daltonismo: registro.daltonismo ?? PREFERENCIAS_DEFAULT.daltonismo,
    idioma: registro.idioma ?? PREFERENCIAS_DEFAULT.idioma,
    cursor_interactivo:
      typeof registro.cursor_interactivo === 'boolean'
        ? registro.cursor_interactivo
        : PREFERENCIAS_DEFAULT.cursor_interactivo,
    fondo_animado:
      typeof registro.fondo_animado === 'boolean'
        ? registro.fondo_animado
        : PREFERENCIAS_DEFAULT.fondo_animado,
    efecto_spotlight:
      typeof registro.efecto_spotlight === 'boolean'
        ? registro.efecto_spotlight
        : PREFERENCIAS_DEFAULT.efecto_spotlight,
    animaciones_interfaz:
      typeof registro.animaciones_interfaz === 'boolean'
        ? registro.animaciones_interfaz
        : PREFERENCIAS_DEFAULT.animaciones_interfaz,
    densidad_interfaz: registro.densidad_interfaz ?? PREFERENCIAS_DEFAULT.densidad_interfaz,
    mostrar_consejo_diario:
      typeof registro.mostrar_consejo_diario === 'boolean'
        ? registro.mostrar_consejo_diario
        : PREFERENCIAS_DEFAULT.mostrar_consejo_diario,
    consejo_diario: consejoDiario,
  };
}

function construirAvatarDataUrl(registro) {
  if (!registro || !registro.avatar_mime || !registro.avatar_base64) {
    return null;
  }
  return `data:${registro.avatar_mime};base64,${registro.avatar_base64}`;
}

function serializarPerfilBasico(usuario) {
  return {
    id: usuario.id,
    nombre_completo: usuario.nombre,
    correo: usuario.email,
    rol: usuario.rol,
    creado_en: usuario.created_at || null,
  };
}

async function obtenerPreferenciasYAvatar(usuarioOId) {
  const usuarioId = typeof usuarioOId === 'object' ? usuarioOId?.id : usuarioOId;
  const [registro, contexto] = await Promise.all([
    PreferenciaUsuario.findOne({ where: { usuario_id: usuarioId } }),
    evaluarContextoConsejoUsuario(usuarioOId),
  ]);
  return {
    preferencias: serializarPreferencias(registro, usuarioId, contexto),
    avatar_data_url: construirAvatarDataUrl(registro),
  };
}

async function obtenerPerfilYPreferencias(usuario) {
  const estado = await obtenerPreferenciasYAvatar(usuario);
  return {
    perfil: serializarPerfilBasico(usuario),
    preferencias: estado.preferencias,
    avatar_data_url: estado.avatar_data_url,
  };
}

async function actualizarPerfilBasico(usuarioId, { nombre_completo }) {
  const usuario = await Usuario.findByPk(usuarioId);
  if (!usuario) {
    throw new NotFoundError('Usuario no encontrado.', 'USUARIO_NO_ENCONTRADO');
  }

  usuario.nombre = nombre_completo.trim();
  await usuario.save();

  return {
    perfil: serializarPerfilBasico(usuario),
  };
}

async function actualizarPreferencias(usuarioId, cambios) {
  const camposActualizar = {};
  for (const campo of CAMPOS_PREFERENCIAS) {
    if (Object.prototype.hasOwnProperty.call(cambios, campo) && cambios[campo] !== undefined) {
      camposActualizar[campo] = cambios[campo];
    }
  }

  const [registroActualizado, contexto] = await Promise.all([
    sequelize.transaction(async (transaction) => {
      const [registro] = await PreferenciaUsuario.findOrCreate({
        where: { usuario_id: usuarioId },
        defaults: {
          usuario_id: usuarioId,
          ...PREFERENCIAS_DEFAULT,
        },
        transaction,
      });

      if (Object.keys(camposActualizar).length > 0) {
        await registro.update(camposActualizar, { transaction });
      }

      return registro;
    }),
    evaluarContextoConsejoUsuario(usuarioId),
  ]);

  return {
    preferencias: serializarPreferencias(registroActualizado, usuarioId, contexto),
    avatar_data_url: construirAvatarDataUrl(registroActualizado),
  };
}

async function marcarConsejoDiarioVisto(usuarioId, { indice } = {}) {
  const fechaHoyCr = obtenerFechaHoyCostaRica();
  const contexto = await evaluarContextoConsejoUsuario(usuarioId);

  const registroActualizado = await sequelize.transaction(async (transaction) => {
    const [registro] = await PreferenciaUsuario.findOrCreate({
      where: { usuario_id: usuarioId },
      defaults: {
        usuario_id: usuarioId,
        ...PREFERENCIAS_DEFAULT,
      },
      transaction,
    });

    const estadoPrevio = calcularEstadoConsejoDiario(registro, fechaHoyCr, contexto);
    const indiceValidoParaRol = esIndiceValidoParaRol(indice, contexto.rol_contexto);
    const indiceFinal = indiceValidoParaRol ? Number(indice) : estadoPrevio.indice;

    await registro.update(
      {
        ultimo_consejo_fecha: fechaHoyCr,
        ultimo_consejo_indice: indiceFinal,
      },
      { transaction }
    );

    return registro;
  });

  const preferencias = serializarPreferencias(registroActualizado, usuarioId, contexto);
  return {
    preferencias,
    avatar_data_url: construirAvatarDataUrl(registroActualizado),
    consejo_diario: preferencias.consejo_diario,
  };
}

async function actualizarAvatar(usuarioId, buffer, mimeReal) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new ValidationError('Debe adjuntar una imagen valida.', 'AVATAR_REQUERIDO');
  }
  if (buffer.length > MAX_AVATAR_BYTES) {
    throw new ValidationError('La imagen supera el limite maximo de 512 KB.', 'AVATAR_MUY_GRANDE');
  }

  const base64 = buffer.toString('base64');

  const registroActualizado = await sequelize.transaction(async (transaction) => {
    const [registro] = await PreferenciaUsuario.findOrCreate({
      where: { usuario_id: usuarioId },
      defaults: {
        usuario_id: usuarioId,
        ...PREFERENCIAS_DEFAULT,
      },
      transaction,
    });

    await registro.update(
      {
        avatar_mime: mimeReal,
        avatar_base64: base64,
      },
      { transaction }
    );

    return registro;
  });

  return {
    avatar_data_url: construirAvatarDataUrl(registroActualizado),
  };
}

async function eliminarAvatar(usuarioId) {
  const registro = await PreferenciaUsuario.findOne({
    where: { usuario_id: usuarioId },
  });

  if (registro) {
    await registro.update({
      avatar_mime: null,
      avatar_base64: null,
    });
  }

  return {
    avatar_data_url: null,
  };
}

module.exports = {
  POOLS_CONSEJOS_POR_ESTADO,
  ESTADOS_POR_ROL,
  ESTADO_BASE_POR_ROL,
  INDICES_VALIDOS_POR_ROL,
  TOTAL_CONSEJOS_DIARIOS,
  TOTAL_BIENVENIDAS_SOLON,
  PREFERENCIAS_DEFAULT,
  esIndiceValidoParaRol,
  obtenerFechaHoyCostaRica,
  calcularIndiceBienvenida,
  evaluarContextoConsejoUsuario,
  calcularEstadoConsejoDiario,
  serializarPreferencias,
  construirAvatarDataUrl,
  serializarPerfilBasico,
  obtenerPreferenciasYAvatar,
  obtenerPerfilYPreferencias,
  actualizarPerfilBasico,
  actualizarPreferencias,
  marcarConsejoDiarioVisto,
  actualizarAvatar,
  eliminarAvatar,
};
