'use strict';

const { getEnv } = require('../../config/env');
const { AGENTES_TEXTO_CONFIG } = require('./agentesConfig');
const { ejecutarAgenteTexto, registrarBitacoraIa } = require('./groqClient');

function construirRespaldoCumplimiento(metricasGobernanza) {
  const fallos = metricasGobernanza.ejecuciones_error_o_rate_limit || 0;
  return {
    estado_general: fallos > 0 ? 'Con observaciones operativas' : 'Conforme sin incidentes críticos',
    hallazgos: [
      `Ejecuciones IA registradas: ${metricasGobernanza.total_ejecuciones_ia} (fallos o límite de tasa: ${fallos}).`,
      `Consentimientos legales anonimizados tras baja: ${metricasGobernanza.consentimientos_anonimizados}.`,
      `Solicitudes de eliminación ejecutadas: ${metricasGobernanza.total_eliminaciones}.`,
    ],
    recomendaciones_gobernanza: [
      'Verificar periódicamente la latencia y cuotas de Groq en bitácora de agentes IA sin almacenar datos personales.',
      'Confirmar que toda solicitud de eliminación completada sin correo sea auditada en control de calidad.',
    ],
    degradado: true,
  };
}

async function generarReporteCumplimientoIa({ usuarioId, metricasGobernanza }) {
  const config = AGENTES_TEXTO_CONFIG.AGENTE_8_CUMPLIMIENTO;
  const env = getEnv();

  try {
    const salida = await ejecutarAgenteTexto({
      usuarioId,
      codigoAgente: config.codigoAgente,
      modelo: env.GROQ_MODEL_TEXT,
      systemPrompt: config.systemPrompt,
      datosEntrada: metricasGobernanza,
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
      resumenSinPii: 'Plantilla de respaldo aplicada en Agente 8',
    });
    return construirRespaldoCumplimiento(metricasGobernanza);
  }
}

module.exports = {
  generarReporteCumplimientoIa,
  construirRespaldoCumplimiento,
};
