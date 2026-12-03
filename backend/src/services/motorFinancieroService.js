'use strict';

const { ValidationError } = require('../utils/errors');

const PERIODOS_POR_ANIO = Object.freeze({
  mensual: 12,
  quincenal: 24,
  semanal: 52,
});

function asegurarNumero(valor, nombreCampo) {
  const num = Number(valor);
  if (valor === null || valor === undefined || valor === '' || !Number.isFinite(num)) {
    throw new ValidationError(`Valor numerico invalido para ${nombreCampo}.`, 'DATO_NUMERICO_INVALIDO');
  }
  return num;
}

/**
 * Redondeo determinista HALF_UP a la cantidad de decimales indicada.
 */
function redondearHalfUp(valor, decimales = 2) {
  const num = asegurarNumero(valor, 'valor');
  const dec = Number.isInteger(decimales) && decimales >= 0 ? decimales : 2;
  const factor = Math.pow(10, dec);
  const signo = num < 0 ? -1 : 1;
  const redondeado = (signo * Math.floor(Math.abs(num) * factor + 0.5 + 1e-12)) / factor;
  return Object.is(redondeado, -0) ? 0 : redondeado;
}

function obtenerPeriodosPorAnio(periodicidad) {
  const periodos = PERIODOS_POR_ANIO[periodicidad];
  if (!periodos) {
    throw new ValidationError(`Periodicidad no soportada: ${periodicidad}.`, 'PERIODICIDAD_INVALIDA');
  }
  return periodos;
}

function calcularNumeroCuotas(plazoMeses, periodicidad) {
  const meses = asegurarNumero(plazoMeses, 'plazoMeses');
  if (!Number.isInteger(meses) || meses <= 0) {
    throw new ValidationError('plazoMeses debe ser un entero positivo.', 'PLAZO_INVALIDO');
  }

  if (periodicidad === 'mensual') return meses;
  if (periodicidad === 'quincenal') return meses * 2;
  if (periodicidad === 'semanal') return Math.round((meses * 52) / 12);

  throw new ValidationError(`Periodicidad no soportada: ${periodicidad}.`, 'PERIODICIDAD_INVALIDA');
}

function normalizarCuotaMensual(cuota, periodicidad) {
  const cuotaNum = asegurarNumero(cuota, 'cuota');
  if (cuotaNum < 0) {
    throw new ValidationError('La cuota no puede ser negativa.', 'CUOTA_INVALIDA');
  }

  if (periodicidad === 'mensual') return redondearHalfUp(cuotaNum, 2);
  if (periodicidad === 'quincenal') return redondearHalfUp(cuotaNum * 2, 2);
  if (periodicidad === 'semanal') return redondearHalfUp(cuotaNum * (52 / 12), 2);

  throw new ValidationError(`Periodicidad no soportada: ${periodicidad}.`, 'PERIODICIDAD_INVALIDA');
}

function calcularCostoTotal(precioContado, prima, cuota, numeroCuotas) {
  const precio = asegurarNumero(precioContado, 'precioContado');
  const primaVal = prima !== undefined && prima !== null ? asegurarNumero(prima, 'prima') : 0;
  const cuotaVal = asegurarNumero(cuota, 'cuota');
  const cuotasVal = asegurarNumero(numeroCuotas, 'numeroCuotas');

  if (precio <= 0 || primaVal < 0 || primaVal >= precio || cuotaVal <= 0 || cuotasVal <= 0) {
    throw new ValidationError('Parametros invalidos para calcular costo total.', 'PARAMETROS_CREDITO_INVALIDOS');
  }

  const costoTotalReal = redondearHalfUp(primaVal + cuotaVal * cuotasVal, 2);
  const interesesTotales = redondearHalfUp(costoTotalReal - precio, 2);

  return {
    costoTotalReal,
    interesesTotales,
  };
}

function calcularValorPresenteAnualidad(cuota, tasaPeriodica, numeroCuotas) {
  if (tasaPeriodica === 0) {
    return cuota * numeroCuotas;
  }
  return (cuota * (1 - Math.pow(1 + tasaPeriodica, -numeroCuotas))) / tasaPeriodica;
}

/**
 * Resuelve P = C * (1 - (1 + r)^(-n)) / r por biseccion acotada en [0, 5.0].
 */
