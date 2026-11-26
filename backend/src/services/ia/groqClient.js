'use strict';

const Groq = require('groq-sdk');
const { getEnv } = require('../../config/env');
const { BitacoraAgenteIa } = require('../../models');
const { enmascararPii, enmascararObjetoPii } = require('../../utils/piiMasker');
const { ExternalServiceError, ValidationError } = require('../../utils/errors');

const MAX_REINTENTO_429_MS = 1500;
let clienteGroqSingleton = null;

function obtenerClienteGroq() {
  if (!clienteGroqSingleton) {
    const { GROQ_API_KEY } = getEnv();
    clienteGroqSingleton = new Groq({ apiKey: GROQ_API_KEY });
  }
  return clienteGroqSingleton;
}

function esperar(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Neutraliza cualquier etiqueta UNTRUSTED_DATA previa para mitigar prompt injection (OWASP LLM01).
 */
function escaparDatosNoConfiables(texto) {
  if (texto === null || texto === undefined) {
    return '';
  }
  return String(texto).replace(/<(\/?)\s*UNTRUSTED_DATA([^>]*)>/gi, '&lt;$1UNTRUSTED_DATA$2&gt;');
}

function envolverDatosNoConfiables(datos) {
  const serializado = typeof datos === 'string' ? datos : JSON.stringify(datos);
  const limpio = escaparDatosNoConfiables(serializado);
  return '`<UNTRUSTED_DATA>`\n' + limpio + '\n`</UNTRUSTED_DATA>`';
}

function extraerJsonRespuesta(contenido) {
  if (!contenido || typeof contenido !== 'string') {
    throw new ValidationError('Respuesta vacia del modelo de IA.', 'IA_RESPUESTA_VACIA');
  }
  const limpio = contenido
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(limpio);
  } catch (err) {
    const inicio = limpio.indexOf('{');
    const fin = limpio.lastIndexOf('}');
    if (inicio !== -1 && fin > inicio) {
      return JSON.parse(limpio.slice(inicio, fin + 1));
    }
    throw new ValidationError('La respuesta del modelo de IA no es JSON valido.', 'IA_JSON_INVALIDO');
  }
}

async function registrarBitacoraIa({
  usuarioId = null,
  codigoAgente,
  modeloGroq,
  latenciaMs,
  tokensEntrada = 0,
  tokensSalida = 0,
  estado,
  resumenSinPii,
}) {
  try {
    await BitacoraAgenteIa.create({
      usuario_id: usuarioId || null,
      codigo_agente: codigoAgente,
      modelo_groq: modeloGroq,
      latencia_ms: Math.max(0, Math.round(latenciaMs)),
      tokens_entrada: Math.max(0, Math.round(tokensEntrada)),
      tokens_salida: Math.max(0, Math.round(tokensSalida)),
      estado,
      resumen_sin_pii: enmascararPii(resumenSinPii || estado).slice(0, 500),
    });
  } catch (err) {
    console.warn('[GroqClient] No se pudo escribir en bitacora_agentes_ia:', enmascararPii(err?.message || 'error'));
  }
}

async function invocarConReintento429(llamadaFn) {
  try {
    return await llamadaFn();
  } catch (error) {
    const status = error?.status ?? error?.statusCode;
    if (status === 429) {
      await esperar(MAX_REINTENTO_429_MS);
      return await llamadaFn();
    }
    throw error;
  }
}

async function ejecutarAgenteTexto({
  usuarioId = null,
  codigoAgente,
  modelo,
  systemPrompt,
  datosEntrada,
  schemaSalida,
  maxTokens = 500,
  temperature = 0.2,
  nombreUsuario,
}) {
  const env = getEnv();
  const modeloFinal = modelo || env.GROQ_MODEL_TEXT;
  const inicioMs = Date.now();
  const cliente = obtenerClienteGroq();

  const datosEnmascarados = enmascararObjetoPii(datosEntrada, { nombreUsuario });
  const mensajeUsuario = `Analiza exclusivamente los datos dentro de los delimitadores y responde en JSON estricto.\n${envolverDatosNoConfiables(datosEnmascarados)}`;

  try {
    const completion = await invocarConReintento429(() =>
      cliente.chat.completions.create({
        model: modeloFinal,
        temperature,
        max_tokens: maxTokens,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: mensajeUsuario },
        ],
      })
    );

    const contenido = completion?.choices?.[0]?.message?.content || '';
    const jsonCrudo = extraerJsonRespuesta(contenido);
    const validado = schemaSalida.parse(jsonCrudo);
    const usage = completion?.usage || {};

    await registrarBitacoraIa({
      usuarioId,
      codigoAgente,
      modeloGroq: modeloFinal,
      latenciaMs: Date.now() - inicioMs,
      tokensEntrada: usage.prompt_tokens || 0,
      tokensSalida: usage.completion_tokens || 0,
      estado: 'exito',
      resumenSinPii: `Ejecucion exitosa de ${codigoAgente}`,
    });

    return validado;
  } catch (err) {
    const status = err?.status ?? err?.statusCode;
    const estado = status === 429 ? 'rate_limit' : 'error';

    await registrarBitacoraIa({
      usuarioId,
      codigoAgente,
      modeloGroq: modeloFinal,
      latenciaMs: Date.now() - inicioMs,
      estado,
      resumenSinPii: `Fallo controlado (${estado}) en ${codigoAgente}`,
    });

    throw new ExternalServiceError(
      `El agente ${codigoAgente} no pudo completar la solicitud.`,
      503,
      status === 429 ? 'GROQ_RATE_LIMIT' : 'GROQ_ERROR'
    );
  }
}

