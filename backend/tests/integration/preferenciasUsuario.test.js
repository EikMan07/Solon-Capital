'use strict';

const request = require('supertest');
const app = require('../../src/app');
const emailService = require('../../src/services/emailService');
const n8nClientService = require('../../src/services/n8nClientService');
const { getEnv } = require('../../src/config/env');
const {
  sequelize,
  Usuario,
  PreferenciaUsuario,
  DeudaActual,
} = require('../../src/models');
const { firmarTokenSesion } = require('../../src/middlewares/authMiddleware');
const { generarTokenCsrf } = require('../../src/middlewares/csrf');
const {
  TIPOS_DALTONISMO,
  IDIOMAS,
  actualizarPreferenciasSchema,
  registrarConsejoDiarioVistoSchema,
} = require('../../src/schemas/preferenciasSchemas');
const {
  POOLS_CONSEJOS_POR_ESTADO,
  TOTAL_CONSEJOS_DIARIOS,
  TOTAL_BIENVENIDAS_SOLON,
  esIndiceValidoParaRol,
  obtenerFechaHoyCostaRica,
  calcularIndiceBienvenida,
  calcularEstadoConsejoDiario,
  evaluarContextoConsejoUsuario,
} = require('../../src/services/preferenciasService');

const HAS_LIVE_DB = process.env.SOLON_TEST_DB_CONFIGURED === 'true';
const describeDb = HAS_LIVE_DB ? describe : describe.skip;

// PNG minimo 1x1 valido (firma magica 89 50 4E 47 0D 0A 1A 0A)
const PNG_VALIDO_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64'
);

// JPEG minimo con encabezado magic bytes valido (FF D8 FF E0 ... FF D9)
const JPEG_VALIDO_MIN = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46,
  0x49, 0x46, 0x00, 0x01, 0x01, 0x01, 0x00, 0x48,
  0x00, 0x48, 0x00, 0x00, 0xff, 0xd9,
]);

