'use strict';

const { getEnv } = require('../../config/env');
const { AGENTES_TEXTO_CONFIG } = require('./agentesConfig');
const groqClient = require('./groqClient');

const NOMBRES_IDIOMA = Object.freeze({
  es: 'Español',
  en: 'English',
  ja: '日本語',
  pt: 'Português',
  de: 'Deutsch',
});

const PLANTILLAS_IDIOMA = Object.freeze({
  es: {
    estadoConforme: 'Conforme sin incidentes críticos',
    estadoObservaciones: 'Con observaciones operativas',
    recomendacionCorreo:
      'Verificar la configuración y entrega del servicio externo de correo para los acuses de baja sin correo, manteniendo prohibido conservar correos o identificadores personales tras la supresión conforme a la Ley N.º 8968.',
    recomendacionTrazabilidad:
      'Mantener la trazabilidad legal de las solicitudes de eliminación exclusivamente mediante identificador hash anónimo SHA-256 y marca de tiempo exacta conforme a la Ley N.º 8968.',
    recomendacionLatencia:
      'Verificar periódicamente la latencia y cuotas de servicio en bitácora sin almacenar datos personales.',
    hallazgoSinCorreo: (n) =>
      `Solicitudes de baja completadas sin correo registradas: ${n}, con supresión física ejecutada con éxito y trazabilidad por hash anónimo sin conservar correos.`,
    hallazgoTotalBajas: (n) => `Solicitudes de eliminación auditadas: ${n}.`,
    respaldoEjecuciones: (tot, fallos) =>
      `Ejecuciones de asistentes registradas: ${tot}, con ${fallos} fallos o límites de frecuencia.`,
    respaldoConsentimientos: (n) => `Consentimientos legales anonimizados tras baja: ${n}.`,
    respaldoBajas: (n) => `Solicitudes de eliminación ejecutadas: ${n}.`,
  },
  en: {
    estadoConforme: 'Compliant without critical incidents',
    estadoObservaciones: 'With operational observations',
    recomendacionCorreo:
      'Verify the configuration and delivery of the external email service for deletions completed without notification, while strictly prohibiting storing email addresses or personal identifiers after erasure under Law No. 8968.',
    recomendacionTrazabilidad:
      'Maintain legal traceability of deletion requests exclusively through anonymous SHA-256 hash identifiers and exact execution timestamps under Law No. 8968.',
    recomendacionLatencia:
      'Periodically review service latency and rate limits in the technical log without storing personal data.',
    hallazgoSinCorreo: (n) =>
      `Permanent deletion requests completed without email notice: ${n}, with physical erasure executed successfully and anonymous hash traceability without retaining addresses.`,
    hallazgoTotalBajas: (n) => `Audited permanent deletion requests: ${n}.`,
    respaldoEjecuciones: (tot, fallos) =>
      `Recorded assistant executions: ${tot}, with ${fallos} controlled errors or rate limits.`,
    respaldoConsentimientos: (n) => `Legal consents anonymized after deletion: ${n}.`,
    respaldoBajas: (n) => `Permanent deletion requests completed: ${n}.`,
  },
  ja: {
    estadoConforme: '重大インシデントなしで準拠',
    estadoObservaciones: '運用上の所見あり',
    recomendacionCorreo:
      '通知未送信で完了した退会記録については外部メール配信設定のみを確認し、第8968号法に基づき削除後のメールアドレスや個人識別子の保持は厳格に禁止してください。',
    recomendacionTrazabilidad:
      '第8968号法に基づき、削除申請の監査証跡は匿名ハッシュ識別子SHA-256と正確な実行日時のみによって維持してください。',
    recomendacionLatencia:
      '個人情報を一切保存せず、技術監査ログの応答時間と利用枠を定期的に点検してください。',
    hallazgoSinCorreo: (n) =>
      `メール通知なしで完了した削除申請は ${n} 件であり、物理削除と匿名ハッシュによる追跡はメールアドレスを一切保持せず正常に完了しています。`,
    hallazgoTotalBajas: (n) => `監査対象のアカウント削除申請件数: ${n} 件。`,
    respaldoEjecuciones: (tot, fallos) =>
      `記録されたアシスタント実行件数は ${tot} 件、制御済みエラーまたは制限は ${fallos} 件です。`,
    respaldoConsentimientos: (n) => `退会処理後に匿名化された同意記録: ${n} 件。`,
    respaldoBajas: (n) => `完了した完全削除申請: ${n} 件。`,
  },
  pt: {
    estadoConforme: 'Conforme sem incidentes críticos',
    estadoObservaciones: 'Com observações operacionais',
    recomendacionCorreo:
      'Verificar a configuração e entrega do serviço externo de e-mail para baixas concluídas sem aviso, mantendo proibido guardar endereços ou identificadores pessoais após a exclusão conforme a Lei n.º 8968.',
    recomendacionTrazabilidad:
      'Manter a rastreabilidade legal das solicitações de exclusão exclusivamente por identificador hash anônimo SHA-256 e registro exato de data e hora conforme a Lei n.º 8968.',
    recomendacionLatencia:
      'Monitorar periodicamente a latência e os limites de requisição no registro técnico sem armazenar dados pessoais.',
    hallazgoSinCorreo: (n) =>
      `Solicitações de exclusão concluídas sem e-mail registradas: ${n}, com eliminação física bem-sucedida e rastreabilidade por hash anônimo sem reter endereços.`,
    hallazgoTotalBajas: (n) => `Solicitações de exclusão auditadas: ${n}.`,
    respaldoEjecuciones: (tot, fallos) =>
      `Execuções de assistentes registradas: ${tot}, com ${fallos} falhas controladas ou limites de frequência.`,
    respaldoConsentimientos: (n) => `Consentimentos legais anonimizados após exclusão: ${n}.`,
    respaldoBajas: (n) => `Solicitações de exclusão concluídas: ${n}.`,
  },
  de: {
    estadoConforme: 'Konform ohne kritische Vorfälle',
    estadoObservaciones: 'Mit betrieblichen Hinweisen',
    recomendacionCorreo:
      'Konfiguration und Zustellung des externen E-Mail-Dienstes für Löschungen ohne Versandbestätigung prüfen und gemäß Gesetz Nr. 8968 keinerlei E-Mail-Adressen oder Personenkennungen nach der Löschung speichern.',
    recomendacionTrazabilidad:
      'Die rechtliche Nachvollziehbarkeit von Löschanträgen ausschließlich über anonyme SHA-256-Hashkennungen und exakte Zeitstempel gemäß Gesetz Nr. 8968 sicherstellen.',
    recomendacionLatencia:
      'Antwortzeiten und Ratenbegrenzungen im technischen Protokoll regelmäßig ohne Speicherung personenbezogener Daten prüfen.',
    hallazgoSinCorreo: (n) =>
      `Ohne E-Mail-Bestätigung abgeschlossene Löschanträge: ${n}, mit vollständiger physischer Löschung und anonymer Hash-Nachverfolgung ohne Speicherung von Adressen.`,
    hallazgoTotalBajas: (n) => `Geprüfte Kontolöschanträge: ${n}.`,
    respaldoEjecuciones: (tot, fallos) =>
      `Erfasste Assistentenausführungen: ${tot}, davon ${fallos} kontrollierte Fehler oder Ratenbegrenzungen.`,
    respaldoConsentimientos: (n) => `Nach Löschung anonymisierte Einwilligungen: ${n}.`,
    respaldoBajas: (n) => `Abgeschlossene Löschanträge: ${n}.`,
  },
});

