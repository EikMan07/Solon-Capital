'use strict';

const { Op } = require('sequelize');
const {
  sequelize,
  Usuario,
  ParametroSistema,
  TipoCambio,
  DeudaActual,
  AnalisisCredito,
  CasoAsesoria,
} = require('../../src/models');
const adminService = require('../../src/services/adminService');
const bccrService = require('../../src/services/bccrService');
const emailService = require('../../src/services/emailService');
const reportesEjecutivosAgent = require('../../src/services/ia/reportesEjecutivosAgent');

describe('adminService — RBAC ultimo administrador, alertas cambiarias BCCR, parametros y reporte ejecutivo', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('listarUsuarios consulta atributos permitidos sin password_hash ordenados por id ASC', async () => {
    const usuariosMock = [
      { id: 1, rol: 'administrador', nombre: 'Admin Demo', email: 'admin@solon.test' },
      { id: 2, rol: 'deudor', nombre: 'Deudor Demo', email: 'deudor@solon.test' },
    ];
    const spyFindAll = jest.spyOn(Usuario, 'findAll').mockResolvedValue(usuariosMock);

    const resultado = await adminService.listarUsuarios();

    expect(resultado).toEqual(usuariosMock);
    expect(spyFindAll).toHaveBeenCalledWith({
      attributes: ['id', 'rol', 'nombre', 'email', 'moneda_preferida', 'created_at', 'updated_at'],
      order: [['id', 'ASC']],
    });
  });

  test('cambiarRolUsuario actualiza rol, incrementa token_version y protege con 409 al ultimo administrador', async () => {
    const txMock = { id: 'tx-admin-1' };
    jest.spyOn(sequelize, 'transaction').mockImplementation(async (fn) => fn(txMock));

    // 1. Cambio valido (deudor -> asesor_financiero) incrementando token_version
    const objetivoDeudor = {
      id: 14,
      rol: 'deudor',
      nombre: 'Camila Prueba',
      email: 'camila@solon.test',
      token_version: 3,
      moneda_preferida: 'CRC',
      ingreso_neto_mensual: 950000,
      gastos_fijos_mensuales: 300000,
      save: jest.fn().mockResolvedValue(undefined),
    };
    jest.spyOn(Usuario, 'findByPk').mockResolvedValueOnce(objetivoDeudor);
    const spyCount = jest.spyOn(Usuario, 'count');

    const actualizado = await adminService.cambiarRolUsuario(1, 14, 'asesor_financiero');

    expect(objetivoDeudor.rol).toBe('asesor_financiero');
    expect(objetivoDeudor.token_version).toBe(4);
    expect(objetivoDeudor.save).toHaveBeenCalledWith({ transaction: txMock });
    expect(spyCount).not.toHaveBeenCalled();
    expect(actualizado).toMatchObject({
      id: 14,
      rol: 'asesor_financiero',
      email: 'camila@solon.test',
    });

    // 2. Degradacion permitida cuando existen >= 2 administradores activos
    const objetivoAdminPlural = {
      id: 15,
      rol: 'administrador',
      nombre: 'Admin Secundario',
      email: 'admin2@solon.test',
      token_version: 1,
      moneda_preferida: 'USD',
      ingreso_neto_mensual: null,
      gastos_fijos_mensuales: 0,
      save: jest.fn().mockResolvedValue(undefined),
    };
    jest.spyOn(Usuario, 'findByPk').mockResolvedValueOnce(objetivoAdminPlural);
    spyCount.mockResolvedValueOnce(2);

    const degradadoPlural = await adminService.cambiarRolUsuario(1, 15, 'auditor_gobernanza');
    expect(degradadoPlural.rol).toBe('auditor_gobernanza');
    expect(objetivoAdminPlural.token_version).toBe(2);

    // 3. Bloqueo HTTP 409 al intentar degradar al ultimo administrador activo
    const ultimoAdmin = {
      id: 1,
      rol: 'administrador',
      nombre: 'Unico Admin',
      email: 'unico-admin@solon.test',
      token_version: 2,
      save: jest.fn(),
    };
    jest.spyOn(Usuario, 'findByPk').mockResolvedValueOnce(ultimoAdmin);
    spyCount.mockResolvedValueOnce(1);

    await expect(adminService.cambiarRolUsuario(1, 1, 'deudor')).rejects.toMatchObject({
      statusCode: 409,
      code: 'ULTIMO_ADMINISTRADOR',
    });
    expect(ultimoAdmin.save).not.toHaveBeenCalled();

    // 4. Usuario inexistente -> HTTP 404
    jest.spyOn(Usuario, 'findByPk').mockResolvedValueOnce(null);
    await expect(adminService.cambiarRolUsuario(1, 9999, 'deudor')).rejects.toMatchObject({
      statusCode: 404,
      code: 'USUARIO_NO_ENCONTRADO',
    });
  });

  test('sincronizarBccrManual y webhook despachan alertas cambiarias una vez por deudor elegible sin PII en logs', async () => {
    const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    const infoSpy = jest.spyOn(console, 'info').mockImplementation(() => {});
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

    jest.spyOn(bccrService, 'sincronizarTipoCambioBccr').mockResolvedValue({
      fecha: '2026-12-07',
      compra_usd: 512.0,
      venta_usd: 520.0,
    });
    jest.spyOn(TipoCambio, 'findAll').mockResolvedValue([
      { fecha: '2026-12-07', compra_usd: '512.00', venta_usd: '520.00' },
      { fecha: '2026-12-06', compra_usd: '495.00', venta_usd: '500.00' },
    ]);
    jest.spyOn(ParametroSistema, 'findByPk').mockResolvedValue({
      clave: 'variacion_cambiaria_alerta_pct',
      valor: '2.0',
    });

    const spyDeudas = jest.spyOn(DeudaActual, 'findAll').mockResolvedValue([
      {
        id: 101,
        usuario: { id: 30, email: 'deudor-usd-1@solon.test', nombre: 'Elena Segura' },
      },
      {
        id: 102,
        usuario: { id: 30, email: 'deudor-usd-1@solon.test', nombre: 'Elena Segura' },
      },
      {
        id: 103,
        usuario: { id: 31, email: 'deudor-usd-2@solon.test', nombre: 'Marco Rojas' },
      },
    ]);

    const spyAlerta = jest
      .spyOn(emailService, 'enviarAlertaCambiaria')
      .mockResolvedValueOnce({ enviado: true, proveedor: 'brevo' })
      .mockResolvedValueOnce({ enviado: false, proveedor: 'brevo', motivo: 'BREVO_HTTP_ERROR' });

    const resumen = await adminService.sincronizarBccrManual();

    expect(spyDeudas).toHaveBeenCalledWith({
      where: { activa: true, archivada: false, moneda: 'USD' },
      include: [
        {
          model: Usuario,
          as: 'usuario',
          required: true,
          where: { rol: 'deudor' },
          attributes: ['id', 'email', 'nombre'],
        },
      ],
    });
    expect(spyAlerta).toHaveBeenCalledTimes(2);
    expect(spyAlerta).toHaveBeenNthCalledWith(1, 'deudor-usd-1@solon.test', 'Elena Segura', {
      fecha: '2026-12-07',
      compra_usd: 512,
      venta_usd: 520,
      variacion_pct: 4,
    });
    expect(resumen).toEqual({
      fecha: '2026-12-07',
      compra_usd: 512,
      venta_usd: 520,
      variacion_pct: 4,
      alertas_enviadas: 1,
    });

    const logsConcatenados = JSON.stringify([logSpy.mock.calls, infoSpy.mock.calls, warnSpy.mock.calls]);
    expect(logsConcatenados).not.toContain('deudor-usd-1@solon.test');
    expect(logsConcatenados).not.toContain('deudor-usd-2@solon.test');
    expect(logsConcatenados).not.toContain('Elena Segura');
  });

  test('sincronizarBccrYAlertarDesdeWebhook no envia alertas cuando variacion no supera umbral o solo hay un registro', async () => {
    jest.spyOn(bccrService, 'sincronizarTipoCambioBccr').mockResolvedValue({
      fecha: '2026-12-07',
      compra_usd: 500.5,
      venta_usd: 505.0,
    });
    jest.spyOn(TipoCambio, 'findAll').mockResolvedValueOnce([
      { fecha: '2026-12-07', compra_usd: '500.50', venta_usd: '505.00' },
      { fecha: '2026-12-06', compra_usd: '499.00', venta_usd: '503.00' },
    ]);
    // Sin parametro en tabla -> usa umbral por defecto 1.5% (variacion 0.40% < 1.5%)
    jest.spyOn(ParametroSistema, 'findByPk').mockResolvedValueOnce(null);

    const spyDeudas = jest.spyOn(DeudaActual, 'findAll');
    const spyAlerta = jest.spyOn(emailService, 'enviarAlertaCambiaria');

    const resBajoUmbral = await adminService.sincronizarBccrYAlertarDesdeWebhook();
    expect(resBajoUmbral).toEqual({
      fecha: '2026-12-07',
      compra_usd: 500.5,
      venta_usd: 505,
      variacion_pct: 0.4,
      alertas_enviadas: 0,
    });
    expect(spyDeudas).not.toHaveBeenCalled();
    expect(spyAlerta).not.toHaveBeenCalled();

    // Un unico registro historico -> variacion 0
    jest.spyOn(TipoCambio, 'findAll').mockResolvedValueOnce([
      { fecha: '2026-12-07', compra_usd: '500.50', venta_usd: '505.00' },
    ]);
    jest.spyOn(ParametroSistema, 'findByPk').mockResolvedValueOnce(null);

    const resUnico = await adminService.sincronizarBccrYAlertarDesdeWebhook();
    expect(resUnico.variacion_pct).toBe(0);
    expect(resUnico.alertas_enviadas).toBe(0);
    expect(spyAlerta).not.toHaveBeenCalled();
  });

  test('listarParametros y actualizarParametro gestionan parametros del sistema y lanzan 404 si falta clave', async () => {
    const listaMock = [
      { clave: 'dti_umbral_critico', valor: '50.0' },
      { clave: 'variacion_cambiaria_alerta_pct', valor: '1.5' },
    ];
    const spyListar = jest.spyOn(ParametroSistema, 'findAll').mockResolvedValue(listaMock);

    const lista = await adminService.listarParametros();
    expect(lista).toEqual(listaMock);
    expect(spyListar).toHaveBeenCalledWith({ order: [['clave', 'ASC']] });

    const paramMock = {
      clave: 'variacion_cambiaria_alerta_pct',
      valor: '1.5',
      actualizado_por: null,
      save: jest.fn().mockResolvedValue(undefined),
    };
    jest.spyOn(ParametroSistema, 'findByPk').mockResolvedValueOnce(paramMock);

    const actualizado = await adminService.actualizarParametro(9, 'variacion_cambiaria_alerta_pct', '2.5');
    expect(actualizado.valor).toBe('2.5');
    expect(actualizado.actualizado_por).toBe(9);
    expect(paramMock.save).toHaveBeenCalledTimes(1);

    jest.spyOn(ParametroSistema, 'findByPk').mockResolvedValueOnce(null);
    await expect(adminService.actualizarParametro(9, 'clave_inexistente', '1')).rejects.toMatchObject({
      statusCode: 404,
      code: 'PARAMETRO_NO_ENCONTRADO',
    });
  });

  test('generarReporteEjecutivo agrega metricas sin PII y delega narrativa en reportesEjecutivosAgent', async () => {
    jest.spyOn(Usuario, 'count').mockResolvedValueOnce(48);
    const spyAnalisisCount = jest
      .spyOn(AnalisisCredito, 'count')
      .mockResolvedValueOnce(120)
      .mockResolvedValueOnce(18);
    const spyCasosCount = jest.spyOn(CasoAsesoria, 'count').mockResolvedValueOnce(11);
    jest.spyOn(sequelize, 'fn').mockReturnValue('AVG_FN');
    jest.spyOn(sequelize, 'col').mockReturnValue('dti_porcentaje');
    jest
      .spyOn(AnalisisCredito, 'findOne')
      .mockResolvedValueOnce({ dti_promedio: '34.5678' })
      .mockResolvedValueOnce({ dti_promedio: null });

    const narrativaMock = {
      resumen_ejecutivo: 'Panorama estable con 18 casos críticos registrados.',
      tendencias: ['Incremento moderado de consultas en colones.'],
      alertas_agregadas: ['Revisar cobertura de asesoría opt-in en el tramo crítico.'],
      degradado: false,
    };
    const spyAgente7 = jest
      .spyOn(reportesEjecutivosAgent, 'generarReporteEjecutivoIa')
      .mockResolvedValue(narrativaMock);

    const res = await adminService.generarReporteEjecutivo({ id: 7 });

    expect(spyAnalisisCount).toHaveBeenNthCalledWith(1);
    expect(spyAnalisisCount).toHaveBeenNthCalledWith(2, {
      where: { tramo_dti: 'sobreendeudamiento_critico' },
    });
    expect(spyCasosCount).toHaveBeenCalledWith({
      where: { estado: { [Op.ne]: 'revocado_usuario' } },
    });
    expect(spyAgente7).toHaveBeenCalledWith({
      usuarioId: 7,
      agregados: {
        total_usuarios: 48,
        total_analisis: 120,
        analisis_criticos: 18,
        total_casos_asesoria: 11,
        dti_promedio: 34.57,
      },
    });
    expect(res).toEqual({
      agregados: {
        total_usuarios: 48,
        total_analisis: 120,
        analisis_criticos: 18,
        total_casos_asesoria: 11,
        dti_promedio: 34.57,
      },
      reporte: narrativaMock,
    });

    // Segundo escenario con promedio nulo -> dti_promedio = 0
    jest.spyOn(Usuario, 'count').mockResolvedValueOnce(0);
    spyAnalisisCount.mockResolvedValueOnce(0).mockResolvedValueOnce(0);
    spyCasosCount.mockResolvedValueOnce(0);
    const resCero = await adminService.generarReporteEjecutivo({ id: 7 });
    expect(resCero.agregados.dti_promedio).toBe(0);
  });
});
