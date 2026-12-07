'use strict';

const { AnalisisCredito, DeudaActual, Usuario } = require('../models');
const { NotFoundError } = require('../utils/errors');
const bccrService = require('./bccrService');
const motorFinancieroService = require('./motorFinancieroService');
const asistenteFinancieroAgent = require('./ia/asistenteFinancieroAgent');
const { enmascararPii } = require('../utils/piiMasker');

const TASAS_REFERENCIALES_EDUCATIVAS = Object.freeze({
  vehiculo: { CRC: 16.0, USD: 9.5 },
  vivienda: { CRC: 10.5, USD: 7.5 },
  educacion: { CRC: 12.0, USD: 8.5 },
  consolidacion: { CRC: 18.0, USD: 11.0 },
  consumo: { CRC: 20.0, USD: 12.5 },
});

const PLAZOS_ESTANDAR_MESES = Object.freeze([12, 24, 36, 48, 60, 72]);

function normalizarTextoPlano(texto) {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function convertirNumeroCr(crudo, multiplicadorTexto = '') {
  if (!crudo) return null;
  let limpio = String(crudo).trim().replace(/\s+/g, '');
  if (!limpio) return null;

  const mult = String(multiplicadorTexto || '').toLowerCase();
  if (mult === 'millones' || mult === 'millon') {
    limpio = limpio.replace(/,/g, '.');
    const val = Number(limpio);
    return Number.isFinite(val) && val > 0 ? val * 1_000_000 : null;
  }

  if (mult === 'mil') {
    if (/^\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?$/.test(limpio)) {
      limpio = limpio.replace(/,/g, '');
    } else if (/^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/.test(limpio)) {
      limpio = limpio.replace(/\./g, '').replace(',', '.');
    } else {
      limpio = limpio.replace(/,/g, '.');
    }
    const val = Number(limpio);
    return Number.isFinite(val) && val > 0 ? val * 1_000 : null;
  }

  if (/^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/.test(limpio)) {
    limpio = limpio.replace(/\./g, '').replace(',', '.');
  } else if (/^\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?$/.test(limpio)) {
    limpio = limpio.replace(/,/g, '');
  } else if (/^\d+,\d{1,2}$/.test(limpio)) {
    limpio = limpio.replace(',', '.');
  }

  const numero = Number(limpio);
  return Number.isFinite(numero) && numero > 0 ? numero : null;
}

function detectarMonedaConsulta(textoNormalizado, monedaPerfil = 'CRC') {
  if (/(?:us\$|\$|usd|dolares?|dolar)\b/i.test(textoNormalizado) || /\$/.test(textoNormalizado)) {
    return 'USD';
  }
  if (/(?:₡|crc|colones?|colon)\b/i.test(textoNormalizado) || /₡/.test(textoNormalizado)) {
    return 'CRC';
  }
  return monedaPerfil === 'USD' ? 'USD' : 'CRC';
}

function detectarProposito(textoNormalizado) {
  if (/\b(?:carro|vehiculo|auto|automovil|moto|motocicleta|pickup|suv)\b/.test(textoNormalizado)) {
    return 'vehiculo';
  }
  if (/\b(?:casa|vivienda|apartamento|lote|hipoteca|construccion)\b/.test(textoNormalizado)) {
    return 'vivienda';
  }
  if (/\b(?:estudiar|estudios?|universidad|maestria|curso|educacion|carrera)\b/.test(textoNormalizado)) {
    return 'educacion';
  }
  if (/\b(?:consolidar|consolidacion|unificar\s+deudas|refundir)\b/.test(textoNormalizado)) {
    return 'consolidacion';
  }
  return 'consumo';
}

function parsearPlazoYLimpiar(textoNormalizado) {
  let textoSinPlazo = textoNormalizado;
  let plazoMeses = null;

  const matchMeses = textoSinPlazo.match(
    /(?:a|en|por|de|plazo(?:\s+de)?)\s*(\d+)\s*meses\b|\b(\d+)\s*meses\b/i
  );
  if (matchMeses) {
    const val = Number(matchMeses[1] || matchMeses[2]);
    textoSinPlazo = textoSinPlazo.replace(matchMeses[0], ' ');
    if (Number.isInteger(val) && val >= 1 && val <= 360) {
      plazoMeses = val;
    }
  } else {
    const matchAnios = textoSinPlazo.match(
      /(?:a|en|por|de|plazo(?:\s+de)?)\s*(\d+)\s*an(?:o|os|io|ios)\b|\b(\d+)\s*an(?:o|os|io|ios)\b/i
    );
    if (matchAnios) {
      const anios = Number(matchAnios[1] || matchAnios[2]);
      const meses = anios * 12;
      textoSinPlazo = textoSinPlazo.replace(matchAnios[0], ' ');
      if (Number.isInteger(meses) && meses >= 1 && meses <= 360) {
        plazoMeses = meses;
      }
    }
  }

  return { plazoMeses, textoSinPlazo };
}

function parsearPrimaYLimpiar(texto) {
  let textoSinPrima = texto;
  let prima = 0;

  const regexPrima =
    /(?:con\s+(?:una\s+)?prima\s+(?:de\s+)?|dando\s+(?:de\s+prima\s+)?|prima\s+(?:de\s+)?)(?:us\$|₡|\$)?\s*(\d+(?:[.,]\d{3})*(?:[.,]\d{1,2})?)\s*(millones?|mil)?(?:\s+(?:de\s+)?prima)?/i;
  const matchPrima = textoSinPrima.match(regexPrima);

  if (matchPrima) {
    const montoPrima = convertirNumeroCr(matchPrima[1], matchPrima[2] || '');
    if (montoPrima !== null && montoPrima >= 0) {
      prima = Number(montoPrima.toFixed(2));
      textoSinPrima = textoSinPrima.replace(matchPrima[0], ' ');
      return { prima, textoSinPrima };
    }
  }

  const regexPrimaInversa =
    /(?:dando|con)\s+(?:us\$|₡|\$)?\s*(\d+(?:[.,]\d{3})*(?:[.,]\d{1,2})?)\s*(millones?|mil)?\s*(?:de\s+)?prima\b/i;
  const matchInversa = textoSinPrima.match(regexPrimaInversa);
  if (matchInversa) {
    const montoPrima = convertirNumeroCr(matchInversa[1], matchInversa[2] || '');
    if (montoPrima !== null && montoPrima >= 0) {
      prima = Number(montoPrima.toFixed(2));
      textoSinPrima = textoSinPrima.replace(matchInversa[0], ' ');
    }
  }

  return { prima, textoSinPrima };
}

/**
 * Extrae de forma determinista el escenario de prestamo o cuota consultado en texto libre.
 */
function extraerEscenarioDeConsulta(mensaje, monedaPerfil = 'CRC') {
  const textoSinPii = enmascararPii(mensaje);
  const normalizado = normalizarTextoPlano(textoSinPii).replace(/\s+/g, ' ').trim();
  if (!normalizado) {
    return null;
  }

  const moneda = detectarMonedaConsulta(normalizado, monedaPerfil);
  const proposito = detectarProposito(normalizado);

  // Remover porcentajes, referencias legales y anios calendario para no confundirlos con montos monetarios
  const sinPorcentajes = normalizado
    .replace(/\d+(?:[.,]\d+)?\s*(?:%|por\s*ciento)/gi, ' ')
    .replace(/\b(?:ley(?:\s+n\.?\s*[oº°]?)?|art(?:iculo|\.)|decreto)\s*\d+(?:-\d+)?/gi, ' ')
    .replace(/\b(?:en|del?|ano|anio)\s+(?:19|20)\d{2}\b/gi, ' ');
  const { plazoMeses, textoSinPlazo } = parsearPlazoYLimpiar(sinPorcentajes);
  const { prima, textoSinPrima } = parsearPrimaYLimpiar(textoSinPlazo);

  const esConsultaCuota =
    /(?:\bcuota\s+(?:de|mensual\s+de)?|\bpagar\s+(?:hasta\s+)?(?:una\s+cuota\s+de\s+)?|\bmensualidad\s+de)\s*(?:us\$|₡|\$)?\s*\d/i.test(
      textoSinPrima
    ) || /\bal\s+mes\b/i.test(textoSinPrima);

  const tieneIntencionFinanciera = /\b(?:prestamo|credito|financiar|carro|vehiculo|casa|vivienda|cuota|comprar|sacar|monto|prima|mensualidad)\b/i.test(
    textoSinPrima
  );

  const regexMonto =
    /(us\$|₡|\$)?\s*(\d+(?:[.,]\d{3})*(?:[.,]\d{1,2})?)\s*(millones?|mil)?\s*(colones?|dolares?|crc|usd)?/gi;

  let montoElegido = null;
  let match;
  while ((match = regexMonto.exec(textoSinPrima)) !== null) {
    const prefijo = match[1] || '';
    const numeroCrudo = match[2] || '';
    const mult = match[3] || '';
    const sufijo = match[4] || '';
    const valor = convertirNumeroCr(numeroCrudo, mult);

    if (valor === null || valor <= 0) {
      continue;
    }

    const tieneAgrupacionMiles = /^\d{1,3}(?:[.,]\d{3})+$/.test(numeroCrudo);
    const tieneContextoMonetario = Boolean(
      prefijo || mult || sufijo || tieneAgrupacionMiles || (tieneIntencionFinanciera && valor >= 5000)
    );
    if (!tieneContextoMonetario) {
      continue;
    }

    montoElegido = Number(valor.toFixed(2));
    break;
  }

  if (montoElegido === null || montoElegido <= 0) {
    return null;
  }

  if (esConsultaCuota && !/\b(?:prestamo|financiar|credito|monto\s+de)\b/i.test(textoSinPrima)) {
    return {
      tipo: 'cuota',
      cuota: montoElegido,
      moneda,
      plazoMeses,
      prima: 0,
      proposito,
    };
  }

  return {
    tipo: 'prestamo',
    monto: montoElegido,
    moneda,
    plazoMeses,
    prima: Number.isFinite(prima) && prima > 0 ? prima : 0,
    proposito,
  };
}

function construirListaPlazosComparativos(plazoSolicitado) {
  if (!Number.isInteger(plazoSolicitado) || plazoSolicitado < 1 || plazoSolicitado > 360) {
    return [24, 36, 60];
  }
  if (plazoSolicitado === 24 || plazoSolicitado === 36 || plazoSolicitado === 60) {
    return [24, 36, 60];
  }

  const candidatos = PLAZOS_ESTANDAR_MESES.filter((p) => p !== plazoSolicitado)
    .sort((a, b) => Math.abs(a - plazoSolicitado) - Math.abs(b - plazoSolicitado))
    .slice(0, 2);

  return [plazoSolicitado, ...candidatos].sort((a, b) => a - b);
}

function proyectarImpactoCuotaEnPresupuesto(contexto, cuotaEnMonedaPrincipal) {
  const tienePerfil = Boolean(contexto.tiene_perfil_configurado) && Number(contexto.ingreso_neto_mensual) > 0;
  const cuotaVal = motorFinancieroService.redondearHalfUp(Number(cuotaEnMonedaPrincipal), 2);

  if (!tienePerfil) {
    const nuevoExcedente = motorFinancieroService.redondearHalfUp(
      Number(contexto.excedente_libre_actual) - cuotaVal,
      2
    );
    return {
      nuevo_dti_pct: 0,
      nuevo_tramo_dti: 'saludable',
      nuevo_excedente_libre: nuevoExcedente,
      viable_presupuesto: false,
    };
  }

  const ingreso = Number(contexto.ingreso_neto_mensual);
  const gastos = Number(contexto.gastos_fijos_mensuales);
  const cuotasVigentes = Number(contexto.total_cuotas_vigentes);
  const servicioTotal = cuotasVigentes + cuotaVal;
  const nuevoDtiPct = motorFinancieroService.redondearHalfUp((servicioTotal / ingreso) * 100, 2);
  const nuevoTramoDti = motorFinancieroService.clasificarTramoDti(nuevoDtiPct);
  const nuevoExcedente = motorFinancieroService.redondearHalfUp(ingreso - gastos - servicioTotal, 2);

  return {
    nuevo_dti_pct: nuevoDtiPct,
    nuevo_tramo_dti: nuevoTramoDti,
    nuevo_excedente_libre: nuevoExcedente,
    viable_presupuesto: nuevoExcedente > 0 && nuevoDtiPct <= 35,
  };
}

/**
 * Calcula escenarios financieros 100% deterministas a partir del contexto del usuario y la consulta.
 */
function calcularEscenariosConversacionales(contexto, escenario) {
  if (!contexto || !escenario) {
    return null;
  }

  const monedaPrincipal = contexto.moneda_principal === 'USD' ? 'USD' : 'CRC';
  const monedaConsulta = escenario.moneda === 'USD' ? 'USD' : 'CRC';
  const tipoCambio = contexto.tipo_cambio || null;
  const proposito = TASAS_REFERENCIALES_EDUCATIVAS[escenario.proposito] ? escenario.proposito : 'consumo';
  const tasaReferencialPct = TASAS_REFERENCIALES_EDUCATIVAS[proposito][monedaPrincipal];

  if (escenario.tipo === 'cuota') {
    const cuotaOriginal = Number(escenario.cuota);
    if (!Number.isFinite(cuotaOriginal) || cuotaOriginal <= 0) {
      return null;
    }

    const cuotaEquivalente =
      monedaConsulta === monedaPrincipal
        ? motorFinancieroService.redondearHalfUp(cuotaOriginal, 2)
        : motorFinancieroService.redondearHalfUp(
            motorFinancieroService.convertirMoneda(cuotaOriginal, monedaConsulta, monedaPrincipal, tipoCambio),
            2
          );

    const impacto = proyectarImpactoCuotaEnPresupuesto(contexto, cuotaEquivalente);

    return {
      tipo: 'cuota',
      es_referencial: true,
      tasa_referencial_anual_pct: tasaReferencialPct,
      moneda: monedaPrincipal,
      moneda_consulta: monedaConsulta,
      cuota_consultada_original: motorFinancieroService.redondearHalfUp(cuotaOriginal, 2),
      cuota_consultada_equivalente: cuotaEquivalente,
      ...impacto,
    };
  }

  const montoOriginal = Number(escenario.monto);
  if (!Number.isFinite(montoOriginal) || montoOriginal <= 0) {
    return null;
  }

  const primaOriginal =
    escenario.prima !== null && escenario.prima !== undefined && Number.isFinite(Number(escenario.prima))
      ? Math.max(0, Number(escenario.prima))
      : 0;

  const montoEnPrincipal =
    monedaConsulta === monedaPrincipal
      ? motorFinancieroService.redondearHalfUp(montoOriginal, 2)
      : motorFinancieroService.redondearHalfUp(
          motorFinancieroService.convertirMoneda(montoOriginal, monedaConsulta, monedaPrincipal, tipoCambio),
          2
        );

  const primaEnPrincipal =
    monedaConsulta === monedaPrincipal
      ? motorFinancieroService.redondearHalfUp(primaOriginal, 2)
      : motorFinancieroService.redondearHalfUp(
          motorFinancieroService.convertirMoneda(primaOriginal, monedaConsulta, monedaPrincipal, tipoCambio),
          2
        );

  const primaEfectiva = primaEnPrincipal < montoEnPrincipal ? primaEnPrincipal : 0;
  const principalFinanciar = motorFinancieroService.redondearHalfUp(montoEnPrincipal - primaEfectiva, 2);

  if (principalFinanciar <= 0) {
    return null;
  }

  const tasaPeriodica = tasaReferencialPct / 100 / 12;
  const plazosLista = construirListaPlazosComparativos(escenario.plazoMeses);

  const plazos = plazosLista.map((meses) => {
    const cuotaRaw = motorFinancieroService.calcularCuotaAnualidad(principalFinanciar, tasaPeriodica, meses);
    const cuotaEstimada = motorFinancieroService.redondearHalfUp(cuotaRaw, 2);
    const costoTotal = motorFinancieroService.redondearHalfUp(primaEfectiva + cuotaEstimada * meses, 2);
    const interesesTotales = motorFinancieroService.redondearHalfUp(Math.max(0, costoTotal - montoEnPrincipal), 2);
    const impacto = proyectarImpactoCuotaEnPresupuesto(contexto, cuotaEstimada);

    return {
      plazo_meses: meses,
      cuota_mensual_estimada: cuotaEstimada,
      intereses_totales_estimados: interesesTotales,
      costo_total_estimado: costoTotal,
      es_plazo_solicitado: Boolean(escenario.plazoMeses && escenario.plazoMeses === meses),
      ...impacto,
    };
  });

  let alternativaConPrima = null;
  const primaObjetivo = motorFinancieroService.redondearHalfUp(montoEnPrincipal * 0.2, 2);
  if (primaEfectiva < primaObjetivo && montoEnPrincipal - primaObjetivo > 0) {
    const nuevoMontoFinanciar = motorFinancieroService.redondearHalfUp(montoEnPrincipal - primaObjetivo, 2);
    const plazoIntermedio =
      plazos.find((p) => p.es_plazo_solicitado) || plazos[Math.min(1, plazos.length - 1)] || plazos[0];
    const mesesAlt = plazoIntermedio.plazo_meses;
    const cuotaPrimaRaw = motorFinancieroService.calcularCuotaAnualidad(
      nuevoMontoFinanciar,
      tasaPeriodica,
      mesesAlt
    );
    const cuotaConPrima = motorFinancieroService.redondearHalfUp(cuotaPrimaRaw, 2);
    const costoTotalConPrima = motorFinancieroService.redondearHalfUp(
      primaObjetivo + cuotaConPrima * mesesAlt,
      2
    );
    const interesesConPrima = motorFinancieroService.redondearHalfUp(
      Math.max(0, costoTotalConPrima - montoEnPrincipal),
      2
    );
    const ahorroInteresesPorPrima = motorFinancieroService.redondearHalfUp(
      Math.max(0, plazoIntermedio.intereses_totales_estimados - interesesConPrima),
      2
    );

    const ahorroMensualSugerido =
      Number(contexto.excedente_libre_actual) > 0
        ? motorFinancieroService.redondearHalfUp(Number(contexto.excedente_libre_actual) * 0.5, 2)
        : 0;
    const faltantePrima = Math.max(0, primaObjetivo - primaEfectiva);
    const mesesAhorroPrima =
      ahorroMensualSugerido > 0 ? Math.ceil(faltantePrima / ahorroMensualSugerido) : null;
    const impactoPrima = proyectarImpactoCuotaEnPresupuesto(contexto, cuotaConPrima);

    alternativaConPrima = {
      prima_sugerida: primaObjetivo,
      porcentaje_prima_sugerido: 20,
      ahorro_mensual_sugerido: ahorroMensualSugerido,
      meses_ahorro_prima: mesesAhorroPrima,
      plazo_meses: mesesAlt,
      nuevo_monto_financiar: nuevoMontoFinanciar,
      cuota_con_prima: cuotaConPrima,
      ahorro_intereses_por_prima: ahorroInteresesPorPrima,
      ...impactoPrima,
    };
  }

  return {
    tipo: 'prestamo',
    es_referencial: true,
    proposito,
    tasa_referencial_anual_pct: tasaReferencialPct,
    moneda: monedaPrincipal,
    moneda_consulta: monedaConsulta,
    monto_solicitado: montoEnPrincipal,
    prima_inicial: primaEfectiva,
    monto_a_financiar: principalFinanciar,
    plazos,
    alternativa_con_prima: alternativaConPrima,
  };
}

/**
 * Obtiene el resumen financiero determinista real y libre de PII del usuario autenticado.
 */
async function obtenerContextoFinancieroUsuario(usuarioId) {
  const usuario = await Usuario.findByPk(usuarioId, {
    attributes: ['id', 'moneda_preferida', 'ingreso_neto_mensual', 'gastos_fijos_mensuales'],
  });

  if (!usuario) {
    throw new NotFoundError('Usuario no encontrado.', 'USUARIO_NO_ENCONTRADO');
  }

  const deudas = await DeudaActual.findAll({
    where: { usuario_id: usuarioId },
    attributes: ['id', 'cuota_mensual', 'moneda', 'activa', 'archivada', 'saldo_pendiente', 'meses_restantes'],
    order: [['id', 'DESC']],
  });

  const deudasActivas = deudas.filter((d) => d.activa === true && d.archivada !== true);
  const deudasPausadas = deudas.filter((d) => d.activa === false && d.archivada !== true);
  const deudasArchivadas = deudas.filter((d) => d.archivada === true);

  const { tipoCambio, tipoCambioDegradado } = await bccrService.obtenerTipoCambioVigente();
  const monedaPrincipal = usuario.moneda_preferida === 'USD' ? 'USD' : 'CRC';
  const monedaOtra = monedaPrincipal === 'CRC' ? 'USD' : 'CRC';

  const tieneIngresoValido =
    usuario.ingreso_neto_mensual !== null &&
    usuario.ingreso_neto_mensual !== undefined &&
    usuario.ingreso_neto_mensual !== '';
  const ingresoNeto = tieneIngresoValido ? Number(usuario.ingreso_neto_mensual) : 0;

  const tieneGastosValido =
    usuario.gastos_fijos_mensuales !== null &&
    usuario.gastos_fijos_mensuales !== undefined &&
    usuario.gastos_fijos_mensuales !== '';
  const gastosFijos = tieneGastosValido ? Number(usuario.gastos_fijos_mensuales) : 0;

  let totalCuotasRaw = 0;
  let totalOtraMonedaRaw = 0;

  for (const deuda of deudasActivas) {
    const cuota = Number(deuda.cuota_mensual);
    const monedaDeuda = deuda.moneda === 'USD' ? 'USD' : 'CRC';
    totalCuotasRaw += motorFinancieroService.convertirMoneda(cuota, monedaDeuda, monedaPrincipal, tipoCambio);
    if (monedaDeuda !== monedaPrincipal) {
      totalOtraMonedaRaw += cuota;
    }
  }

  const totalCuotasVigentes = motorFinancieroService.redondearHalfUp(totalCuotasRaw, 2);
  const tienePerfilConfigurado = Number.isFinite(ingresoNeto) && ingresoNeto > 0;

  let dtiActualPct = 0;
  let tramoDtiActual = 'saludable';
  let excedenteLibreActual;
  let deficitFlujo;

  if (tienePerfilConfigurado) {
    const capacidad = motorFinancieroService.calcularCapacidadPago({
      ingresoNeto,
      gastosFijos,
      monedaPerfil: monedaPrincipal,
      deudasActuales: deudasActivas,
      nuevaCuotaMensual: 0,
      monedaNuevaCuota: monedaPrincipal,
      tipoCambio,
    });
    dtiActualPct = capacidad.dtiPorcentaje;
    tramoDtiActual = capacidad.tramoDti;
    excedenteLibreActual = capacidad.excedenteLibreResidual;
    deficitFlujo = capacidad.deficitFlujo;
  } else {
    excedenteLibreActual = motorFinancieroService.redondearHalfUp(-gastosFijos - totalCuotasVigentes, 2);
    deficitFlujo = excedenteLibreActual <= 0;
  }

  const capacidad25 = tienePerfilConfigurado
    ? Math.max(0, motorFinancieroService.redondearHalfUp(ingresoNeto * 0.25 - totalCuotasVigentes, 2))
    : 0;
  const capacidad35 = tienePerfilConfigurado
    ? Math.max(0, motorFinancieroService.redondearHalfUp(ingresoNeto * 0.35 - totalCuotasVigentes, 2))
    : 0;
  const capacidad50 = tienePerfilConfigurado
    ? Math.max(0, motorFinancieroService.redondearHalfUp(ingresoNeto * 0.5 - totalCuotasVigentes, 2))
    : 0;

  const ultimoAnalisis = await AnalisisCredito.findOne({
    where: { usuario_id: usuarioId },
    attributes: [
      'moneda',
      'precio_contado',
      'cuota',
      'plazo_meses',
      'costo_total_real',
      'tasa_efectiva_anual',
      'dti_porcentaje',
    ],
    order: [['created_at', 'DESC']],
  });

  const ultimoAnalisisAnonimo = ultimoAnalisis
    ? {
        moneda: ultimoAnalisis.moneda,
        precio_contado: Number(ultimoAnalisis.precio_contado),
        cuota: Number(ultimoAnalisis.cuota),
        plazo_meses: Number(ultimoAnalisis.plazo_meses),
        costo_total_real: Number(ultimoAnalisis.costo_total_real),
        tasa_anual_efectiva: Number(ultimoAnalisis.tasa_efectiva_anual),
        dti_porcentaje: Number(ultimoAnalisis.dti_porcentaje),
      }
    : null;

  return {
    moneda_principal: monedaPrincipal,
    tiene_perfil_configurado: tienePerfilConfigurado,
    ingreso_neto_mensual: motorFinancieroService.redondearHalfUp(ingresoNeto, 2),
    gastos_fijos_mensuales: motorFinancieroService.redondearHalfUp(gastosFijos, 2),
    total_cuotas_vigentes: totalCuotasVigentes,
    excedente_libre_actual: excedenteLibreActual,
    deficit_flujo: deficitFlujo,
    dti_actual_pct: dtiActualPct,
    tramo_dti_actual: tramoDtiActual,
    capacidad_cuota_saludable_25: capacidad25,
    capacidad_cuota_prudente_35: capacidad35,
    capacidad_cuota_limite_50: capacidad50,
    exposicion_otra_moneda: {
      moneda_otra: monedaOtra,
      total_otra_moneda: motorFinancieroService.redondearHalfUp(totalOtraMonedaRaw, 2),
    },
    conteo_deudas: {
      activas: deudasActivas.length,
      pausadas: deudasPausadas.length,
      archivadas: deudasArchivadas.length,
    },
    resumen_deudas_anonimo: deudasActivas.slice(0, 10).map((d) => ({
      cuota_mensual: Number(d.cuota_mensual),
      moneda: d.moneda === 'USD' ? 'USD' : 'CRC',
      saldo_pendiente:
        d.saldo_pendiente !== null && d.saldo_pendiente !== undefined ? Number(d.saldo_pendiente) : null,
      meses_restantes:
        d.meses_restantes !== null && d.meses_restantes !== undefined ? Number(d.meses_restantes) : null,
    })),
    ultimo_analisis_anonimo: ultimoAnalisisAnonimo,
    tipo_cambio: {
      fecha: tipoCambio.fecha,
      compra_usd: Number(tipoCambio.compra_usd),
      venta_usd: Number(tipoCambio.venta_usd),
      dato_por_validar: Boolean(tipoCambioDegradado),
    },
  };
}

/**
 * Orquesta el diagnostico determinista, simulacion de escenario y respuesta conversacional.
 */
async function conversarConAsistente(usuario, { mensaje, historial = [] }) {
  const consultaLimpia = String(mensaje || '').trim();
  const consultaEnmascarada = enmascararPii(consultaLimpia, {
    nombreUsuario: usuario.nombre || '',
  });
  const piiProtegida = consultaEnmascarada !== consultaLimpia;

  const contexto = await obtenerContextoFinancieroUsuario(usuario.id);
  const escenario = extraerEscenarioDeConsulta(mensaje, contexto.moneda_principal);
  const simulacionEscenario = escenario ? calcularEscenariosConversacionales(contexto, escenario) : null;

  const resultadoIa = await asistenteFinancieroAgent.responderConsultaFinanciera({
    usuarioId: usuario.id,
    nombreUsuario: usuario.nombre || '',
    mensaje,
    historial,
    contexto,
    simulacionEscenario,
  });

  return {
    respuesta: resultadoIa.respuesta,
    recomendaciones: resultadoIa.recomendaciones,
    siguiente_pregunta_sugerida: resultadoIa.siguiente_pregunta_sugerida,
    degradado: resultadoIa.degradado,
    pii_protegida: piiProtegida,
    contexto_financiero: contexto,
    simulacion_escenario: simulacionEscenario,
  };
}

module.exports = {
  TASAS_REFERENCIALES_EDUCATIVAS,
  extraerEscenarioDeConsulta,
  calcularEscenariosConversacionales,
  obtenerContextoFinancieroUsuario,
  conversarConAsistente,
};