function resolverIdiomaCumplimiento(idioma) {
  const codigo = String(idioma ?? 'es').trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(PLANTILLAS_IDIOMA, codigo) ? codigo : 'es';
}

function limpiarTextoCumplimiento(texto) {
  return String(texto || '')
    .replace(/([a-zA-ZáéíóúÁÉÍÓÚñÑ])\s*\/\s*([a-zA-ZáéíóúÁÉÍÓÚñÑ])/g, '$1 o $2')
    .replace(/\b([a-z]{2,})_([a-z0-9_]{2,})\b/g, (m) => m.replace(/_/g, ' '))
    .replace(/[()（）]/g, '')
    .replace(/base de datos/gi, 'almacenamiento interno')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

function esRecomendacionProhibidaPii(texto) {
  const t = String(texto || '').toLowerCase();
  if (!t) return false;

  const tieneNegacionSegura =
    /(?:prohibid[oa]|sin\s+(?:guardar|almacenar|conservar|retener|registrar)|no\s+(?:guardar|almacenar|conservar|retener)|prohibit(?:ed|ing)?|never\s+(?:store|collect|capture|retain)|without\s+(?:storing|saving|retaining)|mantendo\s+proibido|sem\s+(?:guardar|armazenar|reter)|verboten|keine\s+speicherung|ohne\s+(?:speicherung|aufbewahrung)|保持(?:は)?.*禁止|保存せず|残さず)/i.test(
      t
    );
  if (tieneNegacionSegura) {
    return false;
  }

  const pideRetenerEsPt =
    /(?:captur\w*|guard\w*|almacen\w*|armazen\w*|conserv\w*|retener|reter|reten\w*|registr\w*|recopil\w*|solicit\w*|exig\w*|inclu\w*|manten\w*|manter)\s+(?:siempre\s+|sempre\s+|obligatoriamente\s+|previamente\s+)?(?:el\s+|la\s+|los\s+|las\s+|o\s+|a\s+|os\s+|as\s+|un\s+|una\s+|um\s+|uma\s+)?(?:correo|endere[cç]o\s+de\s+e-?mail|direcci[oó]n\s+de\s+correo|email|e-mail|nombre|nome|c[eé]dula|identificador\s+(?:personal|pessoal|directo|direto)|datos?\s+personal(?:es)?|dados?\s+pessoais)/i.test(
      t
    );

  const pideRetenerEn =
    /(?:collect|capture|store|save|retain|keep|record|require|request|log)\s+(?:(?:the|an?|each|every|all)\s+)?(?:(?:user|applicant|requester|consumer|customer)(?:'s|s)?\s+)?(?:e-?mail|email\s+address|name|full\s+name|personal\s+(?:data|identifier|info)|direct\s+identifier)/i.test(
      t
    );

  const pideRetenerDe =
    /(?:erfassen|speichern|aufbewahren|behalten|anfordern|protokollieren)\s+(?:sie\s+|der\s+|die\s+|den\s+)?(?:e-?mail(?:-?adresse)?|mailadresse|namen|personenbezogene\s+daten|direkte\s+kennung)|(?:e-?mail(?:-?adresse)?|mailadresse|namen|personenbezogene\s+daten|direkte\s+kennung).{0,48}(?:erfassen|speichern|aufbewahren|behalten|anfordern|protokollieren)/i.test(
      t
    );

  const pideRetenerJa =
    /(?:メール|メールアドレス|氏名|個人識別子|個人情報).{0,24}(?:記録|保存|収集|保持|取得|登録)(?:する|すべき|してください)/i.test(
      t
    );

  const malinterpretaSinCorreo =
    /(?:falta\s+(?:de\s+)?(?:registro|captura)\s+del?\s+correo|no\s+se\s+(?:registr[oó]|captur[oó]|solicit[oó])\s+el\s+correo|omitid[ao]\s+al\s+momento\s+de\s+la\s+solicitud|missing\s+email\s+capture|failed\s+to\s+record\s+(?:the\s+)?email|fehlende\s+e-?mail-erfassung|メールアドレスの未記録)/i.test(
      t
    );

  return pideRetenerEsPt || pideRetenerEn || pideRetenerDe || pideRetenerJa || malinterpretaSinCorreo;
}

function sanitizarReporteCumplimiento(salida, metricasGobernanza = {}, idioma = 'es') {
  const codigoIdioma = resolverIdiomaCumplimiento(idioma);
  const textos = PLANTILLAS_IDIOMA[codigoIdioma];
  const sinCorreo = Number(metricasGobernanza?.eliminaciones_sin_correo || 0);
  const estadoGeneral = limpiarTextoCumplimiento(salida?.estado_general || textos.estadoConforme);

  const hallazgosLimpios = [];
  let reemplazoHallazgoSinCorreo = false;
  for (const h of salida?.hallazgos || []) {
    const limpio = limpiarTextoCumplimiento(h);
    if (!limpio) continue;
    if (esRecomendacionProhibidaPii(limpio)) {
      if (!reemplazoHallazgoSinCorreo) {
        hallazgosLimpios.push(textos.hallazgoSinCorreo(sinCorreo));
        reemplazoHallazgoSinCorreo = true;
      }
      continue;
    }
    hallazgosLimpios.push(limpio);
  }

  const recomendacionesLimpias = [];
  let huboReemplazoPii = false;
  for (const r of salida?.recomendaciones_gobernanza || []) {
    const limpio = limpiarTextoCumplimiento(r);
    if (!limpio) continue;
    if (esRecomendacionProhibidaPii(limpio)) {
      huboReemplazoPii = true;
      continue;
    }
    recomendacionesLimpias.push(limpio);
  }

  const recomendacionSegura = sinCorreo > 0 ? textos.recomendacionCorreo : textos.recomendacionTrazabilidad;
  if (huboReemplazoPii) {
    recomendacionesLimpias.unshift(recomendacionSegura);
  } else if (recomendacionesLimpias.length === 0) {
    recomendacionesLimpias.push(recomendacionSegura);
  }

  return {
    estado_general: estadoGeneral,
    hallazgos:
      hallazgosLimpios.length > 0
        ? hallazgosLimpios
        : [textos.hallazgoTotalBajas(Number(metricasGobernanza?.total_eliminaciones || 0))],
    recomendaciones_gobernanza: recomendacionesLimpias,
  };
}

function construirRespaldoCumplimiento(metricasGobernanza, idioma = 'es') {
  const codigoIdioma = resolverIdiomaCumplimiento(idioma);
  const textos = PLANTILLAS_IDIOMA[codigoIdioma];
  const fallos = metricasGobernanza.ejecuciones_error_o_rate_limit || 0;
  const sinCorreo = Number(metricasGobernanza.eliminaciones_sin_correo || 0);
  return {
    estado_general: fallos > 0 ? textos.estadoObservaciones : textos.estadoConforme,
    hallazgos: [
      textos.respaldoEjecuciones(metricasGobernanza.total_ejecuciones_ia || 0, fallos),
      textos.respaldoConsentimientos(metricasGobernanza.consentimientos_anonimizados || 0),
      textos.respaldoBajas(metricasGobernanza.total_eliminaciones || 0),
    ],
    recomendaciones_gobernanza: [
      textos.recomendacionLatencia,
      sinCorreo > 0 ? textos.recomendacionCorreo : textos.recomendacionTrazabilidad,
    ],
    degradado: true,
  };
}

async function generarReporteCumplimientoIa({ usuarioId, metricasGobernanza, idioma = 'es' }) {
  const config = AGENTES_TEXTO_CONFIG.AGENTE_8_CUMPLIMIENTO;
  const env = getEnv();
  const codigoIdioma = resolverIdiomaCumplimiento(idioma);

  const datosEntrada = {
    ...metricasGobernanza,
    idioma_codigo: codigoIdioma,
    idioma_objetivo: NOMBRES_IDIOMA[codigoIdioma],
    contexto_normativo_ley_8968: {
      identificacion_solicitudes_baja: 'hash_anonimo_sha256_sin_pii',
      significado_eliminaciones_sin_correo:
        'Baja fisica y anonimizacion exitosas al 100% sin conservar correos; fallo u omision unicamente del acuse externo por correo',
      prohibido_conservar_correo_o_nombre: true,
    },
  };

  try {
    const salida = await groqClient.ejecutarAgenteTexto({
      usuarioId,
      codigoAgente: config.codigoAgente,
      modelo: env.GROQ_MODEL_TEXT,
      systemPrompt: config.systemPrompt,
      datosEntrada,
      schemaSalida: config.schemaSalida,
      maxTokens: config.maxTokens,
      temperature: config.temperature,
    });
    return {
      ...sanitizarReporteCumplimiento(salida, metricasGobernanza, codigoIdioma),
      degradado: false,
    };
  } catch (err) {
    await groqClient.registrarBitacoraIa({
      usuarioId,
      codigoAgente: config.codigoAgente,
      modeloGroq: env.GROQ_MODEL_TEXT,
      latenciaMs: 0,
      estado: 'degradado',
      resumenSinPii: 'Plantilla de respaldo aplicada en Agente 8',
    });
    return construirRespaldoCumplimiento(metricasGobernanza, codigoIdioma);
  }
}

module.exports = {
  generarReporteCumplimientoIa,
  construirRespaldoCumplimiento,
  sanitizarReporteCumplimiento,
  esRecomendacionProhibidaPii,
  resolverIdiomaCumplimiento,
};
