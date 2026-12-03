'use strict';

const request = require('supertest');
const app = require('../../src/app');
const emailService = require('../../src/services/emailService');
const n8nClientService = require('../../src/services/n8nClientService');
const { getEnv } = require('../../src/config/env');
const { sequelize, Usuario, PreferenciaUsuario } = require('../../src/models');
const { firmarTokenSesion } = require('../../src/middlewares/authMiddleware');
const { generarTokenCsrf } = require('../../src/middlewares/csrf');
const {
  TIPOS_DALTONISMO,
  IDIOMAS,
  actualizarPreferenciasSchema,
} = require('../../src/schemas/preferenciasSchemas');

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
