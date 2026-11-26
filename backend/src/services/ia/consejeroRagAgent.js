'use strict';

const { getEnv } = require('../../config/env');
const { AGENTES_TEXTO_CONFIG } = require('./agentesConfig');
const { ejecutarAgenteTexto, registrarBitacoraIa } = require('./groqClient');

const RESPUESTA_FAIL_CLOSED =
  'No encontre fichas normativas en la base documental de Solon Capital que respondan con certeza a tu consulta. Por principio de prudencia y gobernanza, no puedo extrapolar normas fuera del corpus verificado.';

function construirRespaldoRag(documentos) {
  const citas = documentos.map((doc) => ({ codigo: doc.codigo, titulo: doc.titulo }));
  const resumen = documentos
    .map((doc) => `- **${doc.codigo} (${doc.titulo})**: ${String(doc.contenido_markdown || '').slice(0, 280)}...`)
    .join('\n');

  return {
    respuesta_markdown: `Resumen informativo basado en las fichas normativas recuperadas:\n\n${resumen}`,
    citas,
    degradado: true,
    fail_closed: false,
  };
}

async function responderConsultaRag({ usuarioId, pregunta, documentos = [], nombreUsuario }) {
  if (!Array.isArray(documentos) || documentos.length === 0) {
    return {
      respuesta_markdown: RESPUESTA_FAIL_CLOSED,
      citas: [],
      degradado: false,
      fail_closed: true,
    };
  }

  const config = AGENTES_TEXTO_CONFIG.AGENTE_5_CONSEJERO_RAG;
  const env = getEnv();
  const fichasPorCodigo = new Map(documentos.map((d) => [d.codigo, d.titulo]));

  try {
    const salida = await ejecutarAgenteTexto({
      usuarioId,
      codigoAgente: config.codigoAgente,
      modelo: env.GROQ_MODEL_TEXT,
      systemPrompt: config.systemPrompt,
      datosEntrada: {
        pregunta,
        fichas_normativas: documentos.map((d) => ({
          codigo: d.codigo,
          titulo: d.titulo,
          categoria: d.categoria,
          contenido_markdown: d.contenido_markdown,
        })),
      },
      schemaSalida: config.schemaSalida,
      maxTokens: config.maxTokens,
      temperature: config.temperature,
      nombreUsuario,
    });

    const citasVerificadas = [];
    const codigosVistos = new Set();
    for (const cita of salida.citas || []) {
      if (fichasPorCodigo.has(cita.codigo) && !codigosVistos.has(cita.codigo)) {
        codigosVistos.add(cita.codigo);
        citasVerificadas.push({
          codigo: cita.codigo,
          titulo: fichasPorCodigo.get(cita.codigo),
        });
      }
    }

    return {
      respuesta_markdown: salida.respuesta_markdown,
      citas: citasVerificadas.length > 0
        ? citasVerificadas
        : documentos.map((d) => ({ codigo: d.codigo, titulo: d.titulo })),
      degradado: false,
      fail_closed: false,
    };
  } catch (err) {
    await registrarBitacoraIa({
      usuarioId,
      codigoAgente: config.codigoAgente,
      modeloGroq: env.GROQ_MODEL_TEXT,
      latenciaMs: 0,
      estado: 'degradado',
      resumenSinPii: 'Respaldo extractivo directo sobre fichas RAG en Agente 5',
    });
    return construirRespaldoRag(documentos);
  }
}

module.exports = {
  responderConsultaRag,
  RESPUESTA_FAIL_CLOSED,
};
