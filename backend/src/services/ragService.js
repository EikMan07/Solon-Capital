'use strict';

const { QueryTypes } = require('sequelize');
const { sequelize } = require('../models');
const { getEnv } = require('../config/env');
const consejeroRagAgent = require('./ia/consejeroRagAgent');
const { registrarBitacoraIa } = require('./ia/groqClient');

const RANK_MINIMO_FALLBACK = 0.05;

const STOPWORDS_ES = new Set([
  'a', 'al', 'algo', 'algunas', 'algunos', 'ante', 'antes', 'aqui', 'asi', 'aun',
  'actual', 'actuales', 'bajo', 'bastante', 'bien', 'bolsa', 'buen', 'buena', 'bueno',
  'cada', 'casi', 'como', 'compra', 'comprar', 'compras', 'con', 'contra', 'cual',
  'cuales', 'cualquier', 'cualquiera', 'cuando', 'cuanto', 'cuantos', 'de', 'debe',
  'deben', 'debo', 'del', 'desde', 'despues', 'donde', 'dos', 'durante', 'e', 'el',
  'ella', 'ellas', 'ellos', 'en', 'entre', 'era', 'es', 'esa', 'esas', 'ese', 'eso',
  'esos', 'esta', 'estaba', 'establece', 'estado', 'estan', 'estas', 'este', 'esto',
  'estos', 'exige', 'existe', 'existen', 'fue', 'fueron', 'funciona', 'funcionan',
  'general', 'gran', 'ha', 'haber', 'hace', 'hacen', 'hacer', 'hacia', 'han', 'hasta',
  'hay', 'incluso', 'japon', 'la', 'las', 'le', 'les', 'lo', 'los', 'luego', 'mas',
  'me', 'menos', 'mi', 'mientras', 'mis', 'misma', 'mismo', 'mismos', 'mucho', 'muy',
  'nada', 'ni', 'ningun', 'ninguna', 'no', 'nos', 'nosotros', 'nuestro', 'o', 'otra',
  'otras', 'otro', 'otros', 'pagar', 'pago', 'para', 'parece', 'parte', 'pero', 'poco',
  'poder', 'por', 'porque', 'primero', 'proteger', 'puede', 'pueden', 'puedo', 'que',
  'quien', 'quienes', 'se', 'sea', 'segun', 'ser', 'si', 'siempre', 'sin', 'sino',
  'sobre', 'solo', 'son', 'su', 'sus', 'tal', 'tambien', 'tan', 'tanto', 'tecnologica',
  'tecnologicas', 'tecnologico', 'tecnologicos', 'tener', 'tengo', 'tiempo', 'tiene',
  'tienen', 'toda', 'todas', 'todo', 'todos', 'trabajar', 'tras', 'tu', 'tus', 'u',
  'ultimo', 'un', 'una', 'unas', 'uno', 'unos', 'usted', 'ustedes', 'va', 'van',
  'varias', 'varios', 'ver', 'vez', 'vigente', 'vigentes', 'y', 'ya', 'yo',
  'acciones', 'impuesto', 'impuestos',
]);

const TERMINOS_DOMINIO_RAG = new Set([
  'usura', 'dti', 'bccr', 'ley', '7472', '8968', '9859', 'tasa', 'tasas', 'cuota',
  'cuotas', 'credito', 'creditos', 'deuda', 'deudas', 'contrato', 'contratos',
  'adhesion', 'abono', 'abonos', 'capital', 'prima', 'amortizacion', 'interes',
  'intereses', 'garantia', 'comision', 'comisiones', 'penalizacion', 'penalizaciones',
  'datos', 'privacidad', 'supresion', 'consentimiento', 'cambiario', 'cambiaria',
  'dolar', 'dolares', 'colon', 'colones', 'hacienda', 'meic', 'cnc',
  'sobreendeudamiento', 'excedente', 'tir', 'tea', 'tna', 'escalonada', 'escalonadas',
  'consumidor', 'derechos', 'financiar', 'financiamiento', 'financiero', 'financiera',
  'clausula', 'clausulas', 'arco', 'prepago', 'plazo', 'saldo', 'tarjeta', 'tarjetas',
  'microcredito', 'microcreditos', 'consumo', 'sensibles', 'socioeconomica', 'liquidez',
  'tributaria', 'tributario', 'etiqueta', 'abusiva', 'abusivas', 'referencia',
]);

