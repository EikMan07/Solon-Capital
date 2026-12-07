'use strict';

const {
  extraerEscenarioDeConsulta,
  calcularEscenariosConversacionales,
  conversarConAsistente,
} = require('../../src/services/asistenteFinancieroService');
const {
  generarRespaldoConversacionalDeterminista,
  formatearRespuestaAsistente,
  validarPreguntaSeguimientoDominio,
} = require('../../src/services/ia/asistenteFinancieroAgent');
const {
  limpiarTextoNormativo,
  construirRespaldoRag,
  RESPUESTA_FAIL_CLOSED,
} = require('../../src/services/ia/consejeroRagAgent');
const { Usuario, DeudaActual, AnalisisCredito } = require('../../src/models');
const bccrService = require('../../src/services/bccrService');
const groqClient = require('../../src/services/ia/groqClient');
const { calcularCuotaAnualidad } = require('../../src/services/motorFinancieroService');

describe('Pruebas unitarias: asistenteFinancieroService y respaldo determinista', () => {
  const contextoBaseCrc = {
    moneda_principal: 'CRC',
    tiene_perfil_configurado: true,
    ingreso_neto_mensual: 950000,
    gastos_fijos_mensuales: 320000,
    total_cuotas_vigentes: 130000,
    excedente_libre_actual: 500000,
    deficit_flujo: false,
    dti_actual_pct: 13.68,
    tramo_dti_actual: 'saludable',
    capacidad_cuota_saludable_25: 107500,
    capacidad_cuota_prudente_35: 202500,
    capacidad_cuota_limite_50: 345000,
    exposicion_otra_moneda: { moneda_otra: 'USD', total_otra_moneda: 0 },
    tipo_cambio: { fecha: '2026-12-01', compra_usd: 505, venta_usd: 515, dato_por_validar: false },
  };

  describe('extraerEscenarioDeConsulta', () => {
    test('Extrae prestamo de 2,000,000 de colones para carro como vehiculo en CRC', () => {
      const res = extraerEscenarioDeConsulta(
        'quiero sacar un prestamo de 2,000,000 de colones para un carro',
        'CRC'
      );
      expect(res).toEqual({
        tipo: 'prestamo',
        monto: 2000000,
        moneda: 'CRC',
        plazoMeses: null,
        prima: 0,
        proposito: 'vehiculo',
      });
    });

    test('Extrae 1.5 millones a 48 meses con prima de 300 mil correctamente', () => {
      const res = extraerEscenarioDeConsulta('1.5 millones a 48 meses con prima de 300 mil', 'CRC');
      expect(res).toEqual({
        tipo: 'prestamo',
        monto: 1500000,
        moneda: 'CRC',
        plazoMeses: 48,
        prima: 300000,
        proposito: 'consumo',
      });
    });

    test('Extrae consulta de cuota mensual nueva', () => {
      const res = extraerEscenarioDeConsulta('cuota de 80 mil colones', 'CRC');
      expect(res).toEqual({
        tipo: 'cuota',
        cuota: 80000,
        moneda: 'CRC',
        plazoMeses: null,
        prima: 0,
        proposito: 'consumo',
      });
    });

    test('Soporta separadores de puntos CR, dolares USD y anios convertidos a meses', () => {
      const resCrc = extraerEscenarioDeConsulta('prestamo de ₡2.000.000 para estudiar en 3 años', 'CRC');
      expect(resCrc.monto).toBe(2000000);
      expect(resCrc.plazoMeses).toBe(36);
      expect(resCrc.proposito).toBe('educacion');
      expect(resCrc.moneda).toBe('CRC');

      const resUsd = extraerEscenarioDeConsulta('quiero financiar US$5,000 dolares a 24 meses', 'CRC');
      expect(resUsd.monto).toBe(5000);
      expect(resUsd.moneda).toBe('USD');
      expect(resUsd.plazoMeses).toBe(24);
    });

    test('Retorna null cuando pregunta por salario libre o leyes sin monto nuevo', () => {
      expect(extraerEscenarioDeConsulta('¿cuanto me queda libre de mi salario?', 'CRC')).toBeNull();
      expect(extraerEscenarioDeConsulta('¿Qué dice la Ley 9859 de 2026 en Costa Rica?', 'CRC')).toBeNull();
    });

    test('Casos borde adversarios: montos aislados, coma decimal, prima >= monto, plazos 0/999 y PII incrustada', () => {
      expect(extraerEscenarioDeConsulta('2,000,000', 'CRC')).toMatchObject({ tipo: 'prestamo', monto: 2000000 });
      expect(extraerEscenarioDeConsulta('2.000.000', 'CRC')).toMatchObject({ tipo: 'prestamo', monto: 2000000 });
      expect(extraerEscenarioDeConsulta('1.5 millones', 'CRC')).toMatchObject({ tipo: 'prestamo', monto: 1500000 });
      expect(extraerEscenarioDeConsulta('1,5 millones', 'CRC')).toMatchObject({ tipo: 'prestamo', monto: 1500000 });
      expect(extraerEscenarioDeConsulta('US$5,000 a 4 anos', 'CRC')).toMatchObject({
        tipo: 'prestamo',
        monto: 5000,
        moneda: 'USD',
        plazoMeses: 48,
      });
      expect(extraerEscenarioDeConsulta('cuota de 90 mil colones', 'CRC')).toMatchObject({
        tipo: 'cuota',
        cuota: 90000,
        moneda: 'CRC',
      });

      const conPii = extraerEscenarioDeConsulta(
        'Soy Juan Perez cedula 1-1234-5678 telefono 8888-1234 correo juan.prueba@correo.test. Quiero sacar un préstamo de 2,000,000 de colones para un carro',
        'CRC'
      );
      expect(conPii).toMatchObject({
        tipo: 'prestamo',
        monto: 2000000,
        moneda: 'CRC',
        proposito: 'vehiculo',
      });

      const plazoCero = extraerEscenarioDeConsulta('prestamo de 2,000,000 a 0 meses', 'CRC');
      expect(plazoCero.plazoMeses).toBeNull();
      expect(plazoCero.monto).toBe(2000000);

      const plazoExcesivo = extraerEscenarioDeConsulta('prestamo de 2,000,000 a 999 meses', 'CRC');
      expect(plazoExcesivo.plazoMeses).toBeNull();
      expect(plazoExcesivo.monto).toBe(2000000);
    });
  });

  describe('calcularEscenariosConversacionales', () => {
    test('Calcula plazos comparativos con formula francesa, nuevo DTI, excedente y alternativa con prima', () => {
      const escenario = extraerEscenarioDeConsulta(
        'Quiero sacar un prestamo de 2,000,000 de colones para un carro a 36 meses',
        'CRC'
      );
      const sim = calcularEscenariosConversacionales(contextoBaseCrc, escenario);

      expect(sim.tipo).toBe('prestamo');
      expect(sim.es_referencial).toBe(true);
      expect(sim.tasa_referencial_anual_pct).toBe(16.0);
      expect(sim.plazos).toHaveLength(3);
      expect(sim.plazos.map((p) => p.plazo_meses)).toEqual([24, 36, 60]);

      const p36 = sim.plazos.find((p) => p.plazo_meses === 36);
      expect(p36.es_plazo_solicitado).toBe(true);
      const cuotaEsperada36 = Number(calcularCuotaAnualidad(2000000, 16 / 100 / 12, 36).toFixed(2));
      expect(p36.cuota_mensual_estimada).toBeCloseTo(cuotaEsperada36, 1);
      expect(p36.nuevo_dti_pct).toBeGreaterThan(contextoBaseCrc.dti_actual_pct);
      expect(p36.nuevo_excedente_libre).toBeCloseTo(
        contextoBaseCrc.excedente_libre_actual - p36.cuota_mensual_estimada,
        1
      );

      expect(sim.alternativa_con_prima).not.toBeNull();
      expect(sim.alternativa_con_prima.prima_sugerida).toBe(400000);
      expect(sim.alternativa_con_prima.nuevo_monto_financiar).toBe(1600000);
      expect(sim.alternativa_con_prima.meses_ahorro_prima).toBe(2);
      expect(sim.alternativa_con_prima.ahorro_intereses_por_prima).toBeGreaterThan(0);
    });

    test('Convierte escenario en USD a moneda principal CRC usando tipo_cambio BCCR', () => {
      const escenarioUsd = extraerEscenarioDeConsulta('financiar US$5,000 a 24 meses para carro', 'CRC');
      const sim = calcularEscenariosConversacionales(contextoBaseCrc, escenarioUsd);

      expect(sim.moneda).toBe('CRC');
      expect(sim.moneda_consulta).toBe('USD');
      expect(sim.monto_solicitado).toBe(5000 * 515);
    });

    test('Protege 0 en gastos fijos y excedente cero o negativo en alternativa_con_prima y escenario de cuota', () => {
      const contextoCero = {
        ...contextoBaseCrc,
        gastos_fijos_mensuales: 0,
        total_cuotas_vigentes: 0,
        excedente_libre_actual: 0,
        dti_actual_pct: 0,
      };
      const escenario = extraerEscenarioDeConsulta('prestamo de 1,000,000 a 24 meses', 'CRC');
      const sim = calcularEscenariosConversacionales(contextoCero, escenario);

      expect(sim.alternativa_con_prima.ahorro_mensual_sugerido).toBe(0);
      expect(sim.alternativa_con_prima.meses_ahorro_prima).toBeNull();

      const simCuota = calcularEscenariosConversacionales(
        contextoBaseCrc,
        extraerEscenarioDeConsulta('cuota de 80 mil colones', 'CRC')
      );
      expect(simCuota.tipo).toBe('cuota');
      expect(simCuota.cuota_consultada_equivalente).toBe(80000);
      expect(simCuota.nuevo_excedente_libre).toBe(420000);
      expect(simCuota.viable_presupuesto).toBe(true);
    });

    test('Maneja prima >= monto, plazo fuera de rango 999, ingreso = 0 y excedente negativo sin NaN ni Infinity', () => {
      const contextoSinIngreso = {
        ...contextoBaseCrc,
        tiene_perfil_configurado: false,
        ingreso_neto_mensual: 0,
        gastos_fijos_mensuales: 0,
        total_cuotas_vigentes: 0,
        excedente_libre_actual: 0,
        dti_actual_pct: 0,
      };
      const escenarioPrimaMayor = extraerEscenarioDeConsulta('prestamo de 500,000 con prima de 600,000', 'CRC');
      const simPrimaMayor = calcularEscenariosConversacionales(contextoSinIngreso, escenarioPrimaMayor);
      expect(simPrimaMayor.prima_inicial).toBe(0);
      expect(simPrimaMayor.monto_a_financiar).toBe(500000);
      for (const p of simPrimaMayor.plazos) {
        expect(Number.isFinite(p.cuota_mensual_estimada)).toBe(true);
        expect(p.cuota_mensual_estimada).toBeGreaterThan(0);
        expect(Number.isFinite(p.nuevo_dti_pct)).toBe(true);
        expect(p.nuevo_dti_pct).toBe(0);
      }
      expect(simPrimaMayor.alternativa_con_prima.meses_ahorro_prima).toBeNull();

      const contextoDeficit = {
        ...contextoBaseCrc,
        excedente_libre_actual: -50000,
      };
      const simDeficitPlazo999 = calcularEscenariosConversacionales(contextoDeficit, {
        tipo: 'prestamo',
        monto: 2000000,
        moneda: 'CRC',
        plazoMeses: 999,
        prima: 0,
        proposito: 'consumo',
      });
      expect(simDeficitPlazo999.plazos.map((p) => p.plazo_meses)).toEqual([24, 36, 60]);
      expect(simDeficitPlazo999.alternativa_con_prima.meses_ahorro_prima).toBeNull();
    });
  });

  describe('generarRespaldoConversacionalDeterminista', () => {
    test('Entrega formato limpio con comas, 2 decimales, tildes correctas y cero snake_case o PII', () => {
      const escenario = extraerEscenarioDeConsulta(
        'Quiero un prestamo de 2,000,000 de colones para un carro a 36 meses',
        'CRC'
      );
      const sim = calcularEscenariosConversacionales(contextoBaseCrc, escenario);

      const salida = generarRespaldoConversacionalDeterminista({
        mensaje: 'Quiero un prestamo de 2,000,000 de colones para un carro a 36 meses',
        contexto: contextoBaseCrc,
        simulacionEscenario: sim,
      });

      expect(salida.respuesta).toContain('₡2,000,000.00');
      expect(salida.respuesta).toContain('₡500,000.00');
      expect(salida.respuesta).toContain('tasa referencial educativa');
      expect(salida.respuesta).toContain('SUGEF');
      expect(salida.respuesta).not.toMatch(/[a-z]+_[a-z]+/);
      expect(salida.respuesta).not.toContain('/');
      expect(salida.recomendaciones.length).toBeGreaterThanOrEqual(2);
      expect(typeof salida.siguiente_pregunta_sugerida).toBe('string');
    });

    test('Cubre perfil sin configurar, cuota nueva y consulta libre con exposicion cambiaria', () => {
      const sinPerfil = generarRespaldoConversacionalDeterminista({
        mensaje: 'cuanto me queda libre',
        contexto: { ...contextoBaseCrc, tiene_perfil_configurado: false, ingreso_neto_mensual: 0 },
        simulacionEscenario: null,
      });
      expect(sinPerfil.respuesta).toContain('Todavía no tiene registrado');

      const libre = generarRespaldoConversacionalDeterminista({
        mensaje: '¿Qué dice la Ley 9859 sobre mi salario libre?',
        contexto: {
          ...contextoBaseCrc,
          exposicion_otra_moneda: { moneda_otra: 'USD', total_otra_moneda: 120 },
        },
        simulacionEscenario: null,
      });
      expect(libre.respuesta).toContain('₡500,000.00');
      expect(libre.respuesta).toContain('US$120.00');
      expect(libre.respuesta).toContain('Consejero normativo');
    });
  });

  describe('limpiarTextoNormativo y RESPUESTA_FAIL_CLOSED (Consejero RAG)', () => {
    test('Elimina JSON incrustado, repara palabras pegadas y unifica ordinal N.º preservando parrafos', () => {
      const sucio =
        'Según la Ley N.°8968 ({"codigo": "RAG-004", "titulo": "Ley N.° 8968: Autodeterminación informativa"}), el artículo7 protege sus datos.\n\nAdemás, conforme a {"codigo": "RAG-005", "titulo": "Ley N.° 8968"} () el inciso2 permite suprimir registros.';
      const limpio = limpiarTextoNormativo(sucio);

      expect(limpio).not.toContain('"codigo"');
      expect(limpio).not.toContain('"titulo"');
      expect(limpio).not.toContain('{');
      expect(limpio).not.toContain('()');
      expect(limpio).not.toContain('N.°');
      expect(limpio).toContain('Ley N.º 8968');
      expect(limpio).toContain('el artículo 7 protege sus datos.');
      expect(limpio).toContain('el inciso 2 permite suprimir registros.');
      expect(limpio).toContain('\n\n');
    });

    test('RESPUESTA_FAIL_CLOSED y respaldo RAG usan trato formal de usted sin jerga ni JSON', () => {
      expect(RESPUESTA_FAIL_CLOSED).toContain('su consulta');
      expect(RESPUESTA_FAIL_CLOSED).not.toContain('tu consulta');
      expect(RESPUESTA_FAIL_CLOSED).not.toContain('extrapolar');
      expect(RESPUESTA_FAIL_CLOSED).not.toContain('corpus');

      const respaldo = construirRespaldoRag([
        {
          codigo: 'RAG-004',
          titulo: 'Ley N.° 8968: Autodeterminación informativa',
          contenido_markdown: 'El artículo7 garantiza consentimiento informado.',
        },
      ]);
      expect(respaldo.citas[0].titulo).toContain('Ley N.º 8968');
      expect(respaldo.respuesta_markdown).toContain('artículo 7');
      expect(respaldo.respuesta_markdown).not.toContain('N.°');
    });
  });

  describe('formatearRespuestaAsistente y validarPreguntaSeguimientoDominio', () => {
    test('Formatea montos con comas sin alterar anos, leyes, plazos ni porcentajes y es idempotente', () => {
      const texto =
        'En 2026 la Ley 8968, Ley 9859 y Ley 7472 siguen vigentes para 24 meses o 36 meses. Su salario es 950000 CRC, desea ₡2000000 con cuota ₡78340.98 y ahorro 1200 USD o US$1200.5; su DTI es 0%, 25% o 41.09% (tramo «saludable») según cálculos deterministas.';
      const resultado = formatearRespuestaAsistente(texto);

      expect(resultado).toContain('2026');
      expect(resultado).toContain('Ley 8968');
      expect(resultado).toContain('Ley 9859');
      expect(resultado).toContain('Ley 7472');
      expect(resultado).toContain('24 meses');
      expect(resultado).toContain('36 meses');
      expect(resultado).toContain('0%');
      expect(resultado).toContain('25%');
      expect(resultado).toContain('41.09%');
      expect(resultado).toContain('₡950,000');
      expect(resultado).toContain('₡2,000,000');
      expect(resultado).toContain('₡78,340.98');
      expect(resultado).toContain('US$1,200');
      expect(resultado).toContain('US$1,200.5');
      expect(resultado).toContain('nivel de endeudamiento');
      expect(resultado).not.toMatch(/\bDTI\b/);
      expect(resultado).not.toMatch(/\bdeterministas?\b/i);

      const yaFormateado =
        'Su excedente es ₡950,000.00 y reserva US$1,250.50 en 2026 bajo Ley 8968 a 24 meses con 41.09%.';
      expect(formatearRespuestaAsistente(yaFormateado)).toBe(yaFormateado);
      expect(formatearRespuestaAsistente(resultado)).toBe(resultado);
    });

    test('Bloquea preguntas de seguimiento fuera de dominio y permite consultas de ahorro o plazos', () => {
      const bloqueadaConSim = validarPreguntaSeguimientoDominio(
        '¿Le gustaría conocer opciones de inversión de bajo riesgo o invertir en bolsa?',
        true
      );
      expect(bloqueadaConSim).toBe('¿Desea simular otro plazo o una prima distinta con su capacidad actual?');

      const bloqueadaSinSim = validarPreguntaSeguimientoDominio(
        '¿Desea explorar acciones tecnológicas o fondos de inversión?',
        false
      );
      expect(bloqueadaSinSim).toBe(
        '¿Desea simular una compra futura o definir una meta mensual de ahorro con su margen disponible?'
      );

      const valida = validarPreguntaSeguimientoDominio(
        '¿Desea ajustar su meta de ahorro mensual para el fondo de emergencia?',
        false
      );
      expect(valida).toBe('¿Desea ajustar su meta de ahorro mensual para el fondo de emergencia?');
    });
  });

  describe('Bandera pii_protegida en conversarConAsistente', () => {
    afterEach(() => {
      jest.restoreAllMocks();
    });

    function mockDependenciasAsistente() {
      jest.spyOn(Usuario, 'findByPk').mockResolvedValue({
        id: 77,
        moneda_preferida: 'CRC',
        ingreso_neto_mensual: 950000,
        gastos_fijos_mensuales: 320000,
      });
      jest.spyOn(DeudaActual, 'findAll').mockResolvedValue([]);
      jest.spyOn(AnalisisCredito, 'findOne').mockResolvedValue(null);
      jest.spyOn(bccrService, 'obtenerTipoCambioVigente').mockResolvedValue({
        tipoCambio: { fecha: '2026-12-01', compra_usd: 505, venta_usd: 515 },
        tipoCambioDegradado: false,
      });
      jest.spyOn(groqClient, 'ejecutarAgenteTexto').mockResolvedValue({
        respuesta: 'Su salario libre mensual actual es de ₡630,000.00.',
        recomendaciones: ['Conserve una reserva para imprevistos.'],
        siguiente_pregunta_sugerida: '¿Desea simular un plazo distinto?',
      });
    }

    test('Devuelve pii_protegida: true ante cedula fisica, telefono o correo y false ante consulta normal o cedula juridica', async () => {
      mockDependenciasAsistente();

      const conCedula = await conversarConAsistente(
        { id: 77, nombre: 'Usuario Prueba' },
        { mensaje: 'Mi cédula es 1-1234-5678, ¿cuánto me queda libre?' }
      );
      expect(conCedula.pii_protegida).toBe(true);

      const conTelefono = await conversarConAsistente(
        { id: 77, nombre: 'Usuario Prueba' },
        { mensaje: 'Mi teléfono es 8888-1234 y quiero revisar mi salario libre.' }
      );
      expect(conTelefono.pii_protegida).toBe(true);

      const conCorreo = await conversarConAsistente(
        { id: 77, nombre: 'Usuario Prueba' },
        { mensaje: 'Mi correo es ana.prueba@correo.test, ¿puedo ahorrar 25%?' }
      );
      expect(conCorreo.pii_protegida).toBe(true);

      const conCedulaJuridica = await conversarConAsistente(
        { id: 77, nombre: 'Usuario Prueba' },
        { mensaje: 'El comercio con cédula jurídica 3-101-000000 me ofrece un crédito de ₡500,000' }
      );
      expect(conCedulaJuridica.pii_protegida).toBe(false);

      const sinPii = await conversarConAsistente(
        { id: 77, nombre: 'Usuario Prueba' },
        { mensaje: '¿Cuánto me queda libre de mi salario actual?' }
      );
      expect(sinPii.pii_protegida).toBe(false);
    });
  });
});
