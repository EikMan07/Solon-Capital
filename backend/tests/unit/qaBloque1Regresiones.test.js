'use strict';

const { formatearMonto, formatearPorcentaje } = require('../../src/utils/formatters');
const { construirPlantillaRespaldo } = require('../../src/services/ia/saludFinancieraAgent');
const { construirRespaldoEstratega } = require('../../src/services/ia/estrategaAmortizacionAgent');
const { construirRespaldoEjecutivo } = require('../../src/services/ia/reportesEjecutivosAgent');
const { construirRespaldoCumplimiento } = require('../../src/services/ia/cumplimientoLey8968Agent');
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

      expect(llamadas[0].body.subject).toBe('Bienvenido a Solón Capital');
      expect(llamadas[0].body.html).toContain('<html lang="es">');

      expect(llamadas[1].body.subject).toBe('Alerta de variación cambiaria BCCR - Solón Capital');
      expect(llamadas[1].body.html).toContain('440.90 CRC');
      expect(llamadas[1].body.html).toContain('445.95 CRC');
      expect(llamadas[1].body.html).toContain('variación');
      expect(llamadas[1].body.html).toContain('dólares');

      expect(llamadas[2].body.subject).toBe('Confirmación de baja definitiva - Solón Capital');
      expect(llamadas[2].body.html).toContain('eliminación');
      expect(llamadas[2].body.html).toContain('supresión');
    } finally {
      global.fetch = fetchOriginal;
    }
  });
});
