'use strict';

const { getEnv } = require('../../config/env');
const { AGENTES_TEXTO_CONFIG } = require('./agentesConfig');
const { ejecutarAgenteTexto, registrarBitacoraIa } = require('./groqClient');

function construirRespaldoEjecutivo(agregados) {
  return {
    resumen_ejecutivo: `Resumen operativo agregado: ${agregados.total_analisis} analisis registrados con DTI promedio de ${agregados.dti_promedio}% y ${agregados.analisis_criticos} casos en sobreendeudamiento critico.`,
    tendencias: [
      `Total de usuarios registrados en plataforma: ${agregados.total_usuarios}.`,
      `Casos de asesoria financiera registrados: ${agregados.total_casos_asesoria}.`,
    ],
    alertas_agregadas:
      agregados.analisis_criticos > 0
        ? ['Se observa demanda relevante en el tramo critico (> 50% DTI); monitorear cobertura de asesoria opt-in.']
        : ['Sin concentracion critica relevante en los agregados actuales.'],
    degradado: true,
  };
}

async function generarReporteEjecutivoIa({ usuarioId, agregados }) {
  const config = AGENTES_TEXTO_CONFIG.AGENTE_7_REPORTES;
  const env = getEnv();

  try {
    const salida = await ejecutarAgenteTexto({
      usuarioId,
      codigoAgente: config.codigoAgente,
      modelo: env.GROQ_MODEL_TEXT,
      systemPrompt: config.systemPrompt,
      datosEntrada: agregados,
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
      resumenSinPii: 'Plantilla de respaldo aplicada en Agente 7',
    });
    return construirRespaldoEjecutivo(agregados);
  }
}

module.exports = {
  generarReporteEjecutivoIa,
  construirRespaldoEjecutivo,
};
