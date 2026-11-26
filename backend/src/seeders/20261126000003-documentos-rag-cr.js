'use strict';

/**
 * Seeder 003: 16 fichas normativas y de educación financiera de Costa Rica para RAG (PostgreSQL TSVECTOR).
 */
module.exports = {
  async up(queryInterface) {
    const now = new Date();

    const fichas = [
      {
        codigo: 'RAG-001',
        titulo: 'Ley N.º 7472: Derecho a información veraz y clara en ventas a crédito',
        categoria: 'Proteccion al Consumidor',
        contenido_markdown:
          'El artículo 32 de la Ley N.º 7472 (Promoción de la Competencia y Defensa Efectiva del Consumidor) garantiza el derecho a recibir información veraz, suficiente, clara y oportuna sobre bienes y servicios. En compras a plazo, el comercio debe detallar el precio de contado, el monto financiado, la tasa de interés anual, las comisiones y el monto total final a pagar antes de firmar.',
      },
      {
        codigo: 'RAG-002',
        titulo: 'Ley N.º 7472: Requisitos de transparencia en ventas a plazo y cuotas comerciales',
        categoria: 'Proteccion al Consumidor',
        contenido_markdown:
          'El artículo 44 y el reglamento de la Ley N.º 7472 exigen que toda oferta a crédito muestre el precio de contado equivalente junto al financiamiento, evitando inducir a error resaltando únicamente cuotas semanales o quincenales bajas. Si una etiqueta omite la tasa o el precio total, el consumidor tiene derecho a exigir la hoja de condiciones completas antes de aceptar.',
      },
      {
        codigo: 'RAG-003',
        titulo: 'Ley N.º 7472: Contratos de adhesión y cláusulas abusivas en crédito comercial',
        categoria: 'Proteccion al Consumidor',
        contenido_markdown:
          'Conforme al artículo 42 de la Ley N.º 7472, son nulas las cláusulas abusivas en contratos de adhesión que impongan renuncias anticipadas de derechos, cobros ocultos no informados o penalizaciones desproporcionadas sin justificación financiera. Ante dudas, el consumidor puede acudir a la Comisión Nacional del Consumidor (CNC) del MEIC.',
      },
      {
        codigo: 'RAG-004',
        titulo: 'Ley N.º 8968: Autodeterminación informativa y consentimiento informado',
        categoria: 'Proteccion de Datos',
        contenido_markdown:
          'La Ley N.º 8968 (Protección de la Persona frente al Tratamiento de sus Datos Personales) reconoce el derecho fundamental a la autodeterminación informativa. Ningún tercero o asesor financiero puede acceder al historial de deudas ni a los ingresos de una persona sin su consentimiento previo, expreso, informado y revocable.',
      },
      {
        codigo: 'RAG-005',
        titulo: 'Ley N.º 8968: Derechos de acceso, rectificación, cancelación y supresión (ARCO)',
        categoria: 'Proteccion de Datos',
        contenido_markdown:
          'El artículo 7 de la Ley N.º 8968 faculta a toda persona titular para solicitar en cualquier momento el acceso, rectificación o supresión definitiva de sus datos personales almacenados en una plataforma digital. En Solón Capital, el ejercicio de supresión elimina los datos personales identificables y anonimiza de forma irreversible las bitácoras estadísticas.',
      },
      {
        codigo: 'RAG-006',
        titulo: 'Ley N.º 8968: Tratamiento de datos sensibles de condición socioeconómica (art. 3)',
        categoria: 'Proteccion de Datos',
        contenido_markdown:
          'El artículo 3 de la Ley N.º 8968 incluye la condición socioeconómica dentro de los datos sensibles sujetos a protección reforzada. Los montos de salario neto, gastos fijos y obligaciones mensuales solo deben recolectarse bajo principio de minimización, con finalidad específica de análisis financiero y sin recabar identificadores innecesarios como la cédula física del usuario.',
      },
      {
        codigo: 'RAG-007',
        titulo: 'Ley N.º 9859 (Ley de Usura): Topes máximos de tasas de interés en Costa Rica',
        categoria: 'Tasas y Usura',
        contenido_markdown:
          'La reforma al artículo 36 bis de la Ley N.º 7472 (Ley N.º 9859) obliga al Banco Central de Costa Rica (BCCR) a publicar semestralmente las tasas máximas legales para créditos en colones y dólares, diferenciando créditos de consumo y microcréditos. Cobrar por encima del tope vigente constituye delito de usura.',
      },
      {
        codigo: 'RAG-008',
        titulo: 'Cómo verificar si una tasa de crédito o tarjeta supera el límite del BCCR',
        categoria: 'Tasas y Usura',
        contenido_markdown:
          'Para comparar una oferta comercial frente al tope legal de usura publicado por el BCCR, debe utilizarse la Tasa Efectiva Anual (TEA) o tasa anual equivalente real considerando el principal financiado (precio de contado menos prima) y el flujo real de cuotas, sin dejarse guiar únicamente por una cuota semanal promocional.',
      },
      {
        codigo: 'RAG-009',
        titulo: 'Costo total real e intereses compuestos frente a cuotas promocionales bajas',
        categoria: 'Matematica Financiera',
        contenido_markdown:
          'Alargar el plazo o aplicar cuotas semanales aparenta accesibilidad inmediata, pero multiplica el monto total de intereses pagados. El costo total real equivale a la prima inicial más la suma de todas las cuotas pactadas; la diferencia contra el precio de contado revela el sobrecosto financiero verdadero de la operación.',
      },
      {
        codigo: 'RAG-010',
        titulo: 'Tasa Interna de Retorno (TIR) implícita: TNA vs. TEA cuando omiten la tasa',
        categoria: 'Matematica Financiera',
        contenido_markdown:
          'Cuando una etiqueta muestra precio de contado, prima, cuota y plazo pero omite la tasa de interés, es posible despejar numéricamente la tasa periódica mediante el valor presente de una anualidad. La Tasa Nominal Anual (TNA) multiplica esa tasa por los períodos del año, mientras la Tasa Efectiva Anual (TEA) refleja el costo compuesto real anual.',
      },
      {
        codigo: 'RAG-011',
        titulo: 'Tasas escalonadas: riesgo del salto de tasa tras el período promocional',
        categoria: 'Riesgos de Credito',
        contenido_markdown:
          'Algunos créditos comerciales ofrecen una tasa reducida durante los primeros 3 a 6 meses y luego aplican un salto abrupto a tasas del 36% al 40% anual sobre el saldo restante. Para proteger el presupuesto mensual, el análisis de capacidad de pago debe evaluarse utilizando la cuota del tramo escalonado y no solo la cuota inicial promocional.',
      },
      {
        codigo: 'RAG-012',
        titulo: 'Abonos extraordinarios a capital: reducir plazo ahorra más intereses que bajar cuota',
        categoria: 'Estrategias de Amortizacion',
        contenido_markdown:
          'Todo abono extraordinario aplicado directamente al saldo principal reduce los intereses futuros calculados en cada período. Destinar el abono extra a acortar el plazo del crédito genera un ahorro acumulado de intereses significativamente mayor que re-amortizar para disminuir la cuota mensual manteniendo el plazo original.',
      },
      {
        codigo: 'RAG-013',
        titulo: 'Penalización por pago anticipado: qué revisar antes de abonar extra a capital',
        categoria: 'Estrategias de Amortizacion',
        contenido_markdown:
          'Antes de realizar cancelaciones totales o abonos extraordinarios a capital, conviene revisar si el contrato establece comisiones o penalizaciones por prepago y si exige avisar por escrito al acreedor para imputar el pago al principal y no a cuotas adelantadas con intereses futuros.',
      },
      {
        codigo: 'RAG-014',
        titulo: 'Capacidad de pago: los 4 tramos de relación deuda-ingreso (DTI) y Excedente Libre',
        categoria: 'Salud Financiera',
        contenido_markdown:
          'El índice DTI divide la suma de cuotas mensuales de deuda entre el salario neto mensual. Hasta 25.00% se considera Saludable; entre 25.01% y 35.00% Precaución; entre 35.01% y 50.00% Riesgo Alto; y más de 50.00% Sobreendeudamiento Crítico. Aun con DTI bajo, si el Excedente Libre Residual (ingreso menos gastos fijos y cuotas) es cero o negativo, existe déficit de liquidez.',
      },
      {
        codigo: 'RAG-015',
        titulo: 'Riesgo cambiario en Costa Rica: ingresos en colones con deudas en dólares',
        categoria: 'Riesgo Cambiario',
        contenido_markdown:
          'Endeudarse en dólares cuando el salario se percibe en colones expone la cuota mensual a devaluaciones del tipo de cambio. En un análisis conservador, las cuotas en dólares deben convertirse a colones utilizando el tipo de cambio de venta publicado por el BCCR, pues ese es el costo real al adquirir divisas para pagar la obligación.',
      },
      {
        codigo: 'RAG-016',
        titulo: 'Verificación tributaria del comercio ante el Ministerio de Hacienda',
        categoria: 'Defensa del Consumidor',
        contenido_markdown:
          'Antes de asumir un crédito comercial o aceptar una proforma, consultar la cédula jurídica del emisor en el registro público del Ministerio de Hacienda permite comprobar si el establecimiento se encuentra inscrito, activo y con actividad económica coherente, reduciendo el riesgo de contratar con oferentes informales.',
      },
    ];

    const rows = fichas.map((f) => ({
      ...f,
      created_at: now,
      updated_at: now,
    }));

    await queryInterface.bulkInsert('documentos_rag', rows, {
      ignoreDuplicates: true,
    });
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('documentos_rag', {
      codigo: [
        'RAG-001', 'RAG-002', 'RAG-003', 'RAG-004',
        'RAG-005', 'RAG-006', 'RAG-007', 'RAG-008',
        'RAG-009', 'RAG-010', 'RAG-011', 'RAG-012',
        'RAG-013', 'RAG-014', 'RAG-015', 'RAG-016',
      ],
    });
  },
};
