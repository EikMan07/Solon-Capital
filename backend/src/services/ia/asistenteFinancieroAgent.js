'use strict';

const { getEnv } = require('../../config/env');
const { ASISTENTE_FINANCIERO_CONFIG } = require('./agentesConfig');
const groqClient = require('./groqClient');
const { enmascararPii } = require('../../utils/piiMasker');
const { formatearMontoConComas, formatearPorcentaje } = require('../../utils/formatters');

const ETIQUETA_TRAMO_NATURAL = Object.freeze({
  saludable: 'saludable, hasta el 25.00% de su ingreso neto',
  precaucion: 'de precaución, entre el 25.01% y el 35.00% de su ingreso neto',
  riesgo_alto: 'de riesgo elevado, entre el 35.01% y el 50.00% de su ingreso neto',
  sobreendeudamiento_critico: 'de sobreendeudamiento crítico, por encima del 50.00% de su ingreso neto',
});

const PATRON_FUERA_DOMINIO_SEGUIMIENTO =
  /inversi[oó]n|invertir|bolsa|acciones|cripto|bonos|fondo\s+de\s+inversi[oó]n|portafolio|divisas\s+para\s+invertir/i;

function formatearNumeroMiles(numStr) {
  const partes = String(numStr || '').split('.');
  const enteroConComas = partes[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return partes.length > 1 ? `${enteroConComas}.${partes[1]}` : enteroConComas;
}

/**
 * Post-procesador determinista para uniformar montos con comas sin alterar anos,
 * numeros de ley ni porcentajes, eliminar jerga tecnica interna y limpiar puntuacion.
 */
function formatearRespuestaAsistente(texto) {
  return String(texto || '')
    .replace(/(?:₡\s*)?(?<![\d,.])(\d{4,}(?:\.\d{1,2})?)\s*CRC\b/gi, (_, num) => `₡${formatearNumeroMiles(num)}`)
    .replace(/(?:(?:US\$|\$)\s*)?(?<![\d,.])(\d{4,}(?:\.\d{1,2})?)\s*USD\b/gi, (_, num) => `US$${formatearNumeroMiles(num)}`)
    .replace(/₡\s*(\d{4,}(?:\.\d{1,2})?)(?!\d)/g, (_, num) => `₡${formatearNumeroMiles(num)}`)
    .replace(/(?<![\d,.])(?:US\$|\$)\s*(\d{4,}(?:\.\d{1,2})?)(?!\d)/gi, (_, num) => `US$${formatearNumeroMiles(num)}`)
    .replace(/\(\s*DTI\s*\)/gi, '')
    .replace(/\(\s*tramo\s*[«"']?[a-zA-ZáéíóúñÁÉÍÓÚÑ\s]+[»"']?\s*\)/gi, '')
    .replace(/\bDTI\b/g, 'nivel de endeudamiento')
    .replace(/\bdeterministas?\b/gi, '')
    .replace(/\//g, ' o ')
    .replace(/\b([a-z]{2,})_([a-z0-9_]{2,})\b/g, (m) => m.replace(/_/g, ' '))
    .replace(/[ \t]+([,.;:!?])/g, '$1')
    .replace(/\.\s*;/g, '.')
    .replace(/;\s*\./g, '.')
    .replace(/\.{2,}/g, '.')
    .replace(/,\s*,+/g, ',')
    .replace(/,\s*\./g, '.')
    .replace(/\.\s*,/g, '.')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Restringe la pregunta sugerida al alcance de Solon Capital (presupuesto, ahorro,
 * deudas actuales y simulacion de creditos), bloqueando temas de inversion bursatil.
 */
function validarPreguntaSeguimientoDominio(pregunta, tieneSimulacion = false) {
  const textoLimpio = String(pregunta || '').trim();
  if (!textoLimpio) {
    return null;
  }
  if (PATRON_FUERA_DOMINIO_SEGUIMIENTO.test(textoLimpio)) {
    return tieneSimulacion
      ? '¿Desea simular otro plazo o una prima distinta con su capacidad actual?'
      : '¿Desea simular una compra futura o definir una meta mensual de ahorro con su margen disponible?';
  }
  return formatearRespuestaAsistente(textoLimpio);
}

/**
 * Genera una respuesta determinista, natural y libre de PII cuando Groq no esta disponible.
 */
function generarRespaldoConversacionalDeterminista({ mensaje = '', contexto, simulacionEscenario = null }) {
  const moneda = contexto.moneda_principal === 'USD' ? 'USD' : 'CRC';
  const ingresoTxt = formatearMontoConComas(contexto.ingreso_neto_mensual, moneda);
  const gastosTxt = formatearMontoConComas(contexto.gastos_fijos_mensuales, moneda);
  const cuotasTxt = formatearMontoConComas(contexto.total_cuotas_vigentes, moneda);
  const libreTxt = formatearMontoConComas(contexto.excedente_libre_actual, moneda);
  const dtiTxt = formatearPorcentaje(contexto.dti_actual_pct);
  const tramoTxt = ETIQUETA_TRAMO_NATURAL[contexto.tramo_dti_actual] || 'en seguimiento';
  const msgLower = String(mensaje || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  if (!contexto.tiene_perfil_configurado) {
    const parrafos = [
      'Todavía no tiene registrado un ingreso neto mensual en su perfil financiero, por lo que no es posible calcular su salario libre real ni su nivel de compromiso mensual.',
      `Actualmente acumula ${cuotasTxt} en cuotas vigentes activas y ${gastosTxt} en gastos fijos registrados.`,
    ];

    if (simulacionEscenario && simulacionEscenario.tipo === 'prestamo' && Array.isArray(simulacionEscenario.plazos)) {
      const ejemplo = simulacionEscenario.plazos[1] || simulacionEscenario.plazos[0];
      if (ejemplo) {
        parrafos.push(
          `A modo educativo con una tasa referencial anual del ${formatearPorcentaje(simulacionEscenario.tasa_referencial_anual_pct)}, financiar ${formatearMontoConComas(simulacionEscenario.monto_solicitado, moneda)} a ${ejemplo.plazo_meses} meses representaría una cuota estimada cercana a ${formatearMontoConComas(ejemplo.cuota_mensual_estimada, moneda)}.`
        );
      }
    }

    return {
      respuesta: parrafos.join('\n\n'),
      recomendaciones: [
        'Configure su ingreso neto mensual y gastos esenciales en el apartado de finanzas personales.',
        'Compare siempre la tasa efectiva anual, seguros y comisiones escritas en al menos dos entidades reguladas.',
      ],
      siguiente_pregunta_sugerida: '¿Cómo queda mi presupuesto mensual si ya registré mis obligaciones vigentes?',
    };
  }

  if (simulacionEscenario && simulacionEscenario.tipo === 'prestamo') {
    const montoTxt = formatearMontoConComas(simulacionEscenario.monto_solicitado, moneda);
    const tasaTxt = formatearPorcentaje(simulacionEscenario.tasa_referencial_anual_pct);
    const listaPlazos = simulacionEscenario.plazos || [];
    const opcionEquilibrada =
      listaPlazos.find((p) => p.es_plazo_solicitado) ||
      listaPlazos[Math.min(1, listaPlazos.length - 1)] ||
      listaPlazos[0];

    const sintesisPlazo = opcionEquilibrada
      ? `Para un financiamiento de ${montoTxt} con una tasa referencial educativa del ${tasaTxt} anual, el plazo de ${opcionEquilibrada.plazo_meses} meses estima una cuota de ${formatearMontoConComas(opcionEquilibrada.cuota_mensual_estimada, moneda)} y un salario libre proyectado de ${formatearMontoConComas(opcionEquilibrada.nuevo_excedente_libre, moneda)}.`
      : `Para un financiamiento estimado de ${montoTxt} utilizando una tasa referencial educativa del ${tasaTxt} anual, la tabla inferior resume el impacto por plazo.`;

    const parrafos = [
      `Con base en su situación actual, su ingreso neto mensual es de ${ingresoTxt}, sus gastos fijos suman ${gastosTxt}, sus cuotas vigentes alcanzan ${cuotasTxt} y su salario libre actual es de ${libreTxt} con un nivel de endeudamiento del ${dtiTxt}.`,
      sintesisPlazo,
    ];

    if (simulacionEscenario.alternativa_con_prima) {
      const alt = simulacionEscenario.alternativa_con_prima;
      const textoMeses =
        alt.meses_ahorro_prima !== null && alt.meses_ahorro_prima !== undefined
          ? `podría reunir esa prima en unos ${alt.meses_ahorro_prima} meses destinando la mitad de su margen actual`
          : 'requeriría primero liberar margen mensual antes de reunir esa prima';
      parrafos.push(
        `Ahorrar primero una prima del veinte por ciento por ${formatearMontoConComas(alt.prima_sugerida, moneda)} ${textoMeses} y reduciría el monto por financiar a ${formatearMontoConComas(alt.nuevo_monto_financiar, moneda)}.`
      );
    }

    parrafos.push(
      'En Costa Rica conviene cotizar primero en cooperativas supervisadas por SUGEF, bancos públicos estatales, mutuales o bancos privados y solicitar por escrito tasa nominal, tasa efectiva anual, seguros y condiciones de pago anticipado.'
    );

    return {
      respuesta: parrafos.join('\n\n'),
      recomendaciones: [
        'Compare cotizaciones escritas en al menos dos entidades supervisadas en Costa Rica antes de firmar.',
        'Valide que tras asumir la cuota nueva conserve un margen mensual positivo para imprevistos.',
        'Verifique por escrito si el contrato cobra penalización por abonos extraordinarios o cancelación anticipada.',
      ],
      siguiente_pregunta_sugerida: '¿Qué diferencia habría en mi presupuesto si ahorro primero la prima recomendada?',
    };
  }

  if (simulacionEscenario && simulacionEscenario.tipo === 'cuota') {
    const cuotaTxt = formatearMontoConComas(simulacionEscenario.cuota_consultada_equivalente, moneda);
    const nuevoDtiTxt = formatearPorcentaje(simulacionEscenario.nuevo_dti_pct);
    const nuevoLibreTxt = formatearMontoConComas(simulacionEscenario.nuevo_excedente_libre, moneda);

    const parrafos = [
      `Actualmente cuenta con un salario libre real de ${libreTxt} después de cubrir ${gastosTxt} en gastos esenciales y ${cuotasTxt} en cuotas vigentes, con un compromiso de endeudamiento del ${dtiTxt}.`,
      `Si incorpora una nueva cuota mensual de ${cuotaTxt}, su compromiso de deuda pasaría al ${nuevoDtiTxt} y su salario libre mensual disminuiría a ${nuevoLibreTxt}.`,
      simulacionEscenario.viable_presupuesto
        ? 'La cuota consultada mantiene margen positivo dentro de su flujo mensual, aunque conviene comparar el costo total anual antes de adquirir la obligación.'
        : 'La cuota consultada deja el flujo mensual ajustado o excede la zona prudente del treinta y cinco por ciento, por lo que conviene buscar un plazo mayor, aportar prima inicial o reducir deudas vigentes antes de asumirla.',
    ];

    return {
      respuesta: parrafos.join('\n\n'),
      recomendaciones: [
        `Su margen prudente disponible para nuevas cuotas sin superar el 35.00% de compromiso es de ${formatearMontoConComas(contexto.capacidad_cuota_prudente_35, moneda)}.`,
        'Solicite siempre el desglose completo de tasa efectiva anual, seguros y comisiones antes de comprometer su salario.',
      ],
      siguiente_pregunta_sugerida: '¿Hasta qué cuota mensual puedo asumir manteniendo mi endeudamiento en zona saludable?',
    };
  }

  const esConsultaNormativa = /(ley\s*7472|ley\s*9859|ley\s*8968|usura|derecho|contrato|clausula|penalizacion|proteccion al consumidor)/i.test(
    msgLower
  );

  const capacidad25Txt = formatearMontoConComas(contexto.capacidad_cuota_saludable_25, moneda);
  const capacidad35Txt = formatearMontoConComas(contexto.capacidad_cuota_prudente_35, moneda);

  const parrafos = [
    `Con base en su información financiera vigente, su ingreso neto mensual es de ${ingresoTxt}. Al descontar ${gastosTxt} de gastos esenciales fijos y ${cuotasTxt} en cuotas mensuales activas, su salario libre actual es de ${libreTxt}.`,
    `Su relación actual entre cuotas vigentes e ingreso se ubica en ${dtiTxt}, correspondiente a un nivel ${tramoTxt}. Dentro de los umbrales de referencia, dispone de un margen adicional de hasta ${capacidad25Txt} para mantenerse en zona saludable y hasta ${capacidad35Txt} dentro de la zona prudente.`,
  ];

  if (contexto.exposicion_otra_moneda && contexto.exposicion_otra_moneda.total_otra_moneda > 0) {
    parrafos.push(
      `Mantiene además compromisos vigentes por ${formatearMontoConComas(contexto.exposicion_otra_moneda.total_otra_moneda, contexto.exposicion_otra_moneda.moneda_otra)} en moneda distinta a su moneda principal, por lo que conviene monitorear variaciones en el tipo de cambio.`
    );
  }

  if (esConsultaNormativa) {
    parrafos.push(
      'Para profundizar en artículos legales específicos sobre usura, derechos del consumidor financiero o protección de datos personales en Costa Rica, puede complementar esta orientación en el Consejero normativo.'
    );
  }

  return {
    respuesta: parrafos.join('\n\n'),
    recomendaciones: [
      `Reserve al menos una porción de su excedente actual de ${libreTxt} como fondo de respaldo ante imprevistos.`,
      'Mantenga actualizados sus abonos y saldos para que el diagnóstico refleje su capacidad real.',
      'Si evalúa un nuevo financiamiento, simule el monto deseado aquí antes de aceptar la oferta comercial.',
    ],
    siguiente_pregunta_sugerida: 'Si quisiera pedir un préstamo de 2,000,000 de colones, ¿a cuánto plazo me convendría sacarlo?',
  };
}

/**
 * Ejecuta el agente conversacional con contexto determinista anonimo y cero PII hacia Groq.
 */
async function responderConsultaFinanciera({
  usuarioId,
  nombreUsuario,
  mensaje,
  historial = [],
  contexto,
  simulacionEscenario = null,
}) {
  const env = getEnv();
  const historialSaneado = (Array.isArray(historial) ? historial : [])
    .slice(-6)
    .map((item) => ({
      rol: item.rol === 'asistente' ? 'asistente' : 'usuario',
      contenido: enmascararPii(String(item.contenido || ''), { nombreUsuario }).slice(0, 1500),
    }));

  const mensajeSaneado = enmascararPii(String(mensaje || ''), { nombreUsuario }).slice(0, 1200);

  const contextoSinPii = {
    moneda_principal: contexto.moneda_principal,
    tiene_perfil_configurado: Boolean(contexto.tiene_perfil_configurado),
    ingreso_neto_mensual: contexto.ingreso_neto_mensual,
    gastos_fijos_mensuales: contexto.gastos_fijos_mensuales,
    total_cuotas_vigentes: contexto.total_cuotas_vigentes,
    excedente_libre_actual: contexto.excedente_libre_actual,
    dti_actual_pct: contexto.dti_actual_pct,
    tramo_dti_actual: contexto.tramo_dti_actual,
    capacidad_cuota_saludable_25: contexto.capacidad_cuota_saludable_25,
    capacidad_cuota_prudente_35: contexto.capacidad_cuota_prudente_35,
    capacidad_cuota_limite_50: contexto.capacidad_cuota_limite_50,
    exposicion_otra_moneda: contexto.exposicion_otra_moneda,
    conteo_deudas: contexto.conteo_deudas,
    resumen_deudas_anonimo: contexto.resumen_deudas_anonimo,
    ultimo_analisis_anonimo: contexto.ultimo_analisis_anonimo,
    tipo_cambio_referencia: contexto.tipo_cambio
      ? {
          compra_usd: contexto.tipo_cambio.compra_usd,
          venta_usd: contexto.tipo_cambio.venta_usd,
          dato_por_validar: Boolean(contexto.tipo_cambio.dato_por_validar),
        }
      : null,
  };

  const tieneSimulacion = Boolean(simulacionEscenario);

  try {
    const salida = await groqClient.ejecutarAgenteTexto({
      usuarioId,
      codigoAgente: ASISTENTE_FINANCIERO_CONFIG.codigoAgente,
      modelo: env.GROQ_MODEL_TEXT,
      systemPrompt: ASISTENTE_FINANCIERO_CONFIG.systemPrompt,
      datosEntrada: {
        CONTEXTO_FINANCIERO_DETERMINISTA: contextoSinPii,
        SIMULACION_ESCENARIO: simulacionEscenario,
        HISTORIAL_RECIENTE: historialSaneado,
        MENSAJE_ACTUAL: mensajeSaneado,
      },
      schemaSalida: ASISTENTE_FINANCIERO_CONFIG.schemaSalida,
      maxTokens: ASISTENTE_FINANCIERO_CONFIG.maxTokens,
      temperature: ASISTENTE_FINANCIERO_CONFIG.temperature,
      nombreUsuario,
    });

    return {
      respuesta: formatearRespuestaAsistente(enmascararPii(salida.respuesta, { nombreUsuario })),
      recomendaciones: (salida.recomendaciones || []).map((rec) =>
        formatearRespuestaAsistente(enmascararPii(rec, { nombreUsuario }))
      ),
      siguiente_pregunta_sugerida: salida.siguiente_pregunta_sugerida
        ? validarPreguntaSeguimientoDominio(
            enmascararPii(salida.siguiente_pregunta_sugerida, { nombreUsuario }),
            tieneSimulacion
          )
        : null,
      degradado: false,
    };
  } catch (err) {
    await groqClient.registrarBitacoraIa({
      usuarioId,
      codigoAgente: ASISTENTE_FINANCIERO_CONFIG.codigoAgente,
      modeloGroq: env.GROQ_MODEL_TEXT,
      latenciaMs: 0,
      estado: 'degradado',
      resumenSinPii: 'Uso de respaldo conversacional de calculo financiero en asistente personal',
    });

    const respaldo = generarRespaldoConversacionalDeterminista({
      mensaje: mensajeSaneado,
      contexto: contextoSinPii,
      simulacionEscenario,
    });

    return {
      respuesta: formatearRespuestaAsistente(respaldo.respuesta),
      recomendaciones: (respaldo.recomendaciones || []).map((rec) =>
        formatearRespuestaAsistente(rec)
      ),
      siguiente_pregunta_sugerida: validarPreguntaSeguimientoDominio(
        respaldo.siguiente_pregunta_sugerida,
        tieneSimulacion
      ),
      degradado: true,
    };
  }
}

module.exports = {
  responderConsultaFinanciera,
  generarRespaldoConversacionalDeterminista,
  formatearRespuestaAsistente,
  validarPreguntaSeguimientoDominio,
};