describe('Integracion Centro de Perfil y Preferencias (sin dependencia BD)', () => {
  test('Rutas /api/usuario/* exigen sesion autenticada (401)', async () => {
    const env = getEnv();
    const resGet = await request(app).get('/api/usuario/preferencias');
    expect(resGet.status).toBe(401);

    const resPatch = await request(app)
      .patch('/api/usuario/preferencias')
      .set('Origin', env.FRONTEND_URL)
      .send({ tema: 'light' });
    expect(resPatch.status).toBe(401);

    const resAvatar = await request(app)
      .put('/api/usuario/avatar')
      .set('Origin', env.FRONTEND_URL);
    expect(resAvatar.status).toBe(401);
  });

  test('Esquema Zod de preferencias valida estrictamente valores y rechaza extras', () => {
    expect(actualizarPreferenciasSchema.safeParse({ tema: 'light', idioma: 'ja' }).success).toBe(true);
    expect(actualizarPreferenciasSchema.safeParse({ daltonismo: 'invalido' }).success).toBe(false);
    expect(actualizarPreferenciasSchema.safeParse({ campo_extra: 123 }).success).toBe(false);
    expect(TIPOS_DALTONISMO).toHaveLength(8);
    expect(IDIOMAS).toEqual(['es', 'en', 'ja', 'pt', 'de']);
    expect(actualizarPreferenciasSchema.safeParse({ mostrar_consejo_diario: false }).success).toBe(true);
    expect(registrarConsejoDiarioVistoSchema.safeParse({ indice: 0 }).success).toBe(true);
    expect(registrarConsejoDiarioVistoSchema.safeParse({ indice: -1 }).success).toBe(false);
    expect(registrarConsejoDiarioVistoSchema.safeParse({ indice: 0, extra: 1 }).success).toBe(false);
  });

  test('obtenerFechaHoyCostaRica y calcularEstadoConsejoDiario evitan desfase UTC, protegen 0, cambio de rol intradia y cero Groq', async () => {
    // 2026-12-05T03:30:00Z (9:30 p. m. del 4 dic en CR) -> 2026-12-04; 06:00:00Z (00:00 CR) -> 2026-12-05
    expect(obtenerFechaHoyCostaRica(new Date('2026-12-05T03:30:00.000Z'))).toBe('2026-12-04');
    expect(obtenerFechaHoyCostaRica(new Date('2026-12-05T06:00:00.000Z'))).toBe('2026-12-05');

    expect(TOTAL_CONSEJOS_DIARIOS).toBe(34);
    expect(TOTAL_BIENVENIDAS_SOLON).toBe(12);
    expect(calcularIndiceBienvenida(0, 'deudor')).toBe(7);
    expect(calcularIndiceBienvenida(1, 'deudor')).toBe(0);
    expect(calcularIndiceBienvenida(2, 'deudor')).toBe(5);
    expect(calcularIndiceBienvenida(3, 'deudor')).toBe(10);
    const indicesDoceCuentas = Array.from({ length: 12 }, (_, idx) =>
      calcularIndiceBienvenida(idx + 1, 'deudor')
    );
    expect(new Set(indicesDoceCuentas).size).toBe(12);
    expect(esIndiceValidoParaRol(0, 'deudor')).toBe(true);
    expect(esIndiceValidoParaRol(40, 'deudor')).toBe(false);
    expect(esIndiceValidoParaRol(20, 'asesor_financiero')).toBe(true);

    const estadoVistoCero = calcularEstadoConsejoDiario(
      {
        usuario_id: 7,
        mostrar_consejo_diario: true,
        ultimo_consejo_fecha: '2026-12-04',
        ultimo_consejo_indice: 0,
      },
      '2026-12-04',
      { rol_contexto: 'deudor', estado_contexto: 'deudor_sin_perfil' }
    );
    expect(estadoVistoCero).toEqual({
      mostrar_hoy: false,
      ya_visto_hoy: true,
      es_bienvenida: false,
      bienvenida_indice: calcularIndiceBienvenida(7, 'deudor'),
      fecha_hoy: '2026-12-04',
      indice: 0,
      rol_contexto: 'deudor',
      estado_contexto: 'deudor_sin_perfil',
    });

    // Rotacion sin repeticion dentro del pool [0, 1] de deudor_sin_perfil y envolvente
    const estadoDiaSinPerfil = calcularEstadoConsejoDiario(
      {
        usuario_id: 7,
        mostrar_consejo_diario: true,
        ultimo_consejo_fecha: null,
        ultimo_consejo_indice: null,
      },
      '2026-12-04',
      { rol_contexto: 'deudor', estado_contexto: 'deudor_sin_perfil' }
    );
    expect(POOLS_CONSEJOS_POR_ESTADO.deudor_sin_perfil).toContain(estadoDiaSinPerfil.indice);
    expect(estadoDiaSinPerfil.mostrar_hoy).toBe(true);
    expect(estadoDiaSinPerfil.es_bienvenida).toBe(true);

    const estadoSinRepetir = calcularEstadoConsejoDiario(
      {
        usuario_id: 7,
        mostrar_consejo_diario: true,
        ultimo_consejo_fecha: '2026-12-03',
        ultimo_consejo_indice: estadoDiaSinPerfil.indice,
      },
      '2026-12-04',
      { rol_contexto: 'deudor', estado_contexto: 'deudor_sin_perfil' }
    );
    expect(POOLS_CONSEJOS_POR_ESTADO.deudor_sin_perfil).toContain(estadoSinRepetir.indice);
    expect(estadoSinRepetir.indice).not.toBe(estadoDiaSinPerfil.indice);
    expect(estadoSinRepetir.es_bienvenida).toBe(false);

    // Toggle desactivado conserva indice y contexto validos para vista manual y tarjeta condicionada
    const estadoDesactivado = calcularEstadoConsejoDiario(
      {
        usuario_id: 7,
        mostrar_consejo_diario: false,
        ultimo_consejo_fecha: null,
        ultimo_consejo_indice: null,
      },
      '2026-12-04',
      { rol_contexto: 'auditor_gobernanza', estado_contexto: 'auditor_cumplimiento_estable' }
    );
    expect(estadoDesactivado.mostrar_hoy).toBe(false);
    expect(estadoDesactivado.ya_visto_hoy).toBe(false);
    expect(POOLS_CONSEJOS_POR_ESTADO.auditor_cumplimiento_estable).toContain(estadoDesactivado.indice);
    expect(estadoDesactivado.rol_contexto).toBe('auditor_gobernanza');

    // Cambio de rol en el mismo dia: si vio indice 0 como deudor y cambia a asesor, NO conserva indice 0
    const estadoCambioRol = calcularEstadoConsejoDiario(
      {
        usuario_id: 7,
        mostrar_consejo_diario: true,
        ultimo_consejo_fecha: '2026-12-04',
        ultimo_consejo_indice: 0,
      },
      '2026-12-04',
      { rol_contexto: 'asesor_financiero', estado_contexto: 'asesor_urgente' }
    );
    expect([20, 21]).toContain(estadoCambioRol.indice);
    expect(estadoCambioRol.indice).not.toBe(0);
    expect(estadoCambioRol.rol_contexto).toBe('asesor_financiero');

    // Cero importaciones o llamadas a Groq en preferenciasService
    const fs = require('node:fs');
    const path = require('node:path');
    const srcPref = fs.readFileSync(
      path.resolve(__dirname, '../../src/services/preferenciasService.js'),
      'utf8'
    );
    expect(srcPref).not.toMatch(/groqClient|groq-sdk|\bgenerar\w*Ia\b/i);

    const resVisto401 = await request(app)
      .post('/api/usuario/consejo-diario/visto')
      .set('Origin', getEnv().FRONTEND_URL)
      .send({ indice: 0 });
    expect(resVisto401.status).toBe(401);
  });

  test('evaluarContextoConsejoUsuario devuelve ejemplo_datos sin PII para los 4 roles y protege 0', async () => {
    const models = require('../../src/models');
    const spies = [
      jest.spyOn(models.DeudaActual, 'findAll').mockResolvedValue([
        { cuota_mensual: '120000.00', moneda: 'CRC' },
      ]),
      jest.spyOn(models.AnalisisCredito, 'findAll').mockResolvedValue([]),
      jest.spyOn(models.TipoCambio, 'findOne').mockResolvedValue({
        compra_usd: '505.00',
        venta_usd: '510.00',
      }),
      jest.spyOn(models.CasoAsesoria, 'findAll').mockResolvedValue([
        { id: 1, estado: 'abierto', analisis: { dti_porcentaje: 28 } },
      ]),
      jest.spyOn(models.CasoAsesoria, 'count').mockResolvedValue(4),
      jest.spyOn(models.TipoCambio, 'findAll').mockResolvedValue([
        { fecha: '2026-12-08', compra_usd: '502.00', venta_usd: '512.00' },
      ]),
      jest.spyOn(models.Usuario, 'count').mockResolvedValue(15),
      jest.spyOn(models.AnalisisCredito, 'count').mockResolvedValue(32),
      jest.spyOn(models.BitacoraAgenteIa, 'count').mockResolvedValue(0),
      jest.spyOn(models.SolicitudEliminacion, 'count').mockResolvedValue(3),
      jest.spyOn(models.ConsentimientoLegal, 'count').mockResolvedValue(12),
    ];

    try {
      const ctxDeudor = await evaluarContextoConsejoUsuario({
        id: 999,
        rol: 'deudor',
        moneda_preferida: 'CRC',
        ingreso_neto_mensual: 950000,
        gastos_fijos_mensuales: 0,
      });
      expect(ctxDeudor.estado_contexto).toBe('deudor_saludable');
      expect(ctxDeudor.ejemplo_datos).toEqual(
        expect.objectContaining({
          moneda: 'CRC',
          tiene_perfil_financiero: true,
          ingreso_neto: 950000,
          gastos_esenciales: 0,
          cuotas_vigentes: 120000,
          limite_saludable_25: 237500,
          margen_seguro_25: 117500,
          exceso_sobre_25: 0,
          excedente_libre: 830000,
        })
      );
      expect(JSON.stringify(ctxDeudor.ejemplo_datos)).not.toMatch(/email|correo|cedula|nombre/i);

      const ctxAsesor = await evaluarContextoConsejoUsuario({ id: 998, rol: 'asesor_financiero' });
      expect(ctxAsesor.ejemplo_datos).toEqual({
        casos_pendientes: 1,
        casos_activos: 1,
        casos_totales: 4,
      });

      const ctxAdmin = await evaluarContextoConsejoUsuario({ id: 997, rol: 'administrador' });
      expect(ctxAdmin.ejemplo_datos).toEqual({
        venta_usd: 512,
        compra_usd: 502,
        usuarios_activos: 15,
        analisis_totales: 32,
      });

      const ctxAuditor = await evaluarContextoConsejoUsuario({ id: 996, rol: 'auditor_gobernanza' });
      expect(ctxAuditor.ejemplo_datos).toEqual({
        eventos_ia: 0,
        consentimientos_activos: 12,
        solicitudes_baja: 3,
      });
    } finally {
      spies.forEach((s) => s.mockRestore());
    }
  });
});