function despejarTirImplicita(principal, cuota, numeroCuotas, periodosAnio = 12) {
  const principalVal = asegurarNumero(principal, 'principal');
  const cuotaVal = asegurarNumero(cuota, 'cuota');
  const nVal = asegurarNumero(numeroCuotas, 'numeroCuotas');
  const pAnio = asegurarNumero(periodosAnio, 'periodosAnio');

  if (principalVal <= 0 || cuotaVal <= 0 || nVal <= 0 || pAnio <= 0) {
    throw new ValidationError('Parametros invalidos para despejar TIR implicita.', 'TIR_PARAMETROS_INVALIDOS');
  }

  if (cuotaVal * nVal <= principalVal) {
    return {
      tasaPeriodica: 0,
      tasaAnualNominal: 0,
      tasaEfectivaAnual: 0,
    };
  }

  let low = 0;
  let high = 5.0;
  const tolerancia = 1e-7;
  const maxIteraciones = 100;
  let r = 0;

  for (let i = 0; i < maxIteraciones; i += 1) {
    r = (low + high) / 2;
    const vp = calcularValorPresenteAnualidad(cuotaVal, r, nVal);
    const diferencia = vp - principalVal;

    if (Math.abs(diferencia) <= tolerancia) {
      break;
    }
    if (diferencia > 0) {
      low = r;
    } else {
      high = r;
    }
  }

  const tasaAnualNominal = redondearHalfUp(r * pAnio * 100, 2);
  const tasaEfectivaAnual = redondearHalfUp((Math.pow(1 + r, pAnio) - 1) * 100, 2);

  return {
    tasaPeriodica: r,
    tasaAnualNominal,
    tasaEfectivaAnual,
  };
}

function calcularCuotaAnualidad(principal, tasaPeriodica, numeroCuotas) {
  if (numeroCuotas <= 0) {
    return 0;
  }
  if (tasaPeriodica === 0) {
    return principal / numeroCuotas;
  }
  return principal * (tasaPeriodica / (1 - Math.pow(1 + tasaPeriodica, -numeroCuotas)));
}

function ejecutarCalendarioEscalonadoInterno(
  principal,
  plazoMeses,
  tasaInicialAnual,
  tasaEscalonadaAnual,
  mesInicioEscalonada
) {
  const principalVal = asegurarNumero(principal, 'principal');
  const meses = asegurarNumero(plazoMeses, 'plazoMeses');
  const tasa1 = asegurarNumero(tasaInicialAnual, 'tasaInicialAnual');
  const tasa2 = asegurarNumero(tasaEscalonadaAnual, 'tasaEscalonadaAnual');
  const mesInicio = asegurarNumero(mesInicioEscalonada, 'mesInicioEscalonada');

  if (
    principalVal <= 0 ||
    !Number.isInteger(meses) ||
    meses <= 1 ||
    tasa1 < 0 ||
    tasa2 < 0 ||
    !Number.isInteger(mesInicio) ||
    mesInicio <= 1 ||
    mesInicio > meses
  ) {
    throw new ValidationError('Parametros invalidos para proyeccion de tasa escalonada.', 'TASA_ESCALONADA_INVALIDA');
  }

  const r1 = tasa1 / 100 / 12;
  const r2 = tasa2 / 100 / 12;
  const cuota1 = calcularCuotaAnualidad(principalVal, r1, meses);

  let saldo = principalVal;
  let intereses = 0;

  for (let mes = 1; mes < mesInicio; mes += 1) {
    const interesMes = saldo * r1;
    intereses += interesMes;
    saldo -= cuota1 - interesMes;
  }

  const saldoTransicion = Math.max(0, saldo);
  const mesesRestantes = meses - (mesInicio - 1);
  const cuota2 = calcularCuotaAnualidad(saldoTransicion, r2, mesesRestantes);

  for (let mes = mesInicio; mes <= meses; mes += 1) {
    const interesMes = saldo * r2;
    intereses += interesMes;
    saldo -= cuota2 - interesMes;
  }

  return {
    r1,
    r2,
    cuota1,
    cuota2,
    saldoTransicion,
    intereses,
  };
}

function proyectarTasaEscalonada(
  principal,
  plazoMeses,
  tasaInicialAnual,
  tasaEscalonadaAnual,
  mesInicioEscalonada
) {
  const base = ejecutarCalendarioEscalonadoInterno(
    principal,
    plazoMeses,
    tasaInicialAnual,
    tasaEscalonadaAnual,
    mesInicioEscalonada
  );

  return {
    cuotaPromocional: redondearHalfUp(base.cuota1, 2),
    saldoEnTransicion: redondearHalfUp(base.saldoTransicion, 2),
    cuotaEscalonada: redondearHalfUp(base.cuota2, 2),
    interesesSinAbono: redondearHalfUp(base.intereses, 2),
  };
}

