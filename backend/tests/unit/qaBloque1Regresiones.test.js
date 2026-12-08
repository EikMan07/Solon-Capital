'use strict';

const { formatearMonto, formatearPorcentaje } = require('../../src/utils/formatters');
const groqClient = require('../../src/services/ia/groqClient');
const saludFinancieraAgent = require('../../src/services/ia/saludFinancieraAgent');
const cumplimientoLey8968Agent = require('../../src/services/ia/cumplimientoLey8968Agent');
const { construirPlantillaRespaldo } = saludFinancieraAgent;
const { construirRespaldoEstratega } = require('../../src/services/ia/estrategaAmortizacionAgent');
const { construirRespaldoEjecutivo } = require('../../src/services/ia/reportesEjecutivosAgent');
const { construirRespaldoCumplimiento } = cumplimientoLey8968Agent;
const ragService = require('../../src/services/ragService');
const analisisService = require('../../src/services/analisisService');
const motorFinancieroService = require('../../src/services/motorFinancieroService');
const emailService = require('../../src/services/emailService');

describe('QA Bloque 1 - Regresiones de formato, RAG, tasa escalonada y correos Resend', () => {
  test('Formateador monetario protege cero, agrega simbolo, separadores y 2 decimales', () => {
    expect(formatearMonto(0, 'CRC')).toBe('₡0,00');
    expect(formatearMonto(674000, 'CRC')).toBe('₡674 000,00');
    expect(formatearMonto(337107.5, 'CRC')).toBe('₡337 107,50');
    expect(formatearMonto(-15000.25, 'CRC')).toBe('-₡15 000,25');
    expect(formatearMonto(1250.5, 'USD')).toBe('US$1 250,50');
    expect(formatearPorcentaje(0)).toBe('0.00%');
    expect(formatearPorcentaje(30.2)).toBe('30.20%');
  });

  test('Respaldos deterministas (Agentes 4, 6, 7 y 8) usan formato limpio, tildes y sin snake_case', () => {
    const textoA6 = construirPlantillaRespaldo({
      moneda: 'CRC',
      dti_porcentaje: 30.21,
      tramo_dti: 'precaucion',
      costo_total_real: 2939614.44,
      intereses_totales: 1139614.44,
      excedente_libre_residual: 0,
      deficit_flujo: true,
      tipo_cambio_degradado: false,
      estado_validacion_tributaria: 'activo',
    });

    expect(textoA6).toContain('30.21% (tramo de precaución, entre 25.01% y 35.00%)');
    expect(textoA6).not.toContain('))');
    expect(textoA6).toContain('₡2 939 614,44');
    expect(textoA6).toContain('₡1 139 614,44');
    expect(textoA6).toContain('Atención:');
    expect(textoA6).toContain('₡0,00');

    const respaldoA4 = construirRespaldoEstratega({
      moneda: 'CRC',
      abonoExtraMensual: 50000,
      mesesReducidos: 5,
      interesesAhorrados: 185400.5,
      deficitFlujo: false,
    });
    expect(respaldoA4.recomendacion_principal).toContain('₡50 000,00');
    expect(respaldoA4.recomendacion_principal).toContain('₡185 400,50');
    expect(respaldoA4.pasos_accionables[0]).toContain('amortización');

    const respaldoA7 = construirRespaldoEjecutivo({
      total_analisis: 10,
      dti_promedio: 28.5,
      analisis_criticos: 2,
      total_usuarios: 5,
      total_casos_asesoria: 1,
    });
    expect(respaldoA7.resumen_ejecutivo).toContain('28.50%');
    expect(respaldoA7.resumen_ejecutivo).toContain('análisis');

    const respaldoA8 = construirRespaldoCumplimiento({
      total_ejecuciones_ia: 12,
      ejecuciones_error_o_rate_limit: 1,
      consentimientos_anonimizados: 2,
      total_eliminaciones: 1,
    });
    expect(respaldoA8.estado_general).toBe('Con observaciones operativas');
    expect(respaldoA8.estado_general).not.toContain('_');
  });

  test('ragService filtra stopwords en pregunta fuera de dominio y conserva terminos de dominio CR', () => {
    const fueraDominio = ragService.extraerTerminosSignificativos(
      '¿Cuáles son los impuestos vigentes para comprar acciones tecnológicas en la bolsa de Japón?'
    );
    expect(fueraDominio.terminos).toEqual([]);
    expect(fueraDominio.terminosDominio).toEqual([]);

    const usura = ragService.extraerTerminosSignificativos(
      '¿Qué establece la Ley de Usura en Costa Rica sobre tasas máximas y cómo puedo proteger mis derechos al financiar una compra?'
    );
    expect(usura.terminosDominio).toEqual(expect.arrayContaining(['ley', 'usura', 'tasas', 'derechos']));
  });

  test('analisisService adjunta proyeccion_escalonada coherente con motorFinancieroService y null cuando no aplica', () => {
    const analisisEscalonado = {
      precio_contado: 1800000,
      prima: 0,
      plazo_meses: 24,
      tasa_anual_nominal: 18,
      tiene_tasa_escalonada: true,
      tasa_escalonada_anual: 38,
      mes_inicio_escalonada: 7,
      costo_total_real: 2939614.44,
    };

    const serializado = analisisService.serializarAnalisisConProyeccion(analisisEscalonado);
    const esperado = motorFinancieroService.proyectarTasaEscalonada(1800000, 24, 18, 38, 7);

    expect(serializado.proyeccion_escalonada).toEqual({
      cuota_promocional_mensual: esperado.cuotaPromocional,
      cuota_escalonada_mensual: esperado.cuotaEscalonada,
      saldo_en_transicion: esperado.saldoEnTransicion,
      mes_inicio_escalonada: 7,
    });

    const analisisFijo = analisisService.serializarAnalisisConProyeccion({
      ...analisisEscalonado,
      tiene_tasa_escalonada: false,
    });
    expect(analisisFijo.proyeccion_escalonada).toBeNull();
  });

  test('emailService genera HTML con lang="es", tildes y montos cambiarios a 2 decimales', async () => {
    const fetchOriginal = global.fetch;
    const llamadas = [];
    global.fetch = jest.fn(async (url, opciones) => {
      llamadas.push({ url, body: JSON.parse(opciones.body) });
      return { ok: true, json: async () => ({ id: 'msg_test_1' }) };
    });

    try {
      await emailService.enviarCorreoBienvenida('deudor@solon.test', 'Camila');
      await emailService.enviarAlertaCambiaria('deudor@solon.test', 'Camila', {
        fecha: '2026-11-26',
        compra_usd: 440.9,
        venta_usd: 445.95,
        variacion_pct: 1.5,
      });
      await emailService.enviarCorreoConfirmacionBaja('deudor@solon.test', 'Camila');

      expect(llamadas).toHaveLength(3);

      expect(llamadas[0].body.subject).toBe('Su cuenta en Solón Capital está lista');
      expect(llamadas[0].body.html).toContain('<html lang="es">');
      expect(llamadas[0].body.html).toContain('SOLÓN CAPITAL');

      expect(llamadas[1].body.subject).toBe('Alerta de variación cambiaria BCCR en Solón Capital');
      expect(llamadas[1].body.html).toContain('440.90 CRC');
      expect(llamadas[1].body.html).toContain('445.95 CRC');
      expect(llamadas[1].body.html).toContain('variación');
      expect(llamadas[1].body.html).toContain('dólares');

      expect(llamadas[2].body.subject).toBe('Confirmación de eliminación de cuenta en Solón Capital');
      expect(llamadas[2].body.html).toContain('eliminación');
      expect(llamadas[2].body.html).toContain('supresión');
    } finally {
      global.fetch = fetchOriginal;
    }
  });

  test('Bloque 5-A: Agente 6 formatea excedente en moneda_perfil CRC cuando credito es USD y reporta exposicion cambiaria real', async () => {
    const plantillaDual = construirPlantillaRespaldo({
      moneda: 'USD',
      moneda_credito: 'USD',
      moneda_perfil: 'CRC',
      exposicion_cambiaria: true,
      dti_porcentaje: 64.56,
      tramo_dti: 'sobreendeudamiento_critico',
      costo_total_real: 52650,
      intereses_totales: 18650,
      excedente_libre_residual: 21467.31,
      deficit_flujo: false,
      tipo_cambio_degradado: false,
      estado_validacion_tributaria: 'verificado',
    });

    expect(plantillaDual).toContain('US$52 650,00');
    expect(plantillaDual).toContain('₡21 467,31');
    expect(plantillaDual).not.toContain('US$21 467,31');
    expect(plantillaDual).toContain('exposición cambiaria real');

    const spyGroq = jest.spyOn(groqClient, 'ejecutarAgenteTexto').mockResolvedValue({
      resumen_ejecutivo:
        'Su DTI es de 64.56% con un excedente libre residual de 21,467.31 USD. No se detecta exposición cambiaria adicional porque el tipo de cambio degradado está desactivado.',
      alertas_clave: ['Revisar el impacto de tipo_cambio_degradado y cuota en USD'],
      recomendaciones_practicas: ['Solicitar cotización por escrito antes de firmar'],
    });

    try {
      const resultado = await saludFinancieraAgent.generarResumenSalud({
        usuarioId: 1,
        monedaPerfil: 'CRC',
        analisis: {
          moneda: 'USD',
          precio_contado: 34000,
          prima: 0,
          cuota: 877.5,
          periodicidad: 'mensual',
          plazo_meses: 60,
          tasa_anual_nominal: 18.5,
          tasa_efectiva_anual: 20.15,
          es_tasa_implicita: false,
          tiene_tasa_escalonada: false,
          costo_total_real: 52650,
          intereses_totales: 18650,
          dti_porcentaje: 64.56,
          tramo_dti: 'sobreendeudamiento_critico',
          excedente_libre_residual: 21467.31,
          deficit_flujo: false,
          estado_validacion_tributaria: 'verificado',
          tipo_cambio_degradado: false,
        },
      });

      expect(spyGroq).toHaveBeenCalledTimes(1);
      expect(spyGroq.mock.calls[0][0].datosEntrada).toMatchObject({
        moneda_credito: 'USD',
        moneda_perfil: 'CRC',
        exposicion_cambiaria: true,
      });
      expect(resultado.degradado).toBe(false);
      expect(resultado.resumen).toContain('₡21,467.31');
      expect(resultado.resumen).not.toContain('21,467.31 USD');
      expect(resultado.resumen).not.toContain('No se detecta exposición cambiaria');
      expect(resultado.resumen).toContain('exposición cambiaria real');
      expect(resultado.resumen).not.toMatch(/\bDTI\b/);
      expect(resultado.resumen).not.toContain('tipo de cambio degradado');
      expect(resultado.resumen).not.toMatch(/[a-z]{2,}_[a-z0-9_]{2,}/);
    } finally {
      spyGroq.mockRestore();
    }
  });

  test('Bloque 5-A: Agente 8 filtra recomendaciones que pidan guardar correos o PII de usuarios eliminados', async () => {
    const spyGroq = jest.spyOn(groqClient, 'ejecutarAgenteTexto').mockResolvedValue({
      estado_general: 'Con observaciones operativas',
      hallazgos: [
        'Se detectaron 19 de 20 solicitudes en estado completada_sin_correo por falta de registro del correo electrónico del solicitante.',
        'La bitacora_agentes_ia opera sin exposición de datos personales.',
      ],
      recomendaciones_gobernanza: [
        'Capturar siempre el correo electrónico o identificador personal del solicitante al momento de la solicitud de eliminación.',
        'Mantener la auditoría periódica de consentimientos anonimizados.',
      ],
    });

    try {
      const reporte = await cumplimientoLey8968Agent.generarReporteCumplimientoIa({
        usuarioId: 2,
        metricasGobernanza: {
          total_ejecuciones_ia: 25,
          ejecuciones_error_o_rate_limit: 1,
          consentimientos_activos: 4,
          consentimientos_anonimizados: 20,
          total_eliminaciones: 20,
          eliminaciones_sin_correo: 19,
        },
      });

      expect(spyGroq).toHaveBeenCalledTimes(1);
      expect(spyGroq.mock.calls[0][0].datosEntrada.contexto_normativo_ley_8968).toMatchObject({
        prohibido_conservar_correo_o_nombre: true,
      });

      const textoTodo = [
        reporte.estado_general,
        ...reporte.hallazgos,
        ...reporte.recomendaciones_gobernanza,
      ].join(' ');

      expect(textoTodo).not.toMatch(/capturar siempre el correo/i);
      expect(textoTodo).not.toMatch(/falta de registro del correo/i);
      expect(textoTodo).not.toMatch(/[a-z]{2,}_[a-z0-9_]{2,}/);
      expect(textoTodo).not.toMatch(/[()]/);
      expect(textoTodo).not.toMatch(/base de datos/i);
      expect(textoTodo).toContain('Ley N.º 8968');

      const respaldoCumplimiento = cumplimientoLey8968Agent.construirRespaldoCumplimiento({
        total_ejecuciones_ia: 12,
        ejecuciones_error_o_rate_limit: 0,
        consentimientos_anonimizados: 3,
        total_eliminaciones: 3,
        eliminaciones_sin_correo: 2,
      });
      const textoRespaldo = [
        respaldoCumplimiento.estado_general,
        ...respaldoCumplimiento.hallazgos,
        ...respaldoCumplimiento.recomendaciones_gobernanza,
      ].join(' ');
      expect(textoRespaldo).not.toMatch(/[()]/);
      expect(textoRespaldo).not.toMatch(/base de datos/i);
    } finally {
      spyGroq.mockRestore();
    }
  });

  test('Bloque 5-A simetria cambiaria: credito CRC sobre perfil USD y misma moneda CRC sobre CRC', async () => {
    const respaldoCrcEnUsd = saludFinancieraAgent.construirPlantillaRespaldo({
      moneda: 'CRC',
      moneda_credito: 'CRC',
      moneda_perfil: 'USD',
      precio_contado: 1500000,
      prima: 0,
      cuota: 85000,
      periodicidad: 'mensual',
      plazo_meses: 24,
      tasa_anual_nominal: 22,
      tasa_efectiva_anual: 24.36,
      costo_total_real: 2040000,
      intereses_totales: 540000,
      dti_porcentaje: 42.5,
      tramo_dti: 'riesgo_alto',
      excedente_libre_residual: 410.25,
      deficit_flujo: false,
      estado_validacion_tributaria: 'verificado',
    });
    expect(respaldoCrcEnUsd).toContain('₡2 040 000,00');
    expect(respaldoCrcEnUsd).toContain('US$410,25');
    expect(respaldoCrcEnUsd).not.toContain('₡410,25');
    expect(respaldoCrcEnUsd).toContain('exposición cambiaria real');

    const respaldoMismaMoneda = saludFinancieraAgent.construirPlantillaRespaldo({
      moneda: 'CRC',
      moneda_credito: 'CRC',
      moneda_perfil: 'CRC',
      precio_contado: 1500000,
      prima: 0,
      cuota: 85000,
      periodicidad: 'mensual',
      plazo_meses: 24,
      tasa_anual_nominal: 22,
      tasa_efectiva_anual: 24.36,
      costo_total_real: 2040000,
      intereses_totales: 540000,
      dti_porcentaje: 20.5,
      tramo_dti: 'saludable',
      excedente_libre_residual: 215000,
      deficit_flujo: false,
      estado_validacion_tributaria: 'verificado',
    });
    expect(respaldoMismaMoneda).not.toContain('exposición cambiaria');
  });

  test('Cierre Paso 5: Agente 6 corrige alucinacion 0.12% vs 12%, protege colision 0.25% vs 25%, tasas y dti=0', () => {
    const corregido = saludFinancieraAgent.sanitizarTextoSaludFinanciera(
      'Esta cuota representa un 12% del ingreso mensual (dti = 0.12) con tasa 7.12% TNA en (CRC) (₡).',
      {
        dtiPorcentaje: 0.12,
        monedaCredito: 'CRC',
        monedaPerfil: 'CRC',
      }
    );
    expect(corregido).toContain('0.12%');
    expect(corregido).not.toMatch(/(?<![\d.])12%/);
    expect(corregido).toContain('7.12% TNA');
    expect(corregido).not.toMatch(/dti\s*=/i);
    expect(corregido).not.toMatch(/[()]/);

    const umbralPreservado = saludFinancieraAgent.sanitizarTextoSaludFinanciera(
      'Su carga es de 0.25%, muy por debajo del 25% recomendado y lejos del 50%.',
      { dtiPorcentaje: 0.25, monedaCredito: 'CRC', monedaPerfil: 'CRC' }
    );
    expect(umbralPreservado).toContain('0.25%');
    expect(umbralPreservado).toContain('debajo del 25% recomendado');
    expect(umbralPreservado).toContain('50%');

    const alucinacionConUmbral = saludFinancieraAgent.sanitizarTextoSaludFinanciera(
      'Su nivel de endeudamiento es del 25% y está por debajo del 25% recomendado.',
      { dtiPorcentaje: 0.25, monedaCredito: 'CRC', monedaPerfil: 'CRC' }
    );
    expect(alucinacionConUmbral).toContain('es del 0.25%');
    expect(alucinacionConUmbral).toContain('debajo del 25% recomendado');

    const ceroSeguro = saludFinancieraAgent.sanitizarTextoSaludFinanciera(
      'Ingreso sin cargas vigentes registradas en este momento.',
      { dtiPorcentaje: 0, monedaCredito: 'CRC', monedaPerfil: 'CRC' }
    );
    expect(ceroSeguro).not.toContain('NaN');

    const realDoce = saludFinancieraAgent.sanitizarTextoSaludFinanciera(
      'Esta cuota representa un 12% del ingreso mensual.',
      {
        dtiPorcentaje: 12,
        monedaCredito: 'CRC',
        monedaPerfil: 'CRC',
      }
    );
    expect(realDoce).toContain('12%');
  });

  test('Cierre Paso 5: Agente 8 genera respaldo en en/ja/pt/de sin espanol y bloquea PII multiidioma', async () => {
    const metricas = {
      total_ejecuciones_ia: 15,
      ejecuciones_error_o_rate_limit: 1,
      consentimientos_anonimizados: 4,
      total_eliminaciones: 4,
      eliminaciones_sin_correo: 3,
    };

    for (const [idioma, esperado] of [
      ['en', /Compliant|operational observations/i],
      ['ja', /運用上の所見|準拠/],
      ['pt', /observações operacionais|Conforme/i],
      ['de', /betrieblichen Hinweisen|Konform/i],
    ]) {
      const respaldo = cumplimientoLey8968Agent.construirRespaldoCumplimiento(metricas, idioma);
      const todo = [respaldo.estado_general, ...respaldo.hallazgos, ...respaldo.recomendaciones_gobernanza].join(' ');
      expect(todo).toMatch(esperado);
      expect(todo).not.toMatch(/[()]/);
      expect(todo).not.toMatch(/Solicitudes de eliminaci[oó]n/i);
    }

    const spyGroq = jest.spyOn(groqClient, 'ejecutarAgenteTexto').mockResolvedValue({
      estado_general: 'With operational observations',
      hallazgos: [
        'Missing email capture during deletion caused 3 deletions without email.',
        'All logs remain anonymized.',
      ],
      recomendaciones_gobernanza: [
        'Collect the applicant email address before executing permanent account erasure.',
        'Review rate limits monthly.',
      ],
    });

    try {
      const repEn = await cumplimientoLey8968Agent.generarReporteCumplimientoIa({
        usuarioId: 4,
        metricasGobernanza: metricas,
        idioma: 'en',
      });
      const textoEn = [repEn.estado_general, ...repEn.hallazgos, ...repEn.recomendaciones_gobernanza].join(' ');
      expect(textoEn).not.toMatch(/collect the applicant email/i);
      expect(textoEn).not.toMatch(/missing email capture/i);
      expect(textoEn).toContain('Law No. 8968');

      for (const frasePii of [
        'guardar el correo electronico del solicitante',
        "always store the requester's email address upon deletion",
        '削除時に申請者のメールアドレスを保存する',
        'armazenar o e-mail do solicitante na exclusão',
        'E-Mail-Adresse des Antragstellers bei Löschung speichern',
      ]) {
        expect(cumplimientoLey8968Agent.esRecomendacionProhibidaPii(frasePii)).toBe(true);
      }
    } finally {
      spyGroq.mockRestore();
    }
  });
});