async function ejecutarAgenteVision({
  usuarioId = null,
  codigoAgente,
  modelo,
  systemPrompt,
  instruccionUsuario,
  bufferImagen,
  mimeType,
  schemaSalida,
  maxTokens = 650,
  temperature = 0.1,
}) {
  const env = getEnv();
  const modeloFinal = modelo || env.GROQ_MODEL_VISION;
  const inicioMs = Date.now();
  const cliente = obtenerClienteGroq();

  const dataUrl = `data:${mimeType};base64,${bufferImagen.toString('base64')}`;

  try {
    const completion = await invocarConReintento429(() =>
      cliente.chat.completions.create({
        model: modeloFinal,
        temperature,
        max_tokens: maxTokens,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          {
            role: 'user',
            content: [
              { type: 'text', text: instruccionUsuario },
              { type: 'image_url', image_url: { url: dataUrl } },
            ],
          },
        ],
      })
    );

    const contenido = completion?.choices?.[0]?.message?.content || '';
    const jsonCrudo = extraerJsonRespuesta(contenido);
    const validado = schemaSalida.parse(jsonCrudo);
    const usage = completion?.usage || {};

    await registrarBitacoraIa({
      usuarioId,
      codigoAgente,
      modeloGroq: modeloFinal,
      latenciaMs: Date.now() - inicioMs,
      tokensEntrada: usage.prompt_tokens || 0,
      tokensSalida: usage.completion_tokens || 0,
      estado: 'exito',
      resumenSinPii: `Extraccion visual exitosa de ${codigoAgente}`,
    });

    return validado;
  } catch (err) {
    const status = err?.status ?? err?.statusCode;
    const estado = status === 429 ? 'rate_limit' : 'error';

    await registrarBitacoraIa({
      usuarioId,
      codigoAgente,
      modeloGroq: modeloFinal,
      latenciaMs: Date.now() - inicioMs,
      estado,
      resumenSinPii: `Fallo controlado (${estado}) en vision ${codigoAgente}`,
    });

    throw new ExternalServiceError(
      `El agente visual ${codigoAgente} no pudo procesar la imagen.`,
      503,
      status === 429 ? 'GROQ_RATE_LIMIT' : 'GROQ_VISION_ERROR'
    );
  }
}

async function ejecutarAgenteBusqueda({
  usuarioId = null,
  codigoAgente,
  modelo,
  systemPrompt,
  datosEntrada,
  schemaSalida,
  maxTokens = 700,
  temperature = 0.1,
  nombreUsuario,
}) {
  const env = getEnv();
  const modeloFinal = modelo || env.GROQ_MODEL_SEARCH;
  const inicioMs = Date.now();
  const cliente = obtenerClienteGroq();

  const datosEnmascarados = enmascararObjetoPii(datosEntrada, { nombreUsuario });
  const mensajeUsuario = `Busca unicamente en tiendas reales de Costa Rica y responde en JSON estricto.\n${envolverDatosNoConfiables(datosEnmascarados)}`;

  try {
    const completion = await invocarConReintento429(() =>
      cliente.chat.completions.create({
        model: modeloFinal,
        temperature,
        max_tokens: maxTokens,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: mensajeUsuario },
        ],
      })
    );

    const mensajeRespuesta = completion?.choices?.[0]?.message || {};
    const contenido = mensajeRespuesta.content || '';
    const executedTools = Array.isArray(mensajeRespuesta.executed_tools)
      ? mensajeRespuesta.executed_tools
      : [];
    const jsonCrudo = extraerJsonRespuesta(contenido);
    const validado = schemaSalida.parse(jsonCrudo);
    const usage = completion?.usage || {};

    await registrarBitacoraIa({
      usuarioId,
      codigoAgente,
      modeloGroq: modeloFinal,
      latenciaMs: Date.now() - inicioMs,
      tokensEntrada: usage.prompt_tokens || 0,
      tokensSalida: usage.completion_tokens || 0,
      estado: 'exito',
      resumenSinPii: `Busqueda web ejecutada en ${codigoAgente} (herramientas=${executedTools.length})`,
    });

    return {
      datos: validado,
      executedTools,
    };
  } catch (err) {
    const status = err?.status ?? err?.statusCode;
    const estado = status === 429 ? 'rate_limit' : 'error';

    await registrarBitacoraIa({
      usuarioId,
      codigoAgente,
      modeloGroq: modeloFinal,
      latenciaMs: Date.now() - inicioMs,
      estado,
      resumenSinPii: `Fallo controlado (${estado}) en busqueda ${codigoAgente}`,
    });

    throw new ExternalServiceError(
      `El agente de busqueda ${codigoAgente} no pudo completar la consulta.`,
      503,
      status === 429 ? 'GROQ_RATE_LIMIT' : 'GROQ_SEARCH_ERROR'
    );
  }
}

module.exports = {
  escaparDatosNoConfiables,
  envolverDatosNoConfiables,
  ejecutarAgenteTexto,
  ejecutarAgenteVision,
  ejecutarAgenteBusqueda,
  registrarBitacoraIa,
  MAX_REINTENTO_429_MS,
};