function simularAbonoExtra(
  principal,
  plazoMeses,
  tasaInicialAnual,
  tasaEscalonadaAnual,
  mesInicioEscalonada,
  abonoExtraMensual,
  penalizacionAnticipadaPct = 0
) {
  const principalVal = asegurarNumero(principal, 'principal');
  const meses = asegurarNumero(plazoMeses, 'plazoMeses');
  const tasa1 = asegurarNumero(tasaInicialAnual, 'tasaInicialAnual');
  const abonoExtra = asegurarNumero(abonoExtraMensual, 'abonoExtraMensual');

  if (principalVal <= 0 || !Number.isInteger(meses) || meses <= 0 || tasa1 < 0 || abonoExtra < 0) {
    throw new ValidationError('Parametros invalidos para simular abono extra.', 'SIMULACION_INVALIDA');
  }

  const pctPenalizacion =
    penalizacionAnticipadaPct !== null &&
    penalizacionAnticipadaPct !== undefined &&
    penalizacionAnticipadaPct !== '' &&
    Number.isFinite(Number(penalizacionAnticipadaPct))
      ? Math.min(50, Math.max(0, Number(penalizacionAnticipadaPct)))
      : 0;

  const tieneEscalonada =
    mesInicioEscalonada !== undefined &&
    mesInicioEscalonada !== null &&
    tasaEscalonadaAnual !== undefined &&
    tasaEscalonadaAnual !== null;

  let r1;
  let r2;
  let cuota1;
  let cuota2;
  let mesCorte;
  let interesesBaseRaw;

  if (tieneEscalonada) {
    const base = ejecutarCalendarioEscalonadoInterno(
      principalVal,
      meses,
      tasa1,
      tasaEscalonadaAnual,
      mesInicioEscalonada
    );
    r1 = base.r1;
    r2 = base.r2;
    cuota1 = base.cuota1;
    cuota2 = base.cuota2;
    mesCorte = Number(mesInicioEscalonada);
    interesesBaseRaw = base.intereses;
  } else {
    r1 = tasa1 / 100 / 12;
    r2 = r1;
    cuota1 = calcularCuotaAnualidad(principalVal, r1, meses);
    cuota2 = cuota1;
    mesCorte = meses + 1;
    interesesBaseRaw = Math.max(0, cuota1 * meses - principalVal);
  }

  let saldo = principalVal;
  let interesesConAbonoRaw = 0;
  let totalAbonoExtraAplicado = 0;
  let mesCancelacion = 0;

  for (let mes = 1; mes <= meses && saldo > 0.005; mes += 1) {
    const tasaPeriodo = mes < mesCorte ? r1 : r2;
    const cuotaOrdinaria = mes < mesCorte ? cuota1 : cuota2;
    const interesMes = saldo * tasaPeriodo;
    interesesConAbonoRaw += interesMes;

    const amortizacionOrdinaria = Math.max(0, cuotaOrdinaria - interesMes);
    const saldoDespuesOrdinario = Math.max(0, saldo - amortizacionOrdinaria);
    const extraAplicadoMes = Math.min(saldoDespuesOrdinario, abonoExtra);
    totalAbonoExtraAplicado += extraAplicadoMes;
    const pagoCapital = Math.min(saldo, amortizacionOrdinaria + extraAplicadoMes);
    saldo -= pagoCapital;
    mesCancelacion = mes;
  }

  const interesesSinAbono = redondearHalfUp(interesesBaseRaw, 2);
  const interesesConAbono = redondearHalfUp(interesesConAbonoRaw, 2);
  const interesesAhorrados = redondearHalfUp(Math.max(0, interesesSinAbono - interesesConAbono), 2);
  const mesesReducidos = Math.max(0, meses - mesCancelacion);

  const penalizacionRedondeada = redondearHalfUp(pctPenalizacion, 2);
  const montoPenalizacionEstimada = redondearHalfUp(
    totalAbonoExtraAplicado * (penalizacionRedondeada / 100),
    2
  );
  const ahorroNetoIntereses = redondearHalfUp(
    interesesAhorrados - montoPenalizacionEstimada,
    2
  );
  const convieneAbonoNeto = ahorroNetoIntereses > 0;

  return {
    mesCancelacion,
    mesesReducidos,
    interesesConAbono,
    interesesAhorrados,
    penalizacion_anticipada_pct: penalizacionRedondeada,
    monto_penalizacion_estimada: montoPenalizacionEstimada,
    ahorro_neto_intereses: ahorroNetoIntereses,
    conviene_abono_neto: convieneAbonoNeto,
  };
}

