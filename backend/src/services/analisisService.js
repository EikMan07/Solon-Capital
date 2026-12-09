'use strict';

const {
  sequelize,
  AnalisisCredito,
  CasoAsesoria,
  ComercioConocido,
  ComparacionPrecio,
  ConsentimientoLegal,
  DeudaActual,
  SimulacionAmortizacion,
  TipoCambio,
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

function calcularProyeccionEscalonadaAnalisis(analisis) {
  if (!analisis || !analisis.tiene_tasa_escalonada) {
    return null;
  }

  const precioContado = Number(analisis.precio_contado);
  const primaVal = analisis.prima !== undefined && analisis.prima !== null ? Number(analisis.prima) : 0;
  const principal = precioContado - primaVal;
  const plazoMeses = Number(analisis.plazo_meses);
  const tasaInicial = Number(analisis.tasa_anual_nominal);
  const tasaEscalonada =
    analisis.tasa_escalonada_anual !== undefined && analisis.tasa_escalonada_anual !== null
      ? Number(analisis.tasa_escalonada_anual)
      : NaN;
  const mesInicio = Number(analisis.mes_inicio_escalonada);

  if (
    !Number.isFinite(principal) ||
    principal <= 0 ||
    !Number.isInteger(plazoMeses) ||
    plazoMeses <= 1 ||
    !Number.isFinite(tasaInicial) ||
    tasaInicial < 0 ||
    !Number.isFinite(tasaEscalonada) ||
    tasaEscalonada < 0 ||
    !Number.isInteger(mesInicio) ||
    mesInicio <= 1 ||
    mesInicio > plazoMeses
  ) {
    return null;
  }

  const proyeccion = motorFinancieroService.proyectarTasaEscalonada(
    principal,
    plazoMeses,
    tasaInicial,
    tasaEscalonada,
    mesInicio
  );

  return {
    cuota_promocional_mensual: proyeccion.cuotaPromocional,
    cuota_escalonada_mensual: proyeccion.cuotaEscalonada,
    saldo_en_transicion: proyeccion.saldoEnTransicion,
    mes_inicio_escalonada: mesInicio,
  };
}

function calcularPrecioEquivalenteAnalisis(plano, analisis, tipoCambio = null) {
  const precioComp = Number(plano?.precio_contado);
  if (!Number.isFinite(precioComp)) return null;
  const monedaAnalisis = analisis?.moneda || plano?.moneda;
  if (plano?.moneda === monedaAnalisis) {
    return precioComp;
  }
  if (!tipoCambio) return null;
  try {
    return motorFinancieroService.convertirMoneda(
      precioComp,
      plano.moneda,
      monedaAnalisis,
      tipoCambio
    );
  } catch {
    return null;
  }
}

function serializarComparacion(comp, analisis, tipoCambio = null) {
  if (!comp) return null;
  const plano = typeof comp.toJSON === 'function' ? comp.toJSON() : { ...comp };
  const precioComp = Number(plano.precio_contado);
  const precioEquivalente = calcularPrecioEquivalenteAnalisis(plano, analisis, tipoCambio);

  const precioContadoAnalisis = Number(analisis?.precio_contado);
  const costoTotalRealAnalisis = Number(analisis?.costo_total_real);
  const ahorroVsContado =
    precioEquivalente !== null && Number.isFinite(precioContadoAnalisis)
      ? Number((precioContadoAnalisis - precioEquivalente).toFixed(2))
      : null;
  const ahorroVsCreditoTotal =
    precioEquivalente !== null && Number.isFinite(costoTotalRealAnalisis)
      ? Number((costoTotalRealAnalisis - precioEquivalente).toFixed(2))
      : null;

  return {
    ...plano,
    precio_contado: Number.isFinite(precioComp) ? Number(precioComp.toFixed(2)) : plano.precio_contado,
    nivel_coincidencia: plano.nivel_coincidencia === 'modelo_exacto' ? 'modelo_exacto' : 'similar',
    ahorro_vs_contado: ahorroVsContado,
    ahorro_vs_credito_total: ahorroVsCreditoTotal,
  };
}

function ordenarYSerializarComparaciones(comparaciones, analisis, tipoCambio = null) {
  const entradas = (Array.isArray(comparaciones) ? comparaciones : [])
    .filter(Boolean)
    .map((comp) => {
      const serializada = serializarComparacion(comp, analisis, tipoCambio);
      const precioEquivalente = calcularPrecioEquivalenteAnalisis(serializada, analisis, tipoCambio);
      return { serializada, precioEquivalente };
    });

  entradas.sort((a, b) => {
    const pesoA = a.serializada.nivel_coincidencia === 'modelo_exacto' ? 0 : 1;
    const pesoB = b.serializada.nivel_coincidencia === 'modelo_exacto' ? 0 : 1;
    if (pesoA !== pesoB) return pesoA - pesoB;

    const eqA = Number.isFinite(a.precioEquivalente) ? a.precioEquivalente : Number.POSITIVE_INFINITY;
    const eqB = Number.isFinite(b.precioEquivalente) ? b.precioEquivalente : Number.POSITIVE_INFINITY;
    if (eqA !== eqB) return eqA - eqB;

    return Number(a.serializada.precio_contado) - Number(b.serializada.precio_contado);
  });

  return entradas.map((entrada) => entrada.serializada);
}

function serializarSimulacion(sim) {
  if (!sim) return null;
  const plano = typeof sim.toJSON === 'function' ? sim.toJSON() : { ...sim };
  const interesesAhorrados =
    plano.intereses_ahorrados !== null && plano.intereses_ahorrados !== undefined
      ? Number(plano.intereses_ahorrados)
      : 0;
  const penalizacionPct =
    plano.penalizacion_anticipada_pct !== null && plano.penalizacion_anticipada_pct !== undefined
      ? Number(plano.penalizacion_anticipada_pct)
      : 0;
  const montoPenalizacion =
    plano.monto_penalizacion_estimada !== null && plano.monto_penalizacion_estimada !== undefined
      ? Number(plano.monto_penalizacion_estimada)
      : 0;
  const ahorroNeto = Number((interesesAhorrados - montoPenalizacion).toFixed(2));

  return {
    ...plano,
    abono_extra_mensual: Number(plano.abono_extra_mensual),
    meses_reducidos: Number(plano.meses_reducidos),
    intereses_ahorrados: Number(interesesAhorrados.toFixed(2)),
    penalizacion_anticipada_pct: Number(penalizacionPct.toFixed(2)),
    monto_penalizacion_estimada: Number(montoPenalizacion.toFixed(2)),
    ahorro_neto_intereses: ahorroNeto,
    conviene_abono_neto: ahorroNeto > 0,
  };
}

function normalizarMonedaPerfil(valor) {
  return String(valor ?? '').trim().toUpperCase() === 'USD' ? 'USD' : 'CRC';
}

function serializarAnalisisConProyeccion(analisis, monedaPerfil = null) {
  if (!analisis) return null;
  const plano = typeof analisis.toJSON === 'function' ? analisis.toJSON() : { ...analisis };
  const tipoCambio = plano.tipoCambio || null;
  const monedaPerfilFinal = normalizarMonedaPerfil(
    monedaPerfil || plano.moneda_perfil || plano.usuario?.moneda_preferida || 'CRC'
  );
  const salida = {
    ...plano,
    moneda_perfil: monedaPerfilFinal,
    proyeccion_escalonada: calcularProyeccionEscalonadaAnalisis(plano),
    tiene_codigo_modelo: comparadorComerciosAgent.productoTieneCodigoModelo(plano.nombre_producto),
  };
  delete salida.usuario;

  if (Array.isArray(plano.comparaciones)) {
    salida.comparaciones = ordenarYSerializarComparaciones(plano.comparaciones, plano, tipoCambio);
  }

  if (Array.isArray(plano.simulaciones)) {
    const ordenadasSim = [...plano.simulaciones].sort(
      (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
    );
    salida.simulaciones = ordenadasSim.map(serializarSimulacion);
  }

  return salida;
}

function calcularCifrasDeterministasAnalisis(
  usuarioActual,
  payload,
  tipoCambio,
  deudasActuales,
  { validarCoherenciaCuota = false } = {}
) {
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

  const primaVal = payload.prima !== undefined && payload.prima !== null ? Number(payload.prima) : 0;
  const precioContado = Number(payload.precio_contado);
  const principal = precioContado - primaVal;

  if (!Number.isFinite(principal) || principal <= 0) {
    throw new ValidationError(
      'La prima inicial debe ser menor al precio de contado.',
      'PRIMA_INVALIDA'
    );
  }

  const numeroCuotas = motorFinancieroService.calcularNumeroCuotas(payload.plazo_meses, payload.periodicidad);
  const periodosAnio = motorFinancieroService.obtenerPeriodosPorAnio(payload.periodicidad);
  const cuotaVal = Number(payload.cuota);

  if (validarCoherenciaCuota && !payload.tiene_tasa_escalonada) {
    const totalCuotas = Number((cuotaVal * numeroCuotas).toFixed(2));
    if (totalCuotas < Number((principal - 0.5).toFixed(2))) {
      throw new ValidationError(
        'La suma total de cuotas no cubre el capital financiado.',
        'CUOTA_INCOHERENTE'
      );
    }
  }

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
      cuotaVal,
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
      cuotaVal,
      numeroCuotas
    );
    costoTotalReal = costos.costoTotalReal;
    interesesTotales = costos.interesesTotales;
    nuevaCuotaMensualDti = motorFinancieroService.normalizarCuotaMensual(cuotaVal, payload.periodicidad);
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

  return {
    precioContado,
    primaVal,
    cuotaVal,
    numeroCuotas,
    tasaAnualNominal,
    tasaEfectivaAnual,
    esTasaImplicita,
    costoTotalReal,
    interesesTotales,
    capacidad,
  };
}

async function calcularYGuardarAnalisis(usuario, payload) {
  const usuarioActual = await Usuario.findByPk(usuario.id);
  const { tipoCambio, tipoCambioDegradado } = await bccrService.obtenerTipoCambioVigente();
  const deudasActuales = await DeudaActual.findAll({
    where: { usuario_id: usuario.id, activa: true, archivada: false },
  });

  const calculo = calcularCifrasDeterministasAnalisis(
    usuarioActual,
    payload,
    tipoCambio,
    deudasActuales
  );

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
    precio_contado: calculo.precioContado,
    prima: calculo.primaVal,
    cuota: calculo.cuotaVal,
    periodicidad: payload.periodicidad,
    plazo_meses: payload.plazo_meses,
    numero_cuotas: calculo.numeroCuotas,
    tasa_anual_nominal: calculo.tasaAnualNominal,
    tasa_efectiva_anual: calculo.tasaEfectivaAnual,
    es_tasa_implicita: calculo.esTasaImplicita,
    tiene_tasa_escalonada: Boolean(payload.tiene_tasa_escalonada),
    tasa_escalonada_anual: payload.tiene_tasa_escalonada ? Number(payload.tasa_escalonada_anual) : null,
    mes_inicio_escalonada: payload.tiene_tasa_escalonada ? payload.mes_inicio_escalonada : null,
    costo_total_real: calculo.costoTotalReal,
    intereses_totales: calculo.interesesTotales,
    dti_porcentaje: calculo.capacidad.dtiPorcentaje,
    tramo_dti: calculo.capacidad.tramoDti,
    excedente_libre_residual: calculo.capacidad.excedenteLibreResidual,
    deficit_flujo: calculo.capacidad.deficitFlujo,
    estado_validacion_tributaria: validacionTributaria.estado_validacion_tributaria,
    tipo_cambio_degradado: tipoCambioDegradado,
  });

  return serializarAnalisisConProyeccion(analisisCreado, usuarioActual?.moneda_preferida || 'CRC');
}