if (!HAS_LIVE_DB) {
  console.warn('[preferenciasUsuario.test.js] DATABASE_URL_TEST no definido; omitiendo pruebas en PostgreSQL vivo.');
}

describeDb('Integracion Centro de Perfil 4 roles, Avatar Magic Bytes y Cascada Ley 8968 (PostgreSQL vivo)', () => {
  const sufijo = Date.now();
  const passwordComun = 'ClaveSegura2026!';
  let usuariosPorRol = {};
  let spyEmail;
  let spyN8n;

  beforeAll(async () => {
    const roles = ['deudor', 'asesor_financiero', 'administrador', 'auditor_gobernanza'];
    for (const rol of roles) {
      const usuario = await Usuario.create({
        rol,
        nombre: `Usuario ${rol}`,
        email: `pref_${rol}_${sufijo}@solon.test`,
        password_hash: passwordComun,
      });
      usuariosPorRol[rol] = {
        usuario,
        jwt: firmarTokenSesion(usuario),
        csrf: generarTokenCsrf(usuario.id),
      };
    }

    spyEmail = jest
      .spyOn(emailService, 'enviarCorreoConfirmacionBaja')
      .mockResolvedValue({ enviado: false, motivo: 'MOCK_INTEGRACION' });
    spyN8n = jest
      .spyOn(n8nClientService, 'notificarBajaUsuario')
      .mockResolvedValue({ enviado: false, intentos: 0 });
  });

  afterAll(async () => {
    spyEmail?.mockRestore();
    spyN8n?.mockRestore();
    const ids = Object.values(usuariosPorRol)
      .map((entry) => entry.usuario?.id)
      .filter(Boolean);
    if (ids.length > 0) {
      await Usuario.destroy({ where: { id: ids } });
    }
    await sequelize.close();
  });

  test('Los 4 roles pueden leer preferencias iniciales y actualizar su nombre completo', async () => {
    const env = getEnv();
    for (const rol of Object.keys(usuariosPorRol)) {
      const { jwt, csrf } = usuariosPorRol[rol];

      const resGet = await request(app)
        .get('/api/usuario/preferencias')
        .set('Cookie', [`sid=${jwt}`]);
      expect(resGet.status).toBe(200);
      expect(resGet.body.perfil.rol).toBe(rol);
      expect(resGet.body.preferencias).toEqual(
        expect.objectContaining({
          tema: 'dark',
          tamano_fuente: 'normal',
          daltonismo: 'ninguno',
          idioma: 'es',
          cursor_interactivo: true,
        })
      );
      expect(resGet.body.avatar_data_url).toBeNull();

      const nuevoNombre = `Nombre Actualizado ${rol}`;
      const resNombre = await request(app)
        .patch('/api/usuario/perfil')
        .set('Origin', env.FRONTEND_URL)
        .set('Cookie', [`sid=${jwt}`])
        .set('X-CSRF-Token', csrf)
        .send({ nombre_completo: nuevoNombre });
      expect(resNombre.status).toBe(200);
      expect(resNombre.body.perfil.nombre_completo).toBe(nuevoNombre);
    }
  });

  test('Persiste los 7 tipos de daltonismo, los 5 idiomas, tema, tamano de fuente y cursor_interactivo sin perder otros campos', async () => {
    const env = getEnv();
    const { jwt, csrf } = usuariosPorRol.asesor_financiero;

    const resBase = await request(app)
      .patch('/api/usuario/preferencias')
      .set('Origin', env.FRONTEND_URL)
      .set('Cookie', [`sid=${jwt}`])
      .set('X-CSRF-Token', csrf)
      .send({
        tema: 'light',
        tamano_fuente: 'grande',
        cursor_interactivo: false,
        fondo_animado: false,
        densidad_interfaz: 'compacta',
      });
    expect(resBase.status).toBe(200);
    expect(resBase.body.preferencias.tema).toBe('light');
    expect(resBase.body.preferencias.cursor_interactivo).toBe(false);

    for (const daltonismo of TIPOS_DALTONISMO) {
      const resDalt = await request(app)
        .patch('/api/usuario/preferencias')
        .set('Origin', env.FRONTEND_URL)
        .set('Cookie', [`sid=${jwt}`])
        .set('X-CSRF-Token', csrf)
        .send({ daltonismo });
      expect(resDalt.status).toBe(200);
      expect(resDalt.body.preferencias.daltonismo).toBe(daltonismo);
      // Conserva cambios previos al hacer PATCH parcial
      expect(resDalt.body.preferencias.tema).toBe('light');
      expect(resDalt.body.preferencias.cursor_interactivo).toBe(false);
    }

    for (const idioma of IDIOMAS) {
      const resIdioma = await request(app)
        .patch('/api/usuario/preferencias')
        .set('Origin', env.FRONTEND_URL)
        .set('Cookie', [`sid=${jwt}`])
        .set('X-CSRF-Token', csrf)
        .send({ idioma });
      expect(resIdioma.status).toBe(200);
      expect(resIdioma.body.preferencias.idioma).toBe(idioma);
    }
  });

  test('PUT /api/usuario/avatar valida magic bytes (acepta PNG/JPEG, rechaza SVG con 400), sincroniza /auth/* y DELETE limpia avatar', async () => {
    const env = getEnv();
    const { usuario, jwt, csrf } = usuariosPorRol.administrador;

    const svgFalso = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>', 'utf8');
    const resSvg = await request(app)
      .put('/api/usuario/avatar')
      .set('Origin', env.FRONTEND_URL)
      .set('Cookie', [`sid=${jwt}`])
      .set('X-CSRF-Token', csrf)
      .attach('avatar', svgFalso, { filename: 'malicioso.svg', contentType: 'image/svg+xml' });
    expect(resSvg.status).toBe(400);
    expect(resSvg.body.error.codigo).toBe('AVATAR_FORMATO_INVALIDO');

    const resPng = await request(app)
      .put('/api/usuario/avatar')
      .set('Origin', env.FRONTEND_URL)
      .set('Cookie', [`sid=${jwt}`])
      .set('X-CSRF-Token', csrf)
      .attach('avatar', PNG_VALIDO_1X1, { filename: 'avatar.png', contentType: 'image/png' });
    expect(resPng.status).toBe(200);
    expect(resPng.body.avatar_data_url).toMatch(/^data:image\/png;base64,/);

    const resJpeg = await request(app)
      .put('/api/usuario/avatar')
      .set('Origin', env.FRONTEND_URL)
      .set('Cookie', [`sid=${jwt}`])
      .set('X-CSRF-Token', csrf)
      .attach('avatar', JPEG_VALIDO_MIN, { filename: 'avatar.jpg', contentType: 'image/jpeg' });
    expect(resJpeg.status).toBe(200);
    expect(resJpeg.body.avatar_data_url).toMatch(/^data:image\/jpeg;base64,/);

    // /api/auth/me, /api/auth/yo y /api/auth/login incluyen preferencias y avatar_data_url
    const resMe = await request(app)
      .get('/api/auth/me')
      .set('Cookie', [`sid=${jwt}`]);
    expect(resMe.status).toBe(200);
    expect(resMe.body.preferencias).toBeDefined();
    expect(resMe.body.avatar_data_url).toMatch(/^data:image\/jpeg;base64,/);

    const resLogin = await request(app)
      .post('/api/auth/login')
      .set('Origin', env.FRONTEND_URL)
      .send({ email: usuario.email, password: passwordComun });
    expect(resLogin.status).toBe(200);
    expect(resLogin.body.avatar_data_url).toMatch(/^data:image\/jpeg;base64,/);
    expect(resLogin.body.preferencias.tema).toBe('dark');

    const resDel = await request(app)
      .delete('/api/usuario/avatar')
      .set('Origin', env.FRONTEND_URL)
      .set('Cookie', [`sid=${jwt}`])
      .set('X-CSRF-Token', csrf);
    expect(resDel.status).toBe(200);
    expect(resDel.body.avatar_data_url).toBeNull();
  });

  test('Micro-consejo diario persiste visto en el dia, cambia al dia siguiente, respeta toggle y exige CSRF/Zod', async () => {
    const env = getEnv();
    const { usuario, jwt, csrf } = usuariosPorRol.deudor;

    const resSinCsrf = await request(app)
      .post('/api/usuario/consejo-diario/visto')
      .set('Origin', env.FRONTEND_URL)
      .set('Cookie', [`sid=${jwt}`])
      .send({ indice: 0 });
    expect(resSinCsrf.status).toBe(403);

    const resNegativo = await request(app)
      .post('/api/usuario/consejo-diario/visto')
      .set('Origin', env.FRONTEND_URL)
      .set('Cookie', [`sid=${jwt}`])
      .set('X-CSRF-Token', csrf)
      .send({ indice: -1 });
    expect(resNegativo.status).toBe(400);

    const resExtra = await request(app)
      .post('/api/usuario/consejo-diario/visto')
      .set('Origin', env.FRONTEND_URL)
      .set('Cookie', [`sid=${jwt}`])
      .set('X-CSRF-Token', csrf)
      .send({ indice: 0, extra: true });
    expect(resExtra.status).toBe(400);

    const resInicial = await request(app)
      .get('/api/usuario/preferencias')
      .set('Cookie', [`sid=${jwt}`]);
    expect(resInicial.status).toBe(200);
    expect(resInicial.body.preferencias.mostrar_consejo_diario).toBe(true);
    expect(resInicial.body.preferencias.consejo_diario.mostrar_hoy).toBe(true);
    expect(resInicial.body.preferencias.consejo_diario.ya_visto_hoy).toBe(false);
    expect(resInicial.body.preferencias.consejo_diario.es_bienvenida).toBe(true);
    expect(resInicial.body.preferencias.consejo_diario.bienvenida_indice).toBe(
      calcularIndiceBienvenida(usuario.id, 'deudor')
    );
    expect(resInicial.body.preferencias.consejo_diario.bienvenida_indice).not.toBe(
      calcularIndiceBienvenida(usuariosPorRol.asesor_financiero.usuario.id, 'asesor_financiero')
    );
    expect(resInicial.body.preferencias.consejo_diario.rol_contexto).toBe('deudor');
    expect(resInicial.body.preferencias.consejo_diario.estado_contexto).toBe('deudor_sin_perfil');
    expect([0, 1]).toContain(resInicial.body.preferencias.consejo_diario.indice);

    const resVisto = await request(app)
      .post('/api/usuario/consejo-diario/visto')
      .set('Origin', env.FRONTEND_URL)
      .set('Cookie', [`sid=${jwt}`])
      .set('X-CSRF-Token', csrf)
      .send({ indice: 0 });
    expect(resVisto.status).toBe(200);
    expect(resVisto.body.consejo_diario).toEqual(
      expect.objectContaining({
        mostrar_hoy: false,
        ya_visto_hoy: true,
        es_bienvenida: false,
        indice: 0,
        rol_contexto: 'deudor',
        estado_contexto: 'deudor_sin_perfil',
      })
    );

    const resMismoDiaPref = await request(app)
      .get('/api/usuario/preferencias')
      .set('Cookie', [`sid=${jwt}`]);
    expect(resMismoDiaPref.status).toBe(200);
    expect(resMismoDiaPref.body.preferencias.consejo_diario.mostrar_hoy).toBe(false);
    expect(resMismoDiaPref.body.preferencias.consejo_diario.ya_visto_hoy).toBe(true);
    expect(resMismoDiaPref.body.preferencias.consejo_diario.es_bienvenida).toBe(false);
    expect(resMismoDiaPref.body.preferencias.consejo_diario.indice).toBe(0);

    const resMismoDiaLogin = await request(app)
      .post('/api/auth/login')
      .set('Origin', env.FRONTEND_URL)
      .send({ email: usuario.email, password: passwordComun });
    expect(resMismoDiaLogin.status).toBe(200);
    expect(resMismoDiaLogin.body.preferencias.consejo_diario.mostrar_hoy).toBe(false);
    expect(resMismoDiaLogin.body.preferencias.consejo_diario.ya_visto_hoy).toBe(true);

    // Simular cambio de dia modificando ultimo_consejo_fecha en PostgreSQL
    await PreferenciaUsuario.update(
      { ultimo_consejo_fecha: '2026-01-01' },
      { where: { usuario_id: usuario.id } }
    );

    const resNuevoDia = await request(app)
      .get('/api/usuario/preferencias')
      .set('Cookie', [`sid=${jwt}`]);
    expect(resNuevoDia.status).toBe(200);
    expect(resNuevoDia.body.preferencias.consejo_diario.mostrar_hoy).toBe(true);
    expect(resNuevoDia.body.preferencias.consejo_diario.ya_visto_hoy).toBe(false);
    expect(resNuevoDia.body.preferencias.consejo_diario.es_bienvenida).toBe(false);
    expect(resNuevoDia.body.preferencias.consejo_diario.indice).toBe(1);

    const resDesactivar = await request(app)
      .patch('/api/usuario/preferencias')
      .set('Origin', env.FRONTEND_URL)
      .set('Cookie', [`sid=${jwt}`])
      .set('X-CSRF-Token', csrf)
      .send({ mostrar_consejo_diario: false });
    expect(resDesactivar.status).toBe(200);
    expect(resDesactivar.body.preferencias.mostrar_consejo_diario).toBe(false);
    expect(resDesactivar.body.preferencias.consejo_diario.mostrar_hoy).toBe(false);

    // Proteccion anti-contaminacion: deudor envia indice de otro rol (40 o 60) o inexistente (99) -> persiste indice valido de deudor
    for (const indiceAjeno of [40, 60, 99]) {
      const resIndiceOtroRol = await request(app)
        .post('/api/usuario/consejo-diario/visto')
        .set('Origin', env.FRONTEND_URL)
        .set('Cookie', [`sid=${jwt}`])
        .set('X-CSRF-Token', csrf)
        .send({ indice: indiceAjeno });
      expect(resIndiceOtroRol.status).toBe(200);
      expect(resIndiceOtroRol.body.consejo_diario.indice).not.toBe(indiceAjeno);
      expect([0, 1]).toContain(resIndiceOtroRol.body.consejo_diario.indice);
    }

    // Evaluacion contextual para los 4 roles segun su rol/estado real
    const esperadoPorRol = {
      deudor: { rango: [0, 1] },
      asesor_financiero: { rango: [20, 21, 22, 23, 24, 25] },
      administrador: { rango: [40, 41, 42, 43, 44, 45] },
      auditor_gobernanza: { rango: [60, 61, 62, 63, 64, 65] },
    };

    for (const [rol, cfg] of Object.entries(esperadoPorRol)) {
      const entry = usuariosPorRol[rol];
      const resRol = await request(app)
        .post('/api/usuario/consejo-diario/visto')
        .set('Origin', env.FRONTEND_URL)
        .set('Cookie', [`sid=${entry.jwt}`])
        .set('X-CSRF-Token', entry.csrf)
        .send({});
      expect(resRol.status).toBe(200);
      expect(resRol.body.consejo_diario.rol_contexto).toBe(rol);
      expect(cfg.rango).toContain(resRol.body.consejo_diario.indice);
    }
  });

  test('Evaluador contextual de deudor adapta pool para critico, cambiario, sin deudas y saludable', async () => {
    const { usuario, jwt } = usuariosPorRol.deudor;

    try {
      // 1. Con perfil configurado sin deudas -> deudor_sin_deudas [11, 12]
      await usuario.update({
        moneda_preferida: 'CRC',
        ingreso_neto_mensual: 1000000,
        gastos_fijos_mensuales: 300000,
      });
      await PreferenciaUsuario.update(
        { ultimo_consejo_fecha: null, ultimo_consejo_indice: null },
        { where: { usuario_id: usuario.id } }
      );
      const resSinDeudas = await request(app)
        .get('/api/usuario/preferencias')
        .set('Cookie', [`sid=${jwt}`]);
      expect(resSinDeudas.body.preferencias.consejo_diario.estado_contexto).toBe('deudor_sin_deudas');
      expect(resSinDeudas.body.preferencias.consejo_diario.es_bienvenida).toBe(true);
      expect([11, 12]).toContain(resSinDeudas.body.preferencias.consejo_diario.indice);

      // 2. Deuda saludable en CRC (< 25%) -> deudor_saludable [13, 14, 15]
      const deudaSaludable = await DeudaActual.create({
        usuario_id: usuario.id,
        descripcion: 'Electrodomestico QA',
        cuota_mensual: 100000,
        moneda: 'CRC',
        activa: true,
        archivada: false,
      });
      const resSaludable = await request(app)
        .get('/api/usuario/preferencias')
        .set('Cookie', [`sid=${jwt}`]);
      expect(resSaludable.body.preferencias.consejo_diario.estado_contexto).toBe('deudor_saludable');
      expect([13, 14, 15]).toContain(resSaludable.body.preferencias.consejo_diario.indice);

      // 3. Descalce cambiario USD sobre perfil CRC (< 25%) -> deudor_cambiario [9, 10]
      await deudaSaludable.update({ moneda: 'USD', cuota_mensual: 120 });
      const resCambiario = await request(app)
        .get('/api/usuario/preferencias')
        .set('Cookie', [`sid=${jwt}`]);
      expect(resCambiario.body.preferencias.consejo_diario.estado_contexto).toBe('deudor_cambiario');
      expect([9, 10]).toContain(resCambiario.body.preferencias.consejo_diario.indice);

      // 4. Carga critica por conversion USD -> CRC (>= 50%) -> deudor_critico [2, 3, 4]
      await deudaSaludable.update({ moneda: 'USD', cuota_mensual: 1200 });
      const resCriticoUsd = await request(app)
        .get('/api/usuario/preferencias')
        .set('Cookie', [`sid=${jwt}`]);
      expect(resCriticoUsd.body.preferencias.consejo_diario.estado_contexto).toBe('deudor_critico');
      expect([2, 3, 4]).toContain(resCriticoUsd.body.preferencias.consejo_diario.indice);

      // 5. Deudas archivadas o pausadas con monto elevado NO activan critico ni cambiario
      await deudaSaludable.update({ archivada: true, activa: false });
      const resArchivada = await request(app)
        .get('/api/usuario/preferencias')
        .set('Cookie', [`sid=${jwt}`]);
      expect(resArchivada.body.preferencias.consejo_diario.estado_contexto).toBe('deudor_sin_deudas');
      expect([11, 12]).toContain(resArchivada.body.preferencias.consejo_diario.indice);

      // 6. Perfil en USD con deuda CRC usando compra_usd para evaluar carga
      await usuario.update({ moneda_preferida: 'USD', ingreso_neto_mensual: 2000, gastos_fijos_mensuales: 400 });
      await deudaSaludable.update({ activa: true, archivada: false, moneda: 'CRC', cuota_mensual: 600000 });
      const resCriticoCrcEnUsd = await request(app)
        .get('/api/usuario/preferencias')
        .set('Cookie', [`sid=${jwt}`]);
      expect(resCriticoCrcEnUsd.body.preferencias.consejo_diario.estado_contexto).toBe('deudor_critico');
      expect([2, 3, 4]).toContain(resCriticoCrcEnUsd.body.preferencias.consejo_diario.indice);
    } finally {
      await DeudaActual.destroy({ where: { usuario_id: usuario.id } });
      await usuario.update({
        moneda_preferida: 'CRC',
        ingreso_neto_mensual: null,
        gastos_fijos_mensuales: 0,
      });
    }
  });

  test('Eliminacion definitiva de cuenta (Ley N. 8968) elimina en cascada preferencias_usuario', async () => {
    const env = getEnv();
    const { usuario, jwt, csrf } = usuariosPorRol.auditor_gobernanza;

    const resPref = await request(app)
      .patch('/api/usuario/preferencias')
      .set('Origin', env.FRONTEND_URL)
      .set('Cookie', [`sid=${jwt}`])
      .set('X-CSRF-Token', csrf)
      .send({ tema: 'light', idioma: 'de', daltonismo: 'tritanopia' });
    expect(resPref.status).toBe(200);

    const antes = await PreferenciaUsuario.findOne({ where: { usuario_id: usuario.id } });
    expect(antes).not.toBeNull();

    const resBaja = await request(app)
      .delete('/api/cuenta')
      .set('Origin', env.FRONTEND_URL)
      .set('Cookie', [`sid=${jwt}`])
      .set('X-CSRF-Token', csrf)
      .send({ password: passwordComun });
    expect(resBaja.status).toBe(200);

    const despues = await PreferenciaUsuario.findOne({ where: { usuario_id: usuario.id } });
    expect(despues).toBeNull();
  });
});
