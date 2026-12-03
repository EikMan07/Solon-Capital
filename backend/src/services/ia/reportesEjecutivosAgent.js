'use strict';

const { getEnv } = require('../../config/env');
const { AGENTES_TEXTO_CONFIG } = require('./agentesConfig');
const { ejecutarAgenteTexto, registrarBitacoraIa } = require('./groqClient');
const { formatearPorcentaje } = require('../../utils/formatters');

function construirRespaldoEjecutivo(agregados) {
  const dtiPromedioTexto = formatearPorcentaje(agregados.dti_promedio);
  return {
    resumen_ejecutivo: `Resumen operativo agregado: ${agregados.total_analisis} análisis registrados con DTI promedio de ${dtiPromedioTexto} y ${agregados.analisis_criticos} casos en sobreendeudamiento crítico.`,
    tendencias: [
      `Total de usuarios registrados en plataforma: ${agregados.total_usuarios}.`,
      `Casos de asesoría financiera registrados: ${agregados.total_casos_asesoria}.`,
    ],
    alertas_agregadas:
      agregados.analisis_criticos > 0
        ? ['Se observa demanda relevante en el tramo crítico (> 50.00% DTI); monitorear cobertura de asesoría opt-in.']
        : ['Sin concentración crítica relevante en los agregados actuales.'],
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
