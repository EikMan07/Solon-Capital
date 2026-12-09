'use strict';

const Groq = require('groq-sdk');
const { getEnv } = require('../../config/env');
const { BitacoraAgenteIa } = require('../../models');
const { enmascararPii, enmascararObjetoPii } = require('../../utils/piiMasker');
const { ExternalServiceError, ValidationError } = require('../../utils/errors');

const MAX_REINTENTO_429_MS = 1500;
const MODELO_RESPALDO_BUSQUEDA_429 = 'openai/gpt-oss-20b';
const MODELO_RESPALDO_BUSQUEDA_TERCIARIO_429 = 'groq/compound-mini';
let clienteGroqSingleton = null;

const MODELOS_ACTIVOS_DEFECTO = Object.freeze({
  texto: 'openai/gpt-oss-120b',
  vision: 'qwen/qwen3.8-27b',
  busqueda: 'openai/gpt-oss-120b',
});

const MODELOS_DEPRECADOS_GROQ = Object.freeze({
  'llama-3.3-70b-versatile': 'openai/gpt-oss-120b',
  'meta-llama/llama-4-scout-17b-16e-instruct': 'qwen/qwen3.8-27b',
  'compound-beta': 'openai/gpt-oss-120b',
  'groq/compound': 'openai/gpt-oss-120b',
});

function resolverModeloGroqActivo(modeloSolicitado, tipo = 'texto') {
  const candidato = typeof modeloSolicitado === 'string' ? modeloSolicitado.trim() : '';
  if (!candidato) {
    return MODELOS_ACTIVOS_DEFECTO[tipo] || MODELOS_ACTIVOS_DEFECTO.texto;
  }
  return MODELOS_DEPRECADOS_GROQ[candidato] || candidato;
}

function esModeloRazonamientoGptOss(modelo) {
  return typeof modelo === 'string' && modelo.startsWith('openai/gpt-oss');
}

function esModeloCompoundGroq(modelo) {
  return typeof modelo === 'string' && modelo.startsWith('groq/compound');
}