async function listarAnalisisUsuario(usuarioId) {
  const [lista, usuarioMoneda] = await Promise.all([
    AnalisisCredito.findAll({
      where: { usuario_id: usuarioId },
      order: [['created_at', 'DESC']],
    }),
    Usuario.findByPk(usuarioId, { attributes: ['moneda_preferida'] }),
  ]);
  const monedaPerfil = normalizarMonedaPerfil(usuarioMoneda?.moneda_preferida);
  return lista.map((item) => serializarAnalisisConProyeccion(item, monedaPerfil));
}

async function obtenerInstanciaAnalisisPorId(usuarioId, analisisId) {
  const analisis = await AnalisisCredito.findOne({
    where: { id: analisisId, usuario_id: usuarioId },
  });
  if (!analisis) {
    throw new NotFoundError('Analisis de credito no encontrado.', 'ANALISIS_NO_ENCONTRADO');
  }
  return analisis;
}

async function obtenerAnalisisPorId(usuarioId, analisisId) {
  const analisis = await AnalisisCredito.findOne({
    where: { id: analisisId, usuario_id: usuarioId },
    include: [
      {
        model: Usuario,
        as: 'usuario',
        attributes: ['moneda_preferida'],
        required: false,
      },
      {
        model: ComercioConocido,
        as: 'comercio',
        attributes: ['id', 'nombre_comercial', 'identificacion_tributaria', 'estado_tributario'],
        required: false,
      },
      {
        model: ComparacionPrecio,
        as: 'comparaciones',
        required: false,
      },
      {
        model: SimulacionAmortizacion,
        as: 'simulaciones',
        required: false,
      },
      {
        model: TipoCambio,
        as: 'tipoCambio',
        required: false,
      },
    ],
    order: [[{ model: ComparacionPrecio, as: 'comparaciones' }, 'precio_contado', 'ASC']],
  });
  if (!analisis) {
    throw new NotFoundError('Analisis de credito no encontrado.', 'ANALISIS_NO_ENCONTRADO');
  }
  return serializarAnalisisConProyeccion(analisis);
}

