'use strict';

jest.mock('../../src/services/ia/groqClient', () => ({
  ejecutarAgenteVision: jest.fn(),
  ejecutarAgenteTexto: jest.fn(),
  registrarBitacoraIa: jest.fn().mockResolvedValue(undefined),
}));

const fs = require('fs');
const groqClient = require('../../src/services/ia/groqClient');
const extractorEtiquetasAgent = require('../../src/services/ia/extractorEtiquetasAgent');
const reportesEjecutivosAgent = require('../../src/services/ia/reportesEjecutivosAgent');

describe('Agente 1 (extractorEtiquetasAgent) y Agente 7 (reportesEjecutivosAgent) con mocks aislados', () => {
  afterEach(() => {
    jest.clearAllMocks();
    jest.restoreAllMocks();
  });

  describe('extractorEtiquetasAgent (Agente 1 — Groq Vision)', () => {
    test('Extrae y normaliza campos numericos/nulos desde Groq Vision sin escribir imagen a disco', async () => {
      const writeSpy = jest.spyOn(fs, 'writeFile').mockImplementation(() => {});
      const writeSyncSpy = jest.spyOn(fs, 'writeFileSync').mockImplementation(() => {});
      const writePromiseSpy = jest.spyOn(fs.promises, 'writeFile').mockResolvedValue(undefined);

      groqClient.ejecutarAgenteVision.mockImplementation(async ({ schemaSalida }) =>
        schemaSalida.parse({
          nombre_producto: '  Refrigeradora Samsung Inverter 14 pies  ',
          comercio_nombre: 'Electrodomesticos CR',
          cedula_juridica: '',
          moneda: 'CRC',
          precio_contado: '450000',
          prima: '',
          cuota: '25000.5',
          periodicidad: 'mensual',
          plazo_meses: '24',
          tasa_anual_nominal: null,
          confianza_campos: {
            nombre_producto: 'alta',
            precio_contado: 'alta',
            cuota: 'baja',
            plazo_meses: 'baja',
          },
          campos_faltantes: ['cedula_juridica', 'prima', 'tasa_anual_nominal'],
        })
      );

      const bufferImagen = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
      const resultado = await extractorEtiquetasAgent.extraerEtiqueta({
        usuarioId: 12,
        bufferImagen,
        mimeType: 'image/jpeg',
      });

      expect(groqClient.ejecutarAgenteVision).toHaveBeenCalledTimes(1);
      expect(groqClient.ejecutarAgenteVision).toHaveBeenCalledWith(
        expect.objectContaining({
          usuarioId: 12,
          codigoAgente: 'AGENTE_1_EXTRACTOR',
          modelo: 'qwen/qwen3.8-27b',
          bufferImagen,
          mimeType: 'image/jpeg',
          maxTokens: 900,
          temperature: 0.1,
        })
      );
      expect(resultado).toEqual({
        datos_extraidos: {
          nombre_producto: 'Refrigeradora Samsung Inverter 14 pies',
          comercio_nombre: 'Electrodomesticos CR',
          cedula_juridica: null,
          moneda: 'CRC',
          precio_contado: 450000,
          prima: null,
          cuota: 25000.5,
          periodicidad: 'mensual',
          plazo_meses: 24,
          tasa_anual_nominal: null,
        },
        confianza_campos: {
          nombre_producto: 'alta',
          precio_contado: 'alta',
          cuota: 'baja',
          plazo_meses: 'baja',
        },
        campos_faltantes: ['cedula_juridica', 'prima', 'tasa_anual_nominal'],
        campos_por_validar: ['cuota', 'plazo_meses'],
        modo_manual: false,
      });

      expect(writeSpy).not.toHaveBeenCalled();
      expect(writeSyncSpy).not.toHaveBeenCalled();
      expect(writePromiseSpy).not.toHaveBeenCalled();
      expect(groqClient.registrarBitacoraIa).not.toHaveBeenCalled();
    });

    test('Degrada a modo_manual ante HTTP 429, timeout o JSON malformado sin escribir imagen a disco', async () => {
      const writeSyncSpy = jest.spyOn(fs, 'writeFileSync').mockImplementation(() => {});
      const bufferImagen = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);

      // 1. Error 429 rate limit
      groqClient.ejecutarAgenteVision.mockRejectedValueOnce(
        Object.assign(new Error('Rate limit'), { codigo: 'GROQ_RATE_LIMIT' })
      );
      const res429 = await extractorEtiquetasAgent.extraerEtiqueta({
        usuarioId: 12,
        bufferImagen,
        mimeType: 'image/jpeg',
      });

      expect(res429.modo_manual).toBe(true);
      expect(res429.datos_extraidos).toBeNull();
      expect(res429.campos_por_validar).toEqual([]);
      expect(res429.campos_faltantes).toEqual(
        expect.arrayContaining(['nombre_producto', 'precio_contado', 'cuota', 'plazo_meses'])
      );
      expect(res429.motivo_degradacion).toBe('GROQ_RATE_LIMIT');
      expect(groqClient.registrarBitacoraIa).toHaveBeenCalledWith(
        expect.objectContaining({
          usuarioId: 12,
          codigoAgente: 'AGENTE_1_EXTRACTOR',
          modeloGroq: 'qwen/qwen3.8-27b',
          estado: 'degradado',
        })
      );

      // 2. JSON malformado / esquema invalido en schemaExtraccionEtiqueta (ej. clave extra no permitida o cuota <= 0)
      groqClient.ejecutarAgenteVision.mockImplementationOnce(async ({ schemaSalida }) =>
        schemaSalida.parse({
          nombre_producto: 'Pantalla',
          cuota: -50,
          campo_inventado: true,
        })
      );
      const resMalformado = await extractorEtiquetasAgent.extraerEtiqueta({
        usuarioId: 12,
        bufferImagen,
        mimeType: 'image/jpeg',
      });
      expect(resMalformado.modo_manual).toBe(true);
      expect(resMalformado.datos_extraidos).toBeNull();
      expect(resMalformado.motivo_degradacion).toBe('GROQ_NO_DISPONIBLE');

      // 3. Timeout o error de red sin codigo explicito
      groqClient.ejecutarAgenteVision.mockRejectedValueOnce(new Error('Timeout vision'));
      const resTimeout = await extractorEtiquetasAgent.extraerEtiqueta({
        usuarioId: 12,
        bufferImagen,
        mimeType: 'image/jpeg',
      });
      expect(resTimeout.modo_manual).toBe(true);
      expect(resTimeout.motivo_degradacion).toBe('GROQ_NO_DISPONIBLE');
      expect(writeSyncSpy).not.toHaveBeenCalled();
    });
  });

  describe('reportesEjecutivosAgent (Agente 7 — Estadisticas Agregadas)', () => {
    const agregadosAnonimos = {
      total_usuarios: 64,
      total_analisis: 185,
      analisis_criticos: 27,
      total_casos_asesoria: 14,
      dti_promedio: 36.42,
    };

    function verificarSalidaSinPiiNiSnakeCase(reporte) {
      const textoCompleto = [
        reporte.resumen_ejecutivo,
        ...(reporte.tendencias || []),
        ...(reporte.alertas_agregadas || []),
      ].join(' ');
      expect(textoCompleto).not.toContain('@');
      expect(textoCompleto).not.toMatch(/\b[1-9]-\d{4}-\d{4}\b/);
      expect(textoCompleto).not.toMatch(/[a-z]{2,}_[a-z0-9_]{2,}/);
    }

    test('Genera reporte ejecutivo con metricas agregadas sin PII ni snake_case en la salida', async () => {
      groqClient.ejecutarAgenteTexto.mockImplementationOnce(async ({ schemaSalida, datosEntrada }) => {
        expect(datosEntrada).toEqual(agregadosAnonimos);
        return schemaSalida.parse({
          resumen_ejecutivo:
            'Se registran 185 análisis en plataforma con un nivel promedio de endeudamiento de 36.42% y 27 evaluaciones críticas.',
          tendencias: [
            'La demanda de acompañamiento opt-in suma 14 casos activos sobre 64 usuarios registrados.',
          ],
          alertas_agregadas: [
            'Monitorear capacidad de atención para las evaluaciones ubicadas en sobreendeudamiento crítico.',
          ],
        });
      });

      const reporte = await reportesEjecutivosAgent.generarReporteEjecutivoIa({
        usuarioId: 5,
        agregados: agregadosAnonimos,
      });

      expect(groqClient.ejecutarAgenteTexto).toHaveBeenCalledWith(
        expect.objectContaining({
          usuarioId: 5,
          codigoAgente: 'AGENTE_7_REPORTES',
          modelo: 'openai/gpt-oss-120b',
          datosEntrada: agregadosAnonimos,
          temperature: 0.2,
        })
      );
      expect(reporte.degradado).toBe(false);
      expect(reporte.resumen_ejecutivo).toContain('36.42%');
      verificarSalidaSinPiiNiSnakeCase(reporte);
      expect(groqClient.registrarBitacoraIa).not.toHaveBeenCalled();
    });

    test('Activa plantilla determinista de respaldo cuando Groq falla (con y sin casos criticos) sin PII ni snake_case', async () => {
      groqClient.ejecutarAgenteTexto.mockRejectedValueOnce(new Error('Groq 503'));

      const respaldoCritico = await reportesEjecutivosAgent.generarReporteEjecutivoIa({
        usuarioId: 5,
        agregados: agregadosAnonimos,
      });

      expect(groqClient.registrarBitacoraIa).toHaveBeenCalledWith(
        expect.objectContaining({
          usuarioId: 5,
          codigoAgente: 'AGENTE_7_REPORTES',
          modeloGroq: 'openai/gpt-oss-120b',
          estado: 'degradado',
        })
      );
      expect(respaldoCritico.degradado).toBe(true);
      expect(respaldoCritico.resumen_ejecutivo).toContain('185 análisis');
      expect(respaldoCritico.resumen_ejecutivo).toContain('36.42%');
      expect(respaldoCritico.alertas_agregadas[0]).toContain('> 50.00%');
      verificarSalidaSinPiiNiSnakeCase(respaldoCritico);

      groqClient.ejecutarAgenteTexto.mockRejectedValueOnce(new Error('Timeout'));
      const respaldoEstable = await reportesEjecutivosAgent.generarReporteEjecutivoIa({
        usuarioId: 5,
        agregados: { ...agregadosAnonimos, analisis_criticos: 0, dti_promedio: 18.5 },
      });
      expect(respaldoEstable.degradado).toBe(true);
      expect(respaldoEstable.resumen_ejecutivo).toContain('18.50%');
      expect(respaldoEstable.alertas_agregadas[0]).toContain('Sin concentración crítica');
      verificarSalidaSinPiiNiSnakeCase(respaldoEstable);
    });
  });
});