function convertirMoneda(monto, monedaOrigen, monedaDestino, tipoCambio) {
  const valor = asegurarNumero(monto, 'monto');
  if (monedaOrigen === monedaDestino) {
    return valor;
  }

  const compraUsd = tipoCambio ? Number(tipoCambio.compra_usd) : NaN;
  const ventaUsd = tipoCambio ? Number(tipoCambio.venta_usd) : NaN;

  if (!Number.isFinite(compraUsd) || compraUsd <= 0 || !Number.isFinite(ventaUsd) || ventaUsd <= 0) {
    throw new ValidationError('Tipo de cambio BCCR invalido para conversion monetaria.', 'TIPO_CAMBIO_INVALIDO');
  }

  if (monedaOrigen === 'USD' && monedaDestino === 'CRC') {
    return valor * ventaUsd;
  }
  if (monedaOrigen === 'CRC' && monedaDestino === 'USD') {
    return valor / compraUsd;
  }

  throw new ValidationError(`Conversion monetaria no soportada: ${monedaOrigen} -> ${monedaDestino}.`, 'MONEDA_INVALIDA');
}

function clasificarTramoDti(dtiPorcentaje) {
  if (dtiPorcentaje <= 25.0) return 'saludable';
  if (dtiPorcentaje <= 35.0) return 'precaucion';
  if (dtiPorcentaje <= 50.0) return 'riesgo_alto';
  return 'sobreendeudamiento_critico';
}

function calcularCapacidadPago({
  ingresoNeto,
  gastosFijos = 0,
  monedaPerfil = 'CRC',
  deudasActuales = [],
  nuevaCuotaMensual = 0,
  monedaNuevaCuota = monedaPerfil,
  tipoCambio,
}) {
  const ingreso = ingresoNeto !== undefined && ingresoNeto !== null ? Number(ingresoNeto) : NaN;
  if (!Number.isFinite(ingreso) || ingreso <= 0) {
    throw new ValidationError(
      'El ingreso neto mensual debe ser mayor a cero para calcular la capacidad de pago.',
      'INGRESO_REQUERIDO'
    );
  }

  const gastos = gastosFijos !== undefined && gastosFijos !== null ? asegurarNumero(gastosFijos, 'gastosFijos') : 0;
  if (gastos < 0) {
    throw new ValidationError('Los gastos fijos no pueden ser negativos.', 'GASTOS_INVALIDOS');
  }

  const cuotaNueva =
    nuevaCuotaMensual !== undefined && nuevaCuotaMensual !== null
      ? asegurarNumero(nuevaCuotaMensual, 'nuevaCuotaMensual')
      : 0;
  if (cuotaNueva < 0) {
    throw new ValidationError('La nueva cuota mensual no puede ser negativa.', 'CUOTA_INVALIDA');
  }

  let deudasMensualesRaw = 0;
  for (const deuda of deudasActuales) {
    if (deuda && deuda.activa !== false && deuda.archivada !== true) {
      const monto = asegurarNumero(deuda.cuota_mensual, 'deuda.cuota_mensual');
      const monedaDeuda = deuda.moneda || monedaPerfil;
      deudasMensualesRaw += convertirMoneda(monto, monedaDeuda, monedaPerfil, tipoCambio);
    }
  }

  const nuevaCuotaEquivalenteRaw = convertirMoneda(cuotaNueva, monedaNuevaCuota, monedaPerfil, tipoCambio);
  const servicioDeudaTotal = deudasMensualesRaw + nuevaCuotaEquivalenteRaw;
  const dtiPorcentaje = redondearHalfUp((servicioDeudaTotal / ingreso) * 100, 2);
  const tramoDti = clasificarTramoDti(dtiPorcentaje);
  const excedenteLibreResidual = redondearHalfUp(ingreso - gastos - servicioDeudaTotal, 2);
  const deficitFlujo = excedenteLibreResidual <= 0;

  return {
    dtiPorcentaje,
    tramoDti,
    excedenteLibreResidual,
    deficitFlujo,
    deudasMensualesEquivalente: redondearHalfUp(deudasMensualesRaw, 2),
    nuevaCuotaEquivalente: redondearHalfUp(nuevaCuotaEquivalenteRaw, 2),
  };
}

module.exports = {
  redondearHalfUp,
  obtenerPeriodosPorAnio,
  calcularNumeroCuotas,
  normalizarCuotaMensual,
  calcularCostoTotal,
  despejarTirImplicita,
  calcularCuotaAnualidad,
  proyectarTasaEscalonada,
  simularAbonoExtra,
  convertirMoneda,
  clasificarTramoDti,
  calcularCapacidadPago,
};