function normalizarTextoComparacion(valor) {
  return String(valor ?? '').trim().toLowerCase();
}

function sonIgualesNumericos(a, b, tolerancia = 0.0001) {
  const aNulo = a === null || a === undefined || a === '';
  const bNulo = b === null || b === undefined || b === '';
  if (aNulo && bNulo) return true;
  if (aNulo !== bNulo) return false;
  return Math.abs(Number(a) - Number(b)) <= tolerancia;
}

async function actualizarAnalisis(usuario, analisisId, payload) {
  const analisis = await AnalisisCredito.findOne({
    where: { id: analisisId, usuario_id: usuario.id },
    include: [{ model: ComercioConocido, as: 'comercio', required: false }],
  });
  if (!analisis) {
    throw new NotFoundError('Analisis de credito no encontrado.', 'ANALISIS_NO_ENCONTRADO');
  }

  const usuarioActual = await Usuario.findByPk(usuario.id);
  const { tipoCambio, tipoCambioDegradado } = await bccrService.obtenerTipoCambioVigente();
  const deudasActuales = await DeudaActual.findAll({
    where: { usuario_id: usuario.id, activa: true, archivada: false },
  });

  const calculo = calcularCifrasDeterministasAnalisis(
    usuarioActual,
    payload,
    tipoCambio,
    deudasActuales,
    { validarCoherenciaCuota: true }
  );

  const nuevaTasaEscalonada = payload.tiene_tasa_escalonada ? Number(payload.tasa_escalonada_anual) : null;
  const nuevoMesEscalonada = payload.tiene_tasa_escalonada ? payload.mes_inicio_escalonada : null;

  const cambiaronCondicionesFinancieras = !(
    sonIgualesNumericos(analisis.precio_contado, calculo.precioContado, 0.01) &&
    sonIgualesNumericos(analisis.prima, calculo.primaVal, 0.01) &&
    sonIgualesNumericos(analisis.cuota, calculo.cuotaVal, 0.01) &&
    analisis.periodicidad === payload.periodicidad &&
    Number(analisis.plazo_meses) === Number(payload.plazo_meses) &&
    analisis.moneda === payload.moneda &&
    Boolean(analisis.tiene_tasa_escalonada) === Boolean(payload.tiene_tasa_escalonada) &&
    sonIgualesNumericos(analisis.tasa_escalonada_anual, nuevaTasaEscalonada, 0.0001) &&
    sonIgualesNumericos(analisis.mes_inicio_escalonada, nuevoMesEscalonada, 0.0001) &&
    sonIgualesNumericos(analisis.tasa_anual_nominal, calculo.tasaAnualNominal, 0.0001) &&
    Boolean(analisis.es_tasa_implicita) === Boolean(calculo.esTasaImplicita)
  );

  const cambioProductoOMoneda =
    normalizarTextoComparacion(analisis.nombre_producto) !==
      normalizarTextoComparacion(payload.nombre_producto) ||
    analisis.moneda !== payload.moneda;

  const comercioPrevio = String(analisis.comercio_nombre_detectado ?? '').trim();
  const comercioNuevo = String(payload.comercio_nombre ?? '').trim();
  const cedulaPrevia = String(analisis.comercio?.identificacion_tributaria ?? '').trim();
  const cedulaNueva = String(payload.cedula_juridica ?? '').trim();
  const cambioComercio = comercioPrevio !== comercioNuevo || cedulaPrevia !== cedulaNueva;

  let comercioIdFinal = analisis.comercio_id;
  let estadoTributarioFinal = analisis.estado_validacion_tributaria;
  let comercioNombreDetectadoFinal =
    payload.comercio_nombre ?? analisis.comercio_nombre_detectado ?? null;

  if (cambioComercio) {
    const validacionTributaria = await haciendaService.validarComercioTributario({
      cedulaJuridica: payload.cedula_juridica ?? null,
      comercioNombre: payload.comercio_nombre ?? null,
    });
    comercioIdFinal = validacionTributaria.comercio_id;
    estadoTributarioFinal = validacionTributaria.estado_validacion_tributaria;
    comercioNombreDetectadoFinal =
      payload.comercio_nombre ?? validacionTributaria.comercio?.nombre_comercial ?? null;
  }

  await sequelize.transaction(async (transaction) => {
    await analisis.update(
      {
        comercio_id: comercioIdFinal,
        tipo_cambio_id: tipoCambio.id,
        comercio_nombre_detectado: comercioNombreDetectadoFinal,
        nombre_producto: payload.nombre_producto,
        moneda: payload.moneda,
        precio_contado: calculo.precioContado,
        prima: calculo.primaVal,
        cuota: calculo.cuotaVal,
        periodicidad: payload.periodicidad,
        plazo_meses: payload.plazo_meses,
        numero_cuotas: calculo.numeroCuotas,
        tasa_anual_nominal: calculo.tasaAnualNominal,
        tasa_efectiva_anual: calculo.tasaEfectivaAnual,
        es_tasa_implicita: calculo.esTasaImplicita,
        tiene_tasa_escalonada: Boolean(payload.tiene_tasa_escalonada),
        tasa_escalonada_anual: nuevaTasaEscalonada,
        mes_inicio_escalonada: nuevoMesEscalonada,
        costo_total_real: calculo.costoTotalReal,
        intereses_totales: calculo.interesesTotales,
        dti_porcentaje: calculo.capacidad.dtiPorcentaje,
        tramo_dti: calculo.capacidad.tramoDti,
        excedente_libre_residual: calculo.capacidad.excedenteLibreResidual,
        deficit_flujo: calculo.capacidad.deficitFlujo,
        estado_validacion_tributaria: estadoTributarioFinal,
        tipo_cambio_degradado: tipoCambioDegradado,
      },
      { transaction }
    );

    if (cambiaronCondicionesFinancieras) {
      await SimulacionAmortizacion.destroy({
        where: { analisis_id: analisis.id },
        transaction,
      });
    }

    if (cambioProductoOMoneda) {
      await ComparacionPrecio.destroy({
        where: { analisis_id: analisis.id },
        transaction,
      });
    }
  });

  // Regenera el resumen de salud financiera fuera de la transaccion SQL (sin PII)
  const monedaPerfil = normalizarMonedaPerfil(usuarioActual?.moneda_preferida);
  try {
    const resultadoIa = await saludFinancieraAgent.generarResumenSalud({
      usuarioId: usuario.id,
      analisis,
      monedaPerfil,
    });
    if (resultadoIa?.resumen) {
      analisis.resumen_salud_ia = resultadoIa.resumen;
      await analisis.save();
    }
  } catch {
    const analisisPlano = typeof analisis.toJSON === 'function' ? analisis.toJSON() : { ...analisis };
    const resumenRespaldo = saludFinancieraAgent.construirPlantillaRespaldo({
      ...analisisPlano,
      moneda_perfil: monedaPerfil,
    });
    if (resumenRespaldo) {
      analisis.resumen_salud_ia = resumenRespaldo;
      await analisis.save();
    }
  }

  const detalleActualizado = await obtenerAnalisisPorId(usuario.id, analisis.id);
  return {
    analisis: {
      ...detalleActualizado,
      simulaciones_reiniciadas: cambiaronCondicionesFinancieras,
      comparaciones_reiniciadas: cambioProductoOMoneda,
    },
    simulaciones_reiniciadas: cambiaronCondicionesFinancieras,
    comparaciones_reiniciadas: cambioProductoOMoneda,
  };
}

