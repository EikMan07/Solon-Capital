'use strict';

const { getEnv } = require('../../config/env');
const { AGENTES_TEXTO_CONFIG } = require('./agentesConfig');
const { ejecutarAgenteTexto, registrarBitacoraIa } = require('./groqClient');

const RESPUESTA_FAIL_CLOSED =
  'No se encontraron referencias normativas verificadas de Costa Rica para responder con certeza a su consulta. Para proteger la exactitud de la orientación, este consejero responde únicamente temas respaldados por normativa costarricense sobre crédito, consumo y protección de datos.';

/**
 * Sanitiza la prosa normativa eliminando objetos JSON embebidos, unificando el ordinal N.º
 * y separando palabras legales pegadas a digitos sin destruir saltos de parrafo.
 */
function limpiarTextoNormativo(texto) {
  return String(texto || '')
    .replace(/\(\s*\{\s*"codigo"[\s\S]*?\}\s*\)/gi, '')
    .replace(/\{\s*"codigo"[\s\S]*?\}/gi, '')
    .replace(/\bN\.\s*°\s*(\d+)/gi, 'N.º $1')
    .replace(/\bN\.\s*º\s*(\d+)/gi, 'N.º $1')
    .replace(/\b(art[ií]culo|inciso|numeral|cap[ií]tulo|ley)\s*(\d+)/gi, '$1 $2')
    .replace(/\(\s*\)/g, '')
    .replace(/[ \t]+([,.;:!?])/g, '$1')
    .replace(/\.\s*;/g, '.')
    .replace(/;\s*\./g, '.')
    .replace(/\.{2,}/g, '.')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function normalizarTituloFicha(titulo) {
  return String(titulo || '')
    .replace(/\bN\.\s*°\s*(\d+)/gi, 'N.º $1')
    .replace(/\bN\.\s*º\s*(\d+)/gi, 'N.º $1')
    .trim();
}

function construirRespaldoRag(documentos) {
  const citas = documentos.map((doc) => ({
    codigo: doc.codigo,
    titulo: normalizarTituloFicha(doc.titulo),
  }));
  const resumen = documentos
    .map((doc) => {
      const tituloLimpio = normalizarTituloFicha(doc.titulo);
      const extracto = String(doc.contenido_markdown || '')
        .slice(0, 280)
        .trim()
        .replace(/[.,;:\s]+$/, '');
      return `- **${doc.codigo} · ${tituloLimpio}**: ${extracto}.`;
    })
    .join('\n');

  return {
    respuesta_markdown: limpiarTextoNormativo(
      `Resumen informativo basado en las fichas normativas recuperadas:\n\n${resumen}`
    ),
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
  const fichasPorCodigo = new Map(
    documentos.map((d) => [d.codigo, normalizarTituloFicha(d.titulo)])
  );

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
          titulo: normalizarTituloFicha(d.titulo),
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
      respuesta_markdown: limpiarTextoNormativo(salida.respuesta_markdown),
      citas: citasVerificadas.length > 0
        ? citasVerificadas
        : documentos.map((d) => ({ codigo: d.codigo, titulo: normalizarTituloFicha(d.titulo) })),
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
  construirRespaldoRag,
  limpiarTextoNormativo,
  RESPUESTA_FAIL_CLOSED,
};
