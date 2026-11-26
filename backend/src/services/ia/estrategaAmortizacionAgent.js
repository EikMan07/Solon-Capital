'use strict';

const { getEnv } = require('../../config/env');
const { AGENTES_TEXTO_CONFIG } = require('./agentesConfig');
const { ejecutarAgenteTexto, registrarBitacoraIa } = require('./groqClient');

function construirRespaldoEstratega({ moneda, abonoExtraMensual, mesesReducidos, interesesAhorrados, deficitFlujo }) {
  const simbolo = moneda === 'USD' ? 'USD ' : 'CRC ';
  return {
    recomendacion_principal: `Con un abono extraordinario mensual de ${simbolo}${abonoExtraMensual}, reduces el plazo en ${mesesReducidos} meses y ahorras ${simbolo}${interesesAhorrados} en intereses.`,
    pasos_accionables: [
      `Confirma que el abono de ${simbolo}${abonoExtraMensual} se aplique directamente a amortizacion de capital sin penalizacion contractual.`,
      'Realiza el pago extraordinario inmediatamente despues de cancelar la cuota ordinaria mensual.',
    ],
    advertencia_liquidez: deficitFlujo
      ? 'Atencion: tu excedente libre residual actual es ajustado o negativo; prioriza estabilizar tu flujo mensual antes de comprometer abonos extra.'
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
      deficitFlujo,
    });
  }
}

module.exports = {
  generarEstrategiaAmortizacion,
  construirRespaldoEstratega,
};