async function eliminarAnalisis(usuarioId, analisisId) {
  return sequelize.transaction(async (transaction) => {
    const analisis = await AnalisisCredito.findOne({
      where: { id: analisisId, usuario_id: usuarioId },
      transaction,
    });
    if (!analisis) {
      throw new NotFoundError('Analisis de credito no encontrado.', 'ANALISIS_NO_ENCONTRADO');
    }

    const casosAsociados = await CasoAsesoria.findAll({
      where: { analisis_id: analisis.id, usuario_id: usuarioId },
      attributes: ['id', 'consentimiento_id'],
      transaction,
    });

    const consentimientoIds = casosAsociados
      .map((caso) => caso.consentimiento_id)
      .filter((cid) => Number.isInteger(cid) && cid > 0);

    if (consentimientoIds.length > 0) {
      await ConsentimientoLegal.update(
        {
          otorgado: false,
          revocado_en: new Date(),
        },
        {
          where: {
            id: consentimientoIds,
            usuario_id: usuarioId,
            tipo: 'acompanamiento_asesor',
            otorgado: true,
            revocado_en: null,
          },
          transaction,
        }
      );
    }

    await analisis.destroy({ transaction });

    return {
      eliminado: true,
      id: Number(analisisId),
    };
  });
}

async function generarResumenSalud(usuario, analisisId) {
  const analisis = await obtenerInstanciaAnalisisPorId(usuario.id, analisisId);
  if (analisis.resumen_salud_ia) {
    return {
      analisis_id: analisis.id,
      resumen_salud_ia: analisis.resumen_salud_ia,
      reutilizado: true,
      degradado: false,
    };
  }

  let monedaPerfilRaw = usuario?.moneda_preferida;
  if (!monedaPerfilRaw) {
    const usuarioMoneda = await Usuario.findByPk(usuario.id, { attributes: ['moneda_preferida'] });
    monedaPerfilRaw = usuarioMoneda?.moneda_preferida;
  }
  const monedaPerfil = normalizarMonedaPerfil(monedaPerfilRaw);

  const resultado = await saludFinancieraAgent.generarResumenSalud({
    usuarioId: usuario.id,
    analisis,
    monedaPerfil,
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
  const analisis = await obtenerInstanciaAnalisisPorId(usuario.id, analisisId);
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
  const analisis = await AnalisisCredito.findOne({
    where: { id: analisisId, usuario_id: usuario.id },
    include: [{ model: TipoCambio, as: 'tipoCambio', required: false }],
  });
  if (!analisis) {
    throw new NotFoundError('Analisis de credito no encontrado.', 'ANALISIS_NO_ENCONTRADO');
  }

  let tipoCambio = analisis.tipoCambio || null;
  if (!tipoCambio) {
    try {
      const bccr = await bccrService.obtenerTipoCambioVigente();
      tipoCambio = bccr?.tipoCambio || null;
    } catch {
      tipoCambio = null;
    }
  }

  const comparacionesPrevias = await ComparacionPrecio.findAll({
    where: { analisis_id: analisis.id },
    order: [['precio_contado', 'ASC']],
  });

  const comparacion = await comparadorComerciosAgent.compararPreciosComercios({
    usuarioId: usuario.id,
    nombreProducto: analisis.nombre_producto,
    moneda: analisis.moneda,
    precioContado:
      analisis.precio_contado !== undefined && analisis.precio_contado !== null
        ? Number(analisis.precio_contado)
        : null,
    tipoCambioVenta:
      tipoCambio && Number(tipoCambio.venta_usd) > 0 ? Number(tipoCambio.venta_usd) : 510,
  });

  const filasValidas = (comparacion.resultados || []).filter((item) =>
    comparadorComerciosAgent.esUrlPublicaHttpsValida(item.url_fuente)
  );
  const tieneCodigoModelo = comparadorComerciosAgent.productoTieneCodigoModelo(analisis.nombre_producto);

  if (filasValidas.length === 0 && comparacionesPrevias.length > 0) {
    const comparacionesSerializadas = ordenarYSerializarComparaciones(
      comparacionesPrevias,
      analisis,
      tipoCambio
    );
    const tieneWebPrevia = comparacionesPrevias.some((c) => c.origen === 'busqueda_web');
    const tieneCatalogoPrevio = comparacionesPrevias.some((c) => c.origen === 'catalogo_sql');
    const fuentePreservada = tieneWebPrevia
      ? tieneCatalogoPrevio
        ? 'busqueda_web_y_catalogo'
        : 'busqueda_web'
      : 'catalogo_sql';
    const fechaMasRecienteMs = comparacionesPrevias.reduce((maxMs, item) => {
      const candidato = item.updated_at || item.created_at;
      const ms = candidato ? new Date(candidato).getTime() : 0;
      return Number.isFinite(ms) && ms > maxMs ? ms : maxMs;
    }, 0);

    return {
      analisis_id: analisis.id,
      fuente: fuentePreservada,
      degradado: false,
      conservado_anterior: true,
      comparaciones: comparacionesSerializadas,
      resumen_coincidencia: {
        exactos: comparacionesSerializadas.filter((c) => c.nivel_coincidencia === 'modelo_exacto').length,
        similares: comparacionesSerializadas.filter((c) => c.nivel_coincidencia !== 'modelo_exacto').length,
        descartados_categoria: comparacion.resumen_coincidencia?.descartados_categoria ?? 0,
        descartados_enlace: comparacion.enlaces_descartados ?? 0,
        tiene_codigo_modelo: tieneCodigoModelo,
      },
      total_verificados: comparacionesSerializadas.length,
      enlaces_descartados: comparacion.enlaces_descartados ?? 0,
      busqueda_profunda: true,
      actualizado_en:
        fechaMasRecienteMs > 0 ? new Date(fechaMasRecienteMs).toISOString() : new Date().toISOString(),
    };
  }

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
        nivel_coincidencia: item.nivel_coincidencia === 'modelo_exacto' ? 'modelo_exacto' : 'similar',
        producto_encontrado: item.producto_encontrado ? String(item.producto_encontrado).slice(0, 220) : null,
        motivo_clasificacion: item.motivo_clasificacion ? String(item.motivo_clasificacion).slice(0, 240) : null,
      })),
      { transaction }
    );
  });

  const comparacionesSerializadas = ordenarYSerializarComparaciones(persistidas, analisis, tipoCambio);
  const resumenCoincidencia = comparacion.resumen_coincidencia
    ? {
        ...comparacion.resumen_coincidencia,
        tiene_codigo_modelo:
          typeof comparacion.resumen_coincidencia.tiene_codigo_modelo === 'boolean'
            ? comparacion.resumen_coincidencia.tiene_codigo_modelo
            : tieneCodigoModelo,
      }
    : {
        exactos: comparacionesSerializadas.filter((c) => c.nivel_coincidencia === 'modelo_exacto').length,
        similares: comparacionesSerializadas.filter((c) => c.nivel_coincidencia !== 'modelo_exacto').length,
        descartados_categoria: 0,
        descartados_enlace: comparacion.enlaces_descartados ?? 0,
        tiene_codigo_modelo: tieneCodigoModelo,
      };

  return {
    analisis_id: analisis.id,
    fuente: comparacion.fuente,
    degradado: comparacion.degradado,
    conservado_anterior: false,
    comparaciones: comparacionesSerializadas,
    resumen_coincidencia: resumenCoincidencia,
    total_verificados: comparacionesSerializadas.length,
    enlaces_descartados: comparacion.enlaces_descartados ?? 0,
    busqueda_profunda: Boolean(comparacion.busqueda_profunda),
    actualizado_en: new Date().toISOString(),
  };
}

