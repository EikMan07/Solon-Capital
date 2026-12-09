const CUOTAS_POR_ANIO = Object.freeze({
  mensual: 12,
  quincenal: 24,
  semanal: 52,
});

export function obtenerCuotasPorAnio(periodicidad) {
  return CUOTAS_POR_ANIO[periodicidad] || 12;
}

export function calcularNumeroCuotas(plazoMeses, periodicidad = 'mensual') {
  const plazo = Number(plazoMeses);
  if (!Number.isFinite(plazo) || plazo <= 0) {
    return 0;
  }
  if (periodicidad === 'quincenal') {
    return Math.max(1, Math.round(plazo * 2));
  }
  if (periodicidad === 'semanal') {
    return Math.max(1, Math.round((plazo * 52) / 12));
  }
  return Math.max(1, Math.round(plazo));
}

function calcularCuotaAnualidadDirecta(montoFinanciado, tasaPeriodica, numeroCuotas) {
  if (tasaPeriodica === 0) {
    return montoFinanciado / numeroCuotas;
  }
  return (montoFinanciado * tasaPeriodica) / (1 - Math.pow(1 + tasaPeriodica, -numeroCuotas));
}

export function despejarTasaAnualImplicita({
  montoFinanciado,
  cuota,
  plazoMeses,
  periodicidad = 'mensual',
}) {
  const principal = Number(montoFinanciado);
  const cuotaVal = Number(cuota);
  const numeroCuotas = calcularNumeroCuotas(plazoMeses, periodicidad);
  const cuotasPorAnio = obtenerCuotasPorAnio(periodicidad);

  if (
    !Number.isFinite(principal) ||
    principal <= 0 ||
    !Number.isFinite(cuotaVal) ||
    cuotaVal <= 0 ||
    numeroCuotas < 1
  ) {
    return {
      tasaAnualNominal: null,
      tasaPeriodica: null,
      coherente: false,
    };
  }

  const totalCuotas = cuotaVal * numeroCuotas;
  if (totalCuotas <= principal + 0.01) {
    return {
      tasaAnualNominal: 0,
      tasaPeriodica: 0,
      coherente: totalCuotas >= principal - 0.01,
    };
  }

  let low = 0;
  let high = 5.0;
  const maxIteraciones = 100;
  const tolerancia = 1e-9;
  let r = 0;

  for (let i = 0; i < maxIteraciones; i += 1) {
    r = (low + high) / 2;
    const cuotaEstimada = calcularCuotaAnualidadDirecta(principal, r, numeroCuotas);
    const diferencia = cuotaEstimada - cuotaVal;
    if (Math.abs(diferencia) <= tolerancia) {
      break;
    }
    if (cuotaEstimada < cuotaVal) {
      low = r;
    } else {
      high = r;
    }
  }

  return {
    tasaAnualNominal: Number((r * cuotasPorAnio * 100).toFixed(4)),
    tasaPeriodica: r,
    coherente: true,
  };
}

export function calcularCuotaPorPlazo({
  montoFinanciado,
  tasaAnualNominal,
  plazoMeses,
  periodicidad = 'mensual',
}) {
  const principal = Number(montoFinanciado);
  const numeroCuotas = calcularNumeroCuotas(plazoMeses, periodicidad);
  const tasaValida =
    tasaAnualNominal !== null &&
    tasaAnualNominal !== undefined &&
    tasaAnualNominal !== '' &&
    Number.isFinite(Number(tasaAnualNominal)) &&
    Number(tasaAnualNominal) >= 0;

  if (!Number.isFinite(principal) || principal <= 0 || numeroCuotas < 1 || !tasaValida) {
    return null;
  }

  const cuotasPorAnio = obtenerCuotasPorAnio(periodicidad);
  const r = Number(tasaAnualNominal) / 100 / cuotasPorAnio;
  const cuotaCalculada = calcularCuotaAnualidadDirecta(principal, r, numeroCuotas);

  return {
    cuota: Number(cuotaCalculada.toFixed(2)),
    numeroCuotas,
    costoTotalCuotas: Number((cuotaCalculada * numeroCuotas).toFixed(2)),
  };
}

export function verificarCoherenciaCuota({
  precioContado,
  prima = 0,
  cuota,
  plazoMeses,
  periodicidad = 'mensual',
}) {
  const precio = Number(precioContado);
  const primaVal = prima !== null && prima !== undefined && prima !== '' ? Number(prima) : 0;
  const cuotaVal = Number(cuota);
  const numeroCuotas = calcularNumeroCuotas(plazoMeses, periodicidad);

  if (
    !Number.isFinite(precio) ||
    precio <= 0 ||
    !Number.isFinite(primaVal) ||
    primaVal < 0 ||
    primaVal >= precio ||
    !Number.isFinite(cuotaVal) ||
    cuotaVal <= 0 ||
    numeroCuotas < 1
  ) {
    return {
      valida: true,
      totalCuotas: 0,
      montoFinanciado: 0,
      numeroCuotas: 0,
    };
  }

  const montoFinanciado = Number((precio - primaVal).toFixed(2));
  const totalCuotas = Number((cuotaVal * numeroCuotas).toFixed(2));

  return {
    valida: totalCuotas >= montoFinanciado - 0.5,
    totalCuotas,
    montoFinanciado,
    numeroCuotas,
  };
}

export function calcularPlazoPorCuota({
  montoFinanciar,
  cuota,
  periodicidad = 'mensual',
  tasaAnualNominal = 0,
}) {
  const principal = Number(montoFinanciar);
  const cuotaVal = Number(cuota);
  const tasa =
    tasaAnualNominal !== null &&
    tasaAnualNominal !== undefined &&
    tasaAnualNominal !== '' &&
    Number.isFinite(Number(tasaAnualNominal)) &&
    Number(tasaAnualNominal) >= 0
      ? Number(tasaAnualNominal)
      : 0;

  if (!Number.isFinite(principal) || principal <= 0 || !Number.isFinite(cuotaVal) || cuotaVal <= 0) {
    return { valido: false, motivo: 'datos_incompletos' };
  }

  const cuotasPorAnio = obtenerCuotasPorAnio(periodicidad);
  let numeroCuotas;

  if (tasa <= 0) {
    numeroCuotas = Math.max(1, Math.ceil(principal / cuotaVal));
  } else {
    const r = tasa / 100 / cuotasPorAnio;
    const interesPeriodico = principal * r;
    if (cuotaVal <= interesPeriodico) {
      return {
        valido: false,
        motivo: 'cuota_menor_interes',
        cuotaMinimaInteres: Number(interesPeriodico.toFixed(2)),
      };
    }
    const factor = 1 - interesPeriodico / cuotaVal;
    if (factor <= 0) {
      return {
        valido: false,
        motivo: 'cuota_menor_interes',
        cuotaMinimaInteres: Number(interesPeriodico.toFixed(2)),
      };
    }
    numeroCuotas = Math.max(1, Math.ceil(-Math.log(factor) / Math.log(1 + r)));
  }

  const plazoMeses = Math.max(1, Math.ceil((numeroCuotas * 12) / cuotasPorAnio));
  if (plazoMeses > 480) {
    return {
      valido: false,
      motivo: 'excede_plazo_maximo',
      plazoCalculado: plazoMeses,
    };
  }

  return {
    valido: true,
    plazoMeses,
    numeroCuotas,
    tasaAnualUsada: tasa,
    totalEstimado: Number((cuotaVal * numeroCuotas).toFixed(2)),
  };
}
