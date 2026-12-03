'use strict';

const { getEnv } = require('../../config/env');
const { AGENTES_TEXTO_CONFIG } = require('./agentesConfig');
const { ejecutarAgenteTexto, registrarBitacoraIa } = require('./groqClient');
const { formatearMonto } = require('../../utils/formatters');

function construirRespaldoEstratega({
  moneda,
  abonoExtraMensual,
  mesesReducidos,
  interesesAhorrados,
  penalizacionAnticipadaPct = 0,
  montoPenalizacionEstimada = 0,
  ahorroNetoIntereses = interesesAhorrados,
  convieneAbonoNeto = Number(ahorroNetoIntereses) > 0,
  deficitFlujo,
}) {
  const monedaFinal = moneda === 'USD' ? 'USD' : 'CRC';
  const abonoTexto = formatearMonto(abonoExtraMensual, monedaFinal);
  const ahorroTexto = formatearMonto(interesesAhorrados, monedaFinal);
  const penalizacionTexto = formatearMonto(montoPenalizacionEstimada, monedaFinal);
  const ahorroNetoTexto = formatearMonto(ahorroNetoIntereses, monedaFinal);
  const etiquetaMeses = Number(mesesReducidos) === 1 ? '1 mes' : `${mesesReducidos} meses`;

  if (Number(penalizacionAnticipadaPct) > 0) {
    const recomendacionPrincipal = convieneAbonoNeto
      ? `Con un abono extraordinario mensual de ${abonoTexto}, reduces el plazo en ${etiquetaMeses}, ahorras ${ahorroTexto} brutos en intereses y tras descontar la penalización estimada de ${penalizacionTexto} obtienes un ahorro neto de ${ahorroNetoTexto}.`
      : `Con la penalización del ${Number(penalizacionAnticipadaPct)}% estimada en ${penalizacionTexto}, la comisión iguala o supera los intereses brutos ahorrados de ${ahorroTexto}, por lo que conviene esperar a liquidar sin multa o negociar una condonación.`;

    return {
      recomendacion_principal: recomendacionPrincipal,
      pasos_accionables: convieneAbonoNeto
        ? [
            `Verifica por escrito que la comisión por pago anticipado no exceda el ${Number(penalizacionAnticipadaPct)}% estimado antes de abonar ${abonoTexto}.`,
            'Realiza el pago extraordinario inmediatamente después de cancelar la cuota ordinaria mensual.',
          ]
        : [
            'Evita abonar extraordinariamente bajo esta penalización vigente porque el beneficio neto no es favorable.',
            'Reserva el monto en una cuenta líquida separada para cancelar en el momento en que termine el período de comisión.',
          ],
      advertencia_liquidez: deficitFlujo
        ? 'Atención: tu excedente libre residual actual es ajustado o negativo; prioriza estabilizar tu flujo mensual antes de comprometer abonos extra.'
        : 'Mantener un fondo de emergencia equivalente a tus gastos fijos evita recurrir a nuevo endeudamiento.',
      degradado: true,
    };
  }

  return {
    recomendacion_principal: `Con un abono extraordinario mensual de ${abonoTexto}, reduces el plazo en ${etiquetaMeses} y ahorras ${ahorroTexto} en intereses.`,
    pasos_accionables: [
      `Confirma que el abono de ${abonoTexto} se aplique directamente a amortización de capital sin penalización contractual.`,
      'Realiza el pago extraordinario inmediatamente después de cancelar la cuota ordinaria mensual.',
    ],
    advertencia_liquidez: deficitFlujo
      ? 'Atención: tu excedente libre residual actual es ajustado o negativo; prioriza estabilizar tu flujo mensual antes de comprometer abonos extra.'
      : 'Mantener un fondo de emergencia equivalente a tus gastos fijos evita recurrir a nuevo endeudamiento.',
    degradado: true,
  };
}

async function generarEstrategiaAmortizacion({
  usuarioId,
  moneda,
  abonoExtraMensual,
  mesCancelacion,
  mesesReducidos,
  interesesConAbono,
  interesesAhorrados,
  penalizacionAnticipadaPct = 0,
  montoPenalizacionEstimada = 0,
  ahorroNetoIntereses = interesesAhorrados,
  convieneAbonoNeto = Number(ahorroNetoIntereses) > 0,
  excedenteLibreResidual,
  deficitFlujo,
}) {
  const config = AGENTES_TEXTO_CONFIG.AGENTE_4_ESTRATEGA;
  const env = getEnv();

  const metricas = {
    moneda,
    abono_extra_mensual: abonoExtraMensual,
    mes_cancelacion: mesCancelacion,
    meses_reducidos: mesesReducidos,
    intereses_con_abono: interesesConAbono,
    intereses_ahorrados: interesesAhorrados,
    penalizacion_anticipada_pct: penalizacionAnticipadaPct,
    monto_penalizacion_estimada: montoPenalizacionEstimada,
    ahorro_neto_intereses: ahorroNetoIntereses,
    conviene_abono_neto: convieneAbonoNeto,
    excedente_libre_residual: excedenteLibreResidual,
    deficit_flujo: deficitFlujo,
  };

  try {
    const salida = await ejecutarAgenteTexto({
      usuarioId,
      codigoAgente: config.codigoAgente,
      modelo: env.GROQ_MODEL_TEXT,
      systemPrompt: config.systemPrompt,
      datosEntrada: metricas,
      schemaSalida: config.schemaSalida,
      maxTokens: config.maxTokens,
      temperature: config.temperature,
    });
    return { ...salida, degradado: false };
  } catch (err) {
    await registrarBitacoraIa({
      usuarioId,
      codigoAgente: config.codigoAgente,
      modeloGroq: env.GROQ_MODEL_TEXT,
      latenciaMs: 0,
      estado: 'degradado',
      resumenSinPii: 'Plantilla determinista de respaldo aplicada en Agente 4',
    });
    return construirRespaldoEstratega({
      moneda,
      abonoExtraMensual,
      mesesReducidos,
      interesesAhorrados,
      penalizacionAnticipadaPct,
      montoPenalizacionEstimada,
      ahorroNetoIntereses,
      convieneAbonoNeto,
      deficitFlujo,
    });
  }
}

module.exports = {
  generarEstrategiaAmortizacion,
  construirRespaldoEstratega,
};
