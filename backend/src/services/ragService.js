'use strict';

const { QueryTypes } = require('sequelize');
const { sequelize } = require('../models');
const { getEnv } = require('../config/env');
const consejeroRagAgent = require('./ia/consejeroRagAgent');
const { registrarBitacoraIa } = require('./ia/groqClient');

function construirConsultaOr(pregunta) {
  const tokens = String(pregunta || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 3);

  const unicos = [...new Set(tokens)].slice(0, 8);
  return unicos.join(' | ');
}

/**
 * Busqueda full-text en 2 pasos sobre documentos_rag.search_vector (GIN):
 * Paso 1: websearch_to_tsquery('spanish', ...)
 * Paso 2: fallback OR to_tsquery('spanish', ...)
 */
async function buscarDocumentosRelevantes(pregunta) {
  const preguntaLimpia = String(pregunta || '').trim();
  if (!preguntaLimpia) return [];

  const paso1Sql =
    "SELECT id, codigo, titulo, categoria, contenido_markdown FROM documentos_rag WHERE search_vector @@ websearch_to_tsquery('spanish', :pregunta) ORDER BY ts_rank_cd(search_vector, websearch_to_tsquery('spanish', :pregunta)) DESC LIMIT 3";
  const filasPaso1 = await sequelize.query(paso1Sql, {
    replacements: { pregunta: preguntaLimpia },
    type: QueryTypes.SELECT,
  });

  if (filasPaso1.length > 0) {
    return filasPaso1;
  }

  const consultaOr = construirConsultaOr(preguntaLimpia);
  if (!consultaOr) {
    return [];
  }

  const paso2Sql =
    "SELECT id, codigo, titulo, categoria, contenido_markdown FROM documentos_rag WHERE search_vector @@ to_tsquery('spanish', :consultaOr) ORDER BY ts_rank_cd(search_vector, to_tsquery('spanish', :consultaOr)) DESC LIMIT 3";
  return sequelize.query(paso2Sql, {
    replacements: { consultaOr },
    type: QueryTypes.SELECT,
  });
}

async function consultarConsejeroRag(usuario, pregunta) {
  const documentos = await buscarDocumentosRelevantes(pregunta);
  const respuesta = await consejeroRagAgent.responderConsultaRag({
    usuarioId: usuario.id,
    pregunta,
    documentos,
    nombreUsuario: usuario.nombre,
  });

  if (respuesta.fail_closed) {
    const env = getEnv();
    await registrarBitacoraIa({
      usuarioId: usuario.id,
      codigoAgente: 'AGENTE_5_CONSEJERO_RAG',
      modeloGroq: env.GROQ_MODEL_TEXT,
      latenciaMs: 0,
      estado: 'degradado',
      resumenSinPii: 'Respuesta fail-closed en RAG: 0 fichas coincidentes',
    });
  }

  return respuesta;
}

module.exports = {
  construirConsultaOr,
  buscarDocumentosRelevantes,
  consultarConsejeroRag,
};