function normalizarTextoTokens(pregunta) {
  return String(pregunta || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .trim();
}

function extraerTerminosSignificativos(pregunta) {
  const tokens = normalizarTextoTokens(pregunta)
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => (t.length >= 3 || /^\d{4}$/.test(t)) && !STOPWORDS_ES.has(t));

  const unicos = [...new Set(tokens)];
  const terminosDominio = unicos.filter((t) => TERMINOS_DOMINIO_RAG.has(t));
  const otrosTerminos = unicos.filter((t) => !TERMINOS_DOMINIO_RAG.has(t));

  return {
    terminos: [...terminosDominio, ...otrosTerminos].slice(0, 6),
    terminosDominio,
  };
}

function construirConsultaOr(pregunta) {
  const { terminos } = extraerTerminosSignificativos(pregunta);
  return terminos.join(' | ');
}

function construirConsultaParesAnd(terminos) {
  const pares = [];
  for (let i = 0; i < terminos.length; i += 1) {
    for (let j = i + 1; j < terminos.length; j += 1) {
      pares.push(`(${terminos[i]} & ${terminos[j]})`);
    }
  }
  return pares.join(' | ');
}

/**
 * Busqueda full-text en 2 pasos sobre documentos_rag.search_vector (GIN):
 * Paso 1: websearch_to_tsquery('spanish', ...)
 * Paso 2: fallback controlado sin stopwords, exigiendo >= 2 terminos significativos
 * o >= 1 termino tecnico de dominio con umbral ts_rank_cd >= 0.05.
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

  const { terminos, terminosDominio } = extraerTerminosSignificativos(preguntaLimpia);
  if (terminos.length === 0) {
    return [];
  }
  if (terminos.length < 2 && terminosDominio.length === 0) {
    return [];
  }

  const ejecutarConsultaTsQuery = async (consultaTs) => {
    if (!consultaTs) return [];
    const paso2Sql =
      "SELECT id, codigo, titulo, categoria, contenido_markdown, ts_rank_cd(search_vector, to_tsquery('spanish', :consultaTs)) AS rango FROM documentos_rag WHERE search_vector @@ to_tsquery('spanish', :consultaTs) AND ts_rank_cd(search_vector, to_tsquery('spanish', :consultaTs)) >= :rankMinimo ORDER BY rango DESC LIMIT 3";
    return sequelize.query(paso2Sql, {
      replacements: { consultaTs, rankMinimo: RANK_MINIMO_FALLBACK },
      type: QueryTypes.SELECT,
    });
  };

  if (terminos.length >= 3) {
    const consultaPares = construirConsultaParesAnd(terminos);
    const filasPares = await ejecutarConsultaTsQuery(consultaPares);
    if (filasPares.length > 0) {
      return filasPares;
    }
    if (terminosDominio.length === 1) {
      return ejecutarConsultaTsQuery(terminosDominio[0]);
    }
    return [];
  }

  if (terminos.length === 2) {
    const filasAnd = await ejecutarConsultaTsQuery(`${terminos[0]} & ${terminos[1]}`);
    if (filasAnd.length > 0) {
      return filasAnd;
    }
    if (terminosDominio.length >= 1) {
      return ejecutarConsultaTsQuery(terminosDominio.join(' | '));
    }
    return [];
  }

  if (terminosDominio.length === 1) {
    return ejecutarConsultaTsQuery(terminosDominio[0]);
  }

  return [];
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
  STOPWORDS_ES,
  TERMINOS_DOMINIO_RAG,
  RANK_MINIMO_FALLBACK,
  extraerTerminosSignificativos,
  construirConsultaOr,
  construirConsultaParesAnd,
  buscarDocumentosRelevantes,
  consultarConsejeroRag,
};