async function simularAmortizacionAnalisis(
  usuario,
  analisisId,
  abonoExtraMensual,
  penalizacionAnticipadaPct = 0
) {
  const analisis = await obtenerInstanciaAnalisisPorId(usuario.id, analisisId);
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

  const pctPenalizacion =
    penalizacionAnticipadaPct !== null &&
    penalizacionAnticipadaPct !== undefined &&
    Number.isFinite(Number(penalizacionAnticipadaPct))
      ? Number(penalizacionAnticipadaPct)
      : 0;

  const resultadoMotor = motorFinancieroService.simularAbonoExtra(
    principal,
    Number(analisis.plazo_meses),
    tasaInicial,
    tasaEscalonada,
    mesInicio,
    Number(abonoExtraMensual),
    pctPenalizacion
  );

  const estrategia = await estrategaAmortizacionAgent.generarEstrategiaAmortizacion({
    usuarioId: usuario.id,
    moneda: analisis.moneda,
    abonoExtraMensual: Number(abonoExtraMensual),
    mesCancelacion: resultadoMotor.mesCancelacion,
    mesesReducidos: resultadoMotor.mesesReducidos,
    interesesConAbono: resultadoMotor.interesesConAbono,
    interesesAhorrados: resultadoMotor.interesesAhorrados,
    penalizacionAnticipadaPct: resultadoMotor.penalizacion_anticipada_pct,
    montoPenalizacionEstimada: resultadoMotor.monto_penalizacion_estimada,
    ahorroNetoIntereses: resultadoMotor.ahorro_neto_intereses,
    convieneAbonoNeto: resultadoMotor.conviene_abono_neto,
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
    penalizacion_anticipada_pct: resultadoMotor.penalizacion_anticipada_pct,
    monto_penalizacion_estimada: resultadoMotor.monto_penalizacion_estimada,
    estrategia_ia: textoEstrategia,
  });

  return {
    simulacion: serializarSimulacion(simulacion),
    detalle_motor: resultadoMotor,
    estrategia,
  };
}

module.exports = {
  escanearEtiqueta,
  calcularProyeccionEscalonadaAnalisis,
  serializarComparacion,
  serializarSimulacion,
  serializarAnalisisConProyeccion,
  calcularYGuardarAnalisis,
  listarAnalisisUsuario,
  obtenerAnalisisPorId,
  actualizarAnalisis,
  eliminarAnalisis,
  generarResumenSalud,
  auditarClausulasAnalisis,
  compararPreciosAnalisis,
  simularAmortizacionAnalisis,
};
