'use strict';

const {
  sequelize,
  AnalisisCredito,
  ComparacionPrecio,
  DeudaActual,
  SimulacionAmortizacion,
  Usuario,
} = require('../models');
const { NotFoundError, ValidationError } = require('../utils/errors');
const motorFinancieroService = require('./motorFinancieroService');
const bccrService = require('./bccrService');
const haciendaService = require('./haciendaService');
const extractorEtiquetasAgent = require('./ia/extractorEtiquetasAgent');
const saludFinancieraAgent = require('./ia/saludFinancieraAgent');
const auditorContratosAgent = require('./ia/auditorContratosAgent');
const comparadorComerciosAgent = require('./ia/comparadorComerciosAgent');
const estrategaAmortizacionAgent = require('./ia/estrategaAmortizacionAgent');

async function escanearEtiqueta(usuario, bufferImagen, mimeType) {
  try {
    return await extractorEtiquetasAgent.extraerEtiqueta({
      usuarioId: usuario.id,
      bufferImagen,
      mimeType,
    });
  } finally {
    if (Buffer.isBuffer(bufferImagen)) {
      bufferImagen.fill(0);
    }
  }
}

async function calcularYGuardarAnalisis(usuario, payload) {
  const usuarioActual = await Usuario.findByPk(usuario.id);
  const ingresoNeto =
    usuarioActual?.ingreso_neto_mensual !== undefined && usuarioActual?.ingreso_neto_mensual !== null
      ? Number(usuarioActual.ingreso_neto_mensual)
      : NaN;

  if (!Number.isFinite(ingresoNeto) || ingresoNeto <= 0) {
    throw new ValidationError(
      'Debes registrar un ingreso neto mensual mayor a cero en tu perfil antes de calcular un analisis.',
      'PERFIL_FINANCIERO_INCOMPLETO'
    );
  }

  const { tipoCambio, tipoCambioDegradado } = await bccrService.obtenerTipoCambioVigente();
  const deudasActuales = await DeudaActual.findAll({
    where: { usuario_id: usuario.id, activa: true },
  });

  const primaVal = payload.prima !== undefined && payload.prima !== null ? Number(payload.prima) : 0;
  const precioContado = Number(payload.precio_contado);
  const principal = precioContado - primaVal;
  const numeroCuotas = motorFinancieroService.calcularNumeroCuotas(payload.plazo_meses, payload.periodicidad);
  const periodosAnio = motorFinancieroService.obtenerPeriodosPorAnio(payload.periodicidad);

  let tasaAnualNominal;
  let tasaEfectivaAnual;
  let esTasaImplicita = false;

  if (payload.tasa_anual_nominal !== undefined && payload.tasa_anual_nominal !== null) {
    tasaAnualNominal = motorFinancieroService.redondearHalfUp(Number(payload.tasa_anual_nominal), 4);
    const tasaPeriodica = Number(payload.tasa_anual_nominal) / 100 / periodosAnio;
    tasaEfectivaAnual = motorFinancieroService.redondearHalfUp(
      (Math.pow(1 + tasaPeriodica, periodosAnio) - 1) * 100,
      4
    );
  } else {
    const tir = motorFinancieroService.despejarTirImplicita(
      principal,
      payload.cuota,
      numeroCuotas,
      periodosAnio
    );
    tasaAnualNominal = tir.tasaAnualNominal;
    tasaEfectivaAnual = tir.tasaEfectivaAnual;
    esTasaImplicita = true;
  }

  let costoTotalReal;
  let interesesTotales;
  let nuevaCuotaMensualDti;

  if (payload.tiene_tasa_escalonada) {
    const proyeccion = motorFinancieroService.proyectarTasaEscalonada(
      principal,
      payload.plazo_meses,
      tasaAnualNominal,
      payload.tasa_escalonada_anual,
      payload.mes_inicio_escalonada
    );
    costoTotalReal = motorFinancieroService.redondearHalfUp(precioContado + proyeccion.interesesSinAbono, 2);
    interesesTotales = proyeccion.interesesSinAbono;
    nuevaCuotaMensualDti = proyeccion.cuotaEscalonada;
  } else {
    const costos = motorFinancieroService.calcularCostoTotal(
      precioContado,
      primaVal,
      payload.cuota,
      numeroCuotas
    );
    costoTotalReal = costos.costoTotalReal;
    interesesTotales = costos.interesesTotales;
    nuevaCuotaMensualDti = motorFinancieroService.normalizarCuotaMensual(payload.cuota, payload.periodicidad);
  }

  const capacidad = motorFinancieroService.calcularCapacidadPago({
    ingresoNeto,
    gastosFijos: usuarioActual.gastos_fijos_mensuales,
    monedaPerfil: usuarioActual.moneda_preferida,
    deudasActuales,
    nuevaCuotaMensual: nuevaCuotaMensualDti,
    monedaNuevaCuota: payload.moneda,
    tipoCambio,
  });

  const validacionTributaria = await haciendaService.validarComercioTributario({
    cedulaJuridica: payload.cedula_juridica ?? null,
    comercioNombre: payload.comercio_nombre ?? null,
  });

  const analisisCreado = await AnalisisCredito.create({
    usuario_id: usuario.id,
    comercio_id: validacionTributaria.comercio_id,
    tipo_cambio_id: tipoCambio.id,
    comercio_nombre_detectado: payload.comercio_nombre ?? validacionTributaria.comercio?.nombre_comercial ?? null,
    nombre_producto: payload.nombre_producto,
    moneda: payload.moneda,
    precio_contado: precioContado,
    prima: primaVal,
    cuota: Number(payload.cuota),
    periodicidad: payload.periodicidad,
    plazo_meses: payload.plazo_meses,
    numero_cuotas: numeroCuotas,
    tasa_anual_nominal: tasaAnualNominal,
    tasa_efectiva_anual: tasaEfectivaAnual,
    es_tasa_implicita: esTasaImplicita,
    tiene_tasa_escalonada: Boolean(payload.tiene_tasa_escalonada),
    tasa_escalonada_anual: payload.tiene_tasa_escalonada ? Number(payload.tasa_escalonada_anual) : null,
    mes_inicio_escalonada: payload.tiene_tasa_escalonada ? payload.mes_inicio_escalonada : null,
    costo_total_real: costoTotalReal,
    intereses_totales: interesesTotales,
    dti_porcentaje: capacidad.dtiPorcentaje,
    tramo_dti: capacidad.tramoDti,
    excedente_libre_residual: capacidad.excedenteLibreResidual,
    deficit_flujo: capacidad.deficitFlujo,
    estado_validacion_tributaria: validacionTributaria.estado_validacion_tributaria,
    tipo_cambio_degradado: tipoCambioDegradado,
  });

  return analisisCreado;
}