function clasificarErrorGroqSinPii(err) {
  if (!err) return 'ERROR_DESCONOCIDO';
  if (err.name === 'ZodError' || Array.isArray(err.issues)) {
    const campos = (err.issues || []).map((i) => i.path?.join('.') || 'root').slice(0, 3).join(',');
    return `ZOD_SCHEMA_ERROR(${campos || 'schema'})`;
  }
  if (err.codigo === 'IA_JSON_INVALIDO' || err.codigo === 'IA_RESPUESTA_VACIA') {
    return err.codigo;
  }
  const status = err?.status ?? err?.statusCode;
  const code = err?.error?.error?.code || err?.error?.code || err?.code || '';
  if (status) {
    return code ? `HTTP_${status}_${String(code).slice(0, 40)}` : `HTTP_${status}`;
  }
  if (err?.name === 'AbortError' || /timeout/i.test(String(err?.message || ''))) {
    return 'TIMEOUT_GROQ';
  }
  return 'ERROR_RED';
}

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
      try {
        return JSON.parse(limpio.slice(inicio, fin + 1));
      } catch (innerErr) {
        throw new ValidationError('La respuesta del modelo de IA no es JSON valido.', 'IA_JSON_INVALIDO');
      }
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
  maxTokens = 750,
  temperature = 0.2,
  nombreUsuario,
}) {
  const env = getEnv();
  const modeloFinal = resolverModeloGroqActivo(modelo || env.GROQ_MODEL_TEXT, 'texto');
  const inicioMs = Date.now();
  const cliente = obtenerClienteGroq();

  const datosEnmascarados = enmascararObjetoPii(datosEntrada, { nombreUsuario });
  const systemPromptJson = /json/i.test(String(systemPrompt || ''))
    ? systemPrompt
    : `${systemPrompt}\nResponde exclusivamente en formato JSON valido.`;
  const mensajeUsuario = `Analiza exclusivamente los datos dentro de los delimitadores y responde en formato JSON estricto.\n${envolverDatosNoConfiables(datosEnmascarados)}`;

  const payloadGroq = {
    model: modeloFinal,
    temperature,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: systemPromptJson },
      { role: 'user', content: mensajeUsuario },
    ],
  };

  if (esModeloRazonamientoGptOss(modeloFinal)) {
    payloadGroq.max_completion_tokens = Math.max(maxTokens * 2, 1200);
    payloadGroq.reasoning_effort = 'low';
  } else {
    payloadGroq.max_tokens = Math.max(maxTokens, 750);
  }

  try {
    const completion = await invocarConReintento429(() =>
      cliente.chat.completions.create(payloadGroq)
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
    const detalleSinPii = clasificarErrorGroqSinPii(err);

    await registrarBitacoraIa({
      usuarioId,
      codigoAgente,
      modeloGroq: modeloFinal,
      latenciaMs: Date.now() - inicioMs,
      estado,
      resumenSinPii: `Fallo controlado (${estado}: ${detalleSinPii}) en ${codigoAgente}`,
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
  maxTokens = 900,
  temperature = 0.1,
}) {
  const env = getEnv();
  const modeloFinal = resolverModeloGroqActivo(modelo || env.GROQ_MODEL_VISION, 'vision');
  const inicioMs = Date.now();
  const cliente = obtenerClienteGroq();

  const dataUrl = `data:${mimeType};base64,${bufferImagen.toString('base64')}`;
  const systemPromptJson = /json/i.test(String(systemPrompt || ''))
    ? systemPrompt
    : `${systemPrompt}\nResponde exclusivamente en formato JSON valido.`;

  try {
    const completion = await invocarConReintento429(() =>
      cliente.chat.completions.create({
        model: modeloFinal,
        temperature,
        max_tokens: Math.max(maxTokens, 900),
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPromptJson },
          {
            role: 'user',
            content: [
              { type: 'text', text: `${instruccionUsuario}\nResponde unicamente en formato JSON valido.` },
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
    const detalleSinPii = clasificarErrorGroqSinPii(err);

    await registrarBitacoraIa({
      usuarioId,
      codigoAgente,
      modeloGroq: modeloFinal,
      latenciaMs: Date.now() - inicioMs,
      estado,
      resumenSinPii: `Fallo controlado (${estado}: ${detalleSinPii}) en vision ${codigoAgente}`,
    });

    throw new ExternalServiceError(
      `El agente visual ${codigoAgente} no pudo procesar la imagen.`,
      503,
      status === 429 ? 'GROQ_RATE_LIMIT' : 'GROQ_VISION_ERROR'
    );
  }
}

function extraerHeaderError(err, nombreHeader) {
  try {
    const headers = err?.headers;
    if (!headers) return null;
    if (typeof headers.get === 'function') {
      return headers.get(nombreHeader) || null;
    }
    return headers[nombreHeader] || null;
  } catch {
    return null;
  }
}

function extraerRemainingTokens(err) {
  return extraerHeaderError(err, 'x-ratelimit-remaining-tokens');
}

function sanearDetalleErrorGroq(err) {
  const bruto =
    err?.error?.error?.message ||
    err?.error?.message ||
    err?.body?.error?.message ||
    err?.message ||
    '';
  const sinSecretos = String(bruto)
    .replace(/(?:gsk|sk|tvly)_[A-Za-z0-9_-]{6,}/gi, '[CLAVE_OCULTA]')
    .replace(/Bearer\s+\S+/gi, 'Bearer [OCULTO]')
    .replace(/X-API-KEY[:=\s]+\S+/gi, 'X-API-KEY=[OCULTO]');
  return enmascararPii(sinSecretos).replace(/\s+/g, ' ').trim().slice(0, 160);
}

function construirCadenaFailoverBusqueda(modeloPrincipal) {
  return Array.from(
    new Set([modeloPrincipal, MODELO_RESPALDO_BUSQUEDA_429, MODELO_RESPALDO_BUSQUEDA_TERCIARIO_429])
  );
}

function construirPayloadBusqueda(modelo, { systemPromptJson, mensajeUsuario, maxTokens, temperature }) {
  const payload = {
    model: modelo,
    temperature: Number.isFinite(Number(temperature)) ? Number(temperature) : 0.1,
    messages: [
      { role: 'system', content: systemPromptJson },
      { role: 'user', content: mensajeUsuario },
    ],
  };

  if (esModeloRazonamientoGptOss(modelo)) {
    payload.tools = [{ type: 'browser_search' }];
    payload.reasoning_effort = modelo === MODELO_RESPALDO_BUSQUEDA_429 ? 'medium' : 'low';
    payload.max_completion_tokens = Math.max(maxTokens * 3, 2400);
  } else if (esModeloCompoundGroq(modelo)) {
    payload.max_tokens = Math.max(maxTokens, 1200);
  } else {
    payload.max_tokens = Math.max(maxTokens, 1000);
    payload.response_format = { type: 'json_object' };
  }

  return payload;
}

async function ejecutarAgenteBusqueda({
  usuarioId = null,
  codigoAgente,
  modelo,
  systemPrompt,
  datosEntrada,
  schemaSalida,
  maxTokens = 900,
  temperature = 0.1,
  nombreUsuario,
  clienteGroq = null,
  timeoutMs = null,
  deadlineMs = null,
}) {
  const env = getEnv();
  const modeloPrincipal = resolverModeloGroqActivo(modelo || env.GROQ_MODEL_SEARCH, 'busqueda');
  let modeloEfectivo = modeloPrincipal;
  const inicioMs = Date.now();
  const cliente = clienteGroq || obtenerClienteGroq();

  const datosEnmascarados = enmascararObjetoPii(datosEntrada, { nombreUsuario });
  const systemPromptJson = /json/i.test(String(systemPrompt || ''))
    ? systemPrompt
    : `${systemPrompt}\nResponde exclusivamente en formato JSON valido.`;
  const mensajeUsuario = `OBLIGATORIO: ejecuta primero la herramienta browser_search en tiendas reales de Costa Rica y luego responde en formato JSON estricto.\n${envolverDatosNoConfiables(datosEnmascarados)}`;

  try {
    let completion;
    let huboRateLimitPrevio = false;
    const cadenaModelos = construirCadenaFailoverBusqueda(modeloPrincipal);

    for (let i = 0; i < cadenaModelos.length; i += 1) {
      if (deadlineMs !== null && deadlineMs - Date.now() < 3000) {
        if (huboRateLimitPrevio) {
          throw Object.assign(new Error('Presupuesto agotado tras 429'), { status: 429 });
        }
        throw Object.assign(new Error('Presupuesto agotado antes de intentar busqueda'), {
          name: 'AbortError',
          status: 504,
        });
      }

      const modeloActual = cadenaModelos[i];
      modeloEfectivo = modeloActual;
      const payloadIntento = construirPayloadBusqueda(modeloActual, {
        systemPromptJson,
        mensajeUsuario,
        maxTokens,
        temperature,
      });

      const limiteRestante = deadlineMs !== null ? deadlineMs - Date.now() : null;
      const timeoutObjetivo =
        timeoutMs !== null || limiteRestante !== null
          ? Math.min(
              9500,
              Math.max(
                3500,
                limiteRestante !== null && timeoutMs !== null
                  ? Math.min(Number(timeoutMs), limiteRestante)
                  : Number(timeoutMs ?? limiteRestante)
              )
            )
          : null;

      let timerIntento = null;
      try {
        if (timeoutObjetivo !== null && Number.isFinite(timeoutObjetivo)) {
          const controller = new AbortController();
          timerIntento = setTimeout(() => controller.abort(), timeoutObjetivo);
          completion = await cliente.chat.completions.create(payloadIntento, {
            signal: controller.signal,
            timeout: timeoutObjetivo,
          });
        } else {
          completion = await cliente.chat.completions.create(payloadIntento);
        }
        break;
      } catch (errorIntento) {
        const statusIntento = Number(errorIntento?.status ?? errorIntento?.statusCode) || 503;
        if (statusIntento === 429) {
          huboRateLimitPrevio = true;
          console.warn(
            '[GroqBusqueda:429]',
            JSON.stringify({
              codigoAgente: String(codigoAgente || 'desconocido'),
              modelo: modeloActual,
              status: 429,
              remainingTokens: extraerRemainingTokens(errorIntento),
              retryAfter: extraerHeaderError(errorIntento, 'retry-after'),
              detalle: sanearDetalleErrorGroq(errorIntento),
            })
          );
          if (i < cadenaModelos.length - 1 && (deadlineMs === null || deadlineMs - Date.now() >= 3000)) {
            continue;
          }
          throw errorIntento;
        }
        if (esModeloCompoundGroq(modeloActual) && (statusIntento === 400 || statusIntento === 404)) {
          if (huboRateLimitPrevio) {
            errorIntento.status = 429;
          }
          throw errorIntento;
        }
        throw errorIntento;
      } finally {
        if (timerIntento) {
          clearTimeout(timerIntento);
        }
      }
    }

    const mensajeRespuesta = completion?.choices?.[0]?.message || {};
    const contenido = mensajeRespuesta.content || '';
    const executedTools = Array.isArray(mensajeRespuesta.executed_tools)
      ? mensajeRespuesta.executed_tools
      : [];
    const jsonCrudo = extraerJsonRespuesta(contenido);
    const validado = schemaSalida.parse(jsonCrudo);
    const usage = completion?.usage || {};

    if (
      esModeloRazonamientoGptOss(modeloEfectivo) &&
      executedTools.length === 0 &&
      (!validado?.resultados || validado.resultados.length === 0)
    ) {
      console.warn(
        '[GroqClient]',
        JSON.stringify({
          codigoAgente: String(codigoAgente || 'desconocido'),
          modelo: modeloEfectivo,
          status: 200,
          motivo: 'sin_herramienta_busqueda',
        })
      );
    }

    await registrarBitacoraIa({
      usuarioId,
      codigoAgente,
      modeloGroq: modeloEfectivo,
      latenciaMs: Date.now() - inicioMs,
      tokensEntrada: usage.prompt_tokens || 0,
      tokensSalida: usage.completion_tokens || 0,
      estado: 'exito',
      resumenSinPii: `Busqueda web ejecutada en ${codigoAgente} (herramientas=${executedTools.length})`,
    });

    return {
      ok: true,
      modelo: modeloEfectivo,
      status: 200,
      datos: validado,
      executedTools,
    };
  } catch (err) {
    const status = Number(err?.status ?? err?.statusCode) || 503;
    const estado = status === 429 ? 'rate_limit' : 'error';
    const detalleSinPii = clasificarErrorGroqSinPii(err);

    console.warn('[GroqClient]', JSON.stringify({
      codigoAgente: String(codigoAgente || 'desconocido'),
      modelo: modeloEfectivo,
      status,
      remainingTokens: extraerRemainingTokens(err),
    }));

    await registrarBitacoraIa({
      usuarioId,
      codigoAgente,
      modeloGroq: modeloEfectivo,
      latenciaMs: Date.now() - inicioMs,
      estado,
      resumenSinPii: `Fallo controlado (${estado}: ${detalleSinPii}) en busqueda ${codigoAgente}`,
    });

    return {
      ok: false,
      modelo: modeloEfectivo,
      motivo: status === 429 ? 'GROQ_RATE_LIMIT' : 'GROQ_SEARCH_ERROR',
      status,
      datos: { resultados: [] },
      executedTools: [],
    };
  }
}

module.exports = {
  escaparDatosNoConfiables,
  envolverDatosNoConfiables,
  extraerJsonRespuesta,
  resolverModeloGroqActivo,
  clasificarErrorGroqSinPii,
  ejecutarAgenteTexto,
  ejecutarAgenteVision,
  ejecutarAgenteBusqueda,
  registrarBitacoraIa,
  MODELOS_ACTIVOS_DEFECTO,
  MODELOS_DEPRECADOS_GROQ,
  MODELO_RESPALDO_BUSQUEDA_429,
  MODELO_RESPALDO_BUSQUEDA_TERCIARIO_429,
  MAX_REINTENTO_429_MS,
};
