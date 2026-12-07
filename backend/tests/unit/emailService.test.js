'use strict';

const emailService = require('../../src/services/emailService');

describe('emailService — Brevo API v3 principal y respaldo Resend sin PII ni secretos', () => {
  const envOriginal = { ...process.env };
  const fetchOriginal = global.fetch;

  beforeEach(() => {
    process.env = { ...envOriginal };
  });

  afterEach(() => {
    global.fetch = fetchOriginal;
    jest.restoreAllMocks();
    process.env = { ...envOriginal };
  });

  test('Envia correo exitosamente via Brevo API v3 (HTTP 201) con cabeceras y payload exactos', async () => {
    const brevoKeyPrueba = 'xkeysib-prueba-sin-valor-real-0001';
    const destinatarioPrueba = 'tercero-prueba@solon.test';
    process.env.BREVO_API_KEY = brevoKeyPrueba;
    process.env.BREVO_SENDER_EMAIL = 'notificaciones@solon.test';
    process.env.BREVO_SENDER_NAME = 'Solon Capital';
    process.env.RESEND_API_KEY = '';
    process.env.EMAIL_API_KEY = '';

    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    global.fetch = jest.fn(async () => ({
      ok: true,
      status: 201,
      json: async () => ({ messageId: '<msg-brevo-201@solon.test>' }),
    }));

    const resultado = await emailService.enviarCorreoHtml({
      para: destinatarioPrueba,
      asunto: 'Prueba Brevo API v3',
      html: '<p>Contenido seguro</p>',
      tipo: 'bienvenida',
    });

    expect(resultado).toEqual({
      enviado: true,
      proveedor: 'brevo',
      id: '<msg-brevo-201@solon.test>',
    });
    expect(global.fetch).toHaveBeenCalledTimes(1);

    const [urlLlamada, opciones] = global.fetch.mock.calls[0];
    expect(urlLlamada).toBe('https://api.brevo.com/v3/smtp/email');
    expect(opciones.method).toBe('POST');
    expect(opciones.headers).toEqual({
      'api-key': brevoKeyPrueba,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    });
    expect(JSON.parse(opciones.body)).toEqual({
      sender: { name: 'Solon Capital', email: 'notificaciones@solon.test' },
      to: [{ email: destinatarioPrueba }],
      subject: 'Prueba Brevo API v3',
      htmlContent: '<p>Contenido seguro</p>',
    });
    expect(warnSpy).not.toHaveBeenCalled();
  });

  test.each([403, 500])(
    'Ante rechazo HTTP %i en Brevo registra console.warn sin PII/secretos y activa respaldo Resend',
    async (statusFallo) => {
      const brevoKeyPrueba = 'xkeysib-secreto-no-loguear-9999';
      const resendKeyPrueba = 're_secreto_no_loguear_8888';
      const destinatarioPrueba = 'profesor-evaluador@solon.test';

      process.env.BREVO_API_KEY = brevoKeyPrueba;
      process.env.BREVO_SENDER_EMAIL = 'notificaciones@solon.test';
      process.env.BREVO_SENDER_NAME = 'Solon Capital';
      process.env.RESEND_API_KEY = resendKeyPrueba;
      process.env.EMAIL_FROM = 'Solon Capital <respaldo@solon.test>';

      const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
      global.fetch = jest
        .fn()
        .mockResolvedValueOnce({
          ok: false,
          status: statusFallo,
          json: async () => ({ message: 'Forbidden' }),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => ({ id: 'resend_backup_ok' }),
        });

      const resultado = await emailService.enviarCorreoHtml({
        para: destinatarioPrueba,
        asunto: 'Alerta de respaldo',
        html: '<p>Contenido</p>',
        tipo: 'baja_ley8968',
      });

      expect(resultado).toEqual({
        enviado: true,
        proveedor: 'resend',
        id: 'resend_backup_ok',
      });
      expect(global.fetch).toHaveBeenCalledTimes(2);
      expect(global.fetch.mock.calls[0][0]).toBe('https://api.brevo.com/v3/smtp/email');
      expect(global.fetch.mock.calls[1][0]).toBe('https://api.resend.com/emails');

      expect(warnSpy).toHaveBeenCalledTimes(1);
      const logsSerializados = JSON.stringify(warnSpy.mock.calls);
      expect(logsSerializados).toContain('brevo');
      expect(logsSerializados).toContain(String(statusFallo));
      expect(logsSerializados).not.toContain(destinatarioPrueba);
      expect(logsSerializados).not.toContain(brevoKeyPrueba);
      expect(logsSerializados).not.toContain(resendKeyPrueba);
    }
  );

  test('Opera en modo solo Resend cuando BREVO_API_KEY esta vacio', async () => {
    const resendKeyPrueba = 're_solo_resend_prueba_1234';
    const destinatarioPrueba = 'solo-resend@solon.test';
    process.env.BREVO_API_KEY = '';
    process.env.BREVO_SENDER_EMAIL = '';
    process.env.RESEND_API_KEY = resendKeyPrueba;
    process.env.EMAIL_FROM = 'Solon Capital <noreply@solon.test>';

    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    global.fetch = jest.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ id: 'msg_resend_only' }),
    }));

    const resultado = await emailService.enviarCorreoBienvenida(destinatarioPrueba, 'Usuario Prueba');

    expect(resultado).toEqual({
      enviado: true,
      proveedor: 'resend',
      id: 'msg_resend_only',
    });
    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(global.fetch.mock.calls[0][0]).toBe('https://api.resend.com/emails');
    expect(global.fetch.mock.calls[0][1].headers.Authorization).toBe(`Bearer ${resendKeyPrueba}`);
    expect(warnSpy).not.toHaveBeenCalled();
  });

  test('Retorna fallo controlado sin lanzar excepcion cuando faltan credenciales de correo', async () => {
    process.env.BREVO_API_KEY = '';
    process.env.BREVO_SENDER_EMAIL = '';
    process.env.RESEND_API_KEY = '';
    process.env.EMAIL_API_KEY = '';
    process.env.EMAIL_FROM = '';

    global.fetch = jest.fn();

    const resultado = await emailService.enviarCorreoConfirmacionBaja('sin-config@solon.test', 'Camila');

    expect(resultado).toEqual({
      enviado: false,
      proveedor: 'ninguno',
      motivo: 'PROVEEDOR_CORREO_NO_CONFIGURADO',
    });
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test('Maneja timeout AbortError en Brevo sin lanzar excepcion ni filtrar PII o secretos en logs', async () => {
    const brevoKeyPrueba = 'xkeysib-timeout-secreto-7777';
    const destinatarioPrueba = 'timeout-tercero@solon.test';
    process.env.BREVO_API_KEY = brevoKeyPrueba;
    process.env.BREVO_SENDER_EMAIL = 'notificaciones@solon.test';
    process.env.RESEND_API_KEY = '';
    process.env.EMAIL_API_KEY = '';

    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const abortErr = new Error('The operation was aborted');
    abortErr.name = 'AbortError';
    global.fetch = jest.fn(async () => {
      throw abortErr;
    });

    const resultado = await emailService.enviarAlertaCambiaria(destinatarioPrueba, 'Camila', {
      fecha: '2026-12-07',
      compra_usd: 503.1,
      venta_usd: 510.85,
      variacion_pct: 1.75,
    });

    expect(resultado).toEqual({
      enviado: false,
      proveedor: 'brevo',
      motivo: 'BREVO_TIMEOUT',
    });
    expect(warnSpy).toHaveBeenCalledTimes(1);
    const logsSerializados = JSON.stringify(warnSpy.mock.calls);
    expect(logsSerializados).toContain('BREVO_TIMEOUT');
    expect(logsSerializados).not.toContain(destinatarioPrueba);
    expect(logsSerializados).not.toContain(brevoKeyPrueba);
  });

  test('Los cuatro correos usan usted formal, bienvenida unisex, ordinal N.º y boton Oro Atico de alto contraste', async () => {
    process.env.BREVO_API_KEY = 'xkeysib-prueba-tono';
    process.env.BREVO_SENDER_EMAIL = 'notificaciones@solon.test';
    process.env.RESEND_API_KEY = '';
    process.env.EMAIL_API_KEY = '';

    const enviados = [];
    global.fetch = jest.fn(async (_url, opciones) => {
      enviados.push(JSON.parse(opciones.body));
      return {
        ok: true,
        status: 201,
        json: async () => ({ messageId: '<msg@solon.test>' }),
      };
    });

    await emailService.enviarCorreoBienvenida('u@solon.test', 'Camila');
    await emailService.enviarCorreoConfirmacionBaja('u@solon.test', 'Camila');
    await emailService.enviarAlertaCambiaria('u@solon.test', 'Camila', {
      fecha: '2026-12-07',
      compra_usd: 503.1,
      venta_usd: 510.85,
      variacion_pct: 1.5,
    });
    await emailService.enviarCorreoRecuperacionPassword({
      para: 'u@solon.test',
      nombre: 'Camila',
      enlaceRecuperacion: 'https://solon.test/restablecer-password?token=abc',
    });

    expect(enviados).toHaveLength(4);
    expect(enviados[0].subject).toBe('Su cuenta en Solón Capital está lista');
    expect(enviados[3].subject).toBe('Restablecer contraseña - Solón Capital');

    for (const correo of enviados) {
      const cuerpo = `${correo.subject} ${correo.htmlContent}`;
      expect(cuerpo).not.toMatch(/Bienvenid[oa]/i);
      expect(cuerpo).not.toMatch(/\b(tu|tus|posees|recibes|solicitaste|puedes|te recomendamos|Restablece tu)\b/i);
      expect(cuerpo).not.toContain('N.°');
    }

    expect(enviados[0].htmlContent).toContain('Ley N.º 8968');
    expect(enviados[1].htmlContent).toContain('Ley N.º 8968');
    expect(enviados[3].htmlContent).toContain('background-color: #E0B354; color: #07111F;');
  });
});