async function listarAnalisisUsuario(usuarioId) {
  return AnalisisCredito.findAll({
    where: { usuario_id: usuarioId },
    order: [['created_at', 'DESC']],
  });
}

async function obtenerAnalisisPorId(usuarioId, analisisId) {
  const analisis = await AnalisisCredito.findOne({
    where: { id: analisisId, usuario_id: usuarioId },
  });
  if (!analisis) {
    throw new NotFoundError('Analisis de credito no encontrado.', 'ANALISIS_NO_ENCONTRADO');
  }
  return analisis;
}

async function generarResumenSalud(usuario, analisisId) {
  const analisis = await obtenerAnalisisPorId(usuario.id, analisisId);
  if (analisis.resumen_salud_ia) {
    return {
      analisis_id: analisis.id,
      resumen_salud_ia: analisis.resumen_salud_ia,
      reutilizado: true,
      degradado: false,
    };
  }

  const resultado = await saludFinancieraAgent.generarResumenSalud({
    usuarioId: usuario.id,
    analisis,
  });

  analisis.resumen_salud_ia = resultado.resumen;
  await analisis.save();

  return {
    analisis_id: analisis.id,
    resumen_salud_ia: resultado.resumen,
    reutilizado: false,
    degradado: resultado.degradado,
  };
}

async function auditarClausulasAnalisis(usuario, analisisId, textoClausulas) {
  const analisis = await obtenerAnalisisPorId(usuario.id, analisisId);
  const auditoria = await auditorContratosAgent.auditarClausulas({
    usuarioId: usuario.id,
    textoClausulas,
    nombreUsuario: usuario.nombre,
  });

  analisis.auditoria_clausulas_ia = auditoria;
  await analisis.save();

  return {
    analisis_id: analisis.id,
    auditoria_clausulas_ia: auditoria,
  };
}

async function compararPreciosAnalisis(usuario, analisisId) {
  const analisis = await obtenerAnalisisPorId(usuario.id, analisisId);
  const comparacion = await comparadorComerciosAgent.compararPreciosComercios({
    usuarioId: usuario.id,
    nombreProducto: analisis.nombre_producto,
    moneda: analisis.moneda,
  });

  const filasValidas = (comparacion.resultados || []).filter((item) =>
    comparadorComerciosAgent.esUrlPublicaHttpsValida(item.url_fuente)
  );

  const persistidas = await sequelize.transaction(async (transaction) => {
    await ComparacionPrecio.destroy({
      where: { analisis_id: analisis.id },
      transaction,
    });

    if (filasValidas.length === 0) {
      return [];
    }

    return ComparacionPrecio.bulkCreate(
      filasValidas.map((item) => ({
        analisis_id: analisis.id,
        catalogo_id: item.catalogo_id ?? null,
        comercio_nombre: item.comercio_nombre,
        precio_contado: item.precio_contado,
        moneda: item.moneda,
        url_fuente: item.url_fuente,
        origen: item.origen,
        dato_por_validar: Boolean(item.dato_por_validar),
      })),
      { transaction }
    );
  });

  return {
    analisis_id: analisis.id,
    fuente: comparacion.fuente,
    degradado: comparacion.degradado,
    comparaciones: persistidas,
  };
}

async function simularAmortizacionAnalisis(usuario, analisisId, abonoExtraMensual) {
  const analisis = await obtenerAnalisisPorId(usuario.id, analisisId);
  const primaVal = analisis.prima !== undefined && analisis.prima !== null ? Number(analisis.prima) : 0;
  const principal = Number(analisis.precio_contado) - primaVal;
  const tasaInicial = Number(analisis.tasa_anual_nominal);
  const tasaEscalonada =
    analisis.tiene_tasa_escalonada &&
    analisis.tasa_escalonada_anual !== undefined &&
    analisis.tasa_escalonada_anual !== null
      ? Number(analisis.tasa_escalonada_anual)
      : null;
  const mesInicio = analisis.tiene_tasa_escalonada ? Number(analisis.mes_inicio_escalonada) : null;

  const resultadoMotor = motorFinancieroService.simularAbonoExtra(
    principal,
    Number(analisis.plazo_meses),
    tasaInicial,
    tasaEscalonada,
    mesInicio,
    Number(abonoExtraMensual)
  );

  const estrategia = await estrategaAmortizacionAgent.generarEstrategiaAmortizacion({
    usuarioId: usuario.id,
    moneda: analisis.moneda,
    abonoExtraMensual: Number(abonoExtraMensual),
    mesCancelacion: resultadoMotor.mesCancelacion,
    mesesReducidos: resultadoMotor.mesesReducidos,
    interesesConAbono: resultadoMotor.interesesConAbono,
    interesesAhorrados: resultadoMotor.interesesAhorrados,
    excedenteLibreResidual: Number(analisis.excedente_libre_residual),
    deficitFlujo: Boolean(analisis.deficit_flujo),
  });

  const textoEstrategia = [
    estrategia.recomendacion_principal,
    `Pasos: ${(estrategia.pasos_accionables || []).join(' | ')}`,
    `Liquidez: ${estrategia.advertencia_liquidez}`,
  ].join('\n');

  const simulacion = await SimulacionAmortizacion.create({
    analisis_id: analisis.id,
    abono_extra_mensual: Number(abonoExtraMensual),
    meses_reducidos: resultadoMotor.mesesReducidos,
    intereses_ahorrados: resultadoMotor.interesesAhorrados,
    estrategia_ia: textoEstrategia,
  });

  return {
    simulacion,
    detalle_motor: resultadoMotor,
    estrategia,
  };
}

module.exports = {
  escanearEtiqueta,
  calcularYGuardarAnalisis,
  listarAnalisisUsuario,
  obtenerAnalisisPorId,
  generarResumenSalud,
  auditarClausulasAnalisis,
  compararPreciosAnalisis,
  simularAmortizacionAnalisis,
};
