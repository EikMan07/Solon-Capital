'use strict';

const bcrypt = require('bcryptjs');
const { sequelize, Usuario, ConsentimientoLegal } = require('../models');
const { ConflictError, UnauthorizedError } = require('../utils/errors');
const { firmarTokenSesion } = require('../middlewares/authMiddleware');
const { generarTokenCsrf } = require('../middlewares/csrf');
const emailService = require('./emailService');
const n8nClientService = require('./n8nClientService');
const preferenciasService = require('./preferenciasService');

// Hash bcrypt valido de 12 rondas usado para mantener tiempo constante cuando el correo no existe.
const DUMMY_BCRYPT_HASH = '$2a$12$R9h/cIPz0gi.URNNX3kh2OPST9/PgBkqquzi.Ss7KIUgO2t0jWMUW';

function serializarUsuario(usuario) {
  return {
    id: usuario.id,
    rol: usuario.rol,
    nombre: usuario.nombre,
    email: usuario.email,
    creado_en: usuario.created_at || null,
    moneda_preferida: usuario.moneda_preferida,
    ingreso_neto_mensual:
      usuario.ingreso_neto_mensual !== null && usuario.ingreso_neto_mensual !== undefined
        ? Number(usuario.ingreso_neto_mensual)
        : null,
    gastos_fijos_mensuales:
      usuario.gastos_fijos_mensuales !== null && usuario.gastos_fijos_mensuales !== undefined
        ? Number(usuario.gastos_fijos_mensuales)
        : 0,
  };
}

async function registrarUsuario({ nombre, email, password, version_documento = 'v1.0' }) {
  const emailNormalizado = email.trim().toLowerCase();
  const existente = await Usuario.findOne({ where: { email: emailNormalizado } });
  if (existente) {
    throw new ConflictError('Ya existe una cuenta registrada con este correo electronico.', 'EMAIL_DUPLICADO');
  }

  const usuarioCreado = await sequelize.transaction(async (transaction) => {
    const usuario = await Usuario.create(
      {
        rol: 'deudor',
        nombre: nombre.trim(),
        email: emailNormalizado,
        password_hash: password,
      },
      { transaction }
    );

    await ConsentimientoLegal.create(
      {
        usuario_id: usuario.id,
        tipo: 'terminos_privacidad',
        version_documento,
        otorgado: true,
        otorgado_en: new Date(),
      },
      { transaction }
    );

    return usuario;
  });

  // Notificaciones post-COMMIT sin bloquear la respuesta ni revertir el alta.
  Promise.allSettled([
    emailService.enviarCorreoBienvenida(usuarioCreado.email, usuarioCreado.nombre),
    n8nClientService.notificarOnboarding({ rol: usuarioCreado.rol }),
  ]).catch((err) => {
    console.warn('[AuthService] Error secundario en notificacion de bienvenida:', err?.message || 'error');
  });

  const sesionToken = firmarTokenSesion({
    id: usuarioCreado.id,
    rol: usuarioCreado.rol,
    token_version: usuarioCreado.token_version,
  });
  const csrfToken = generarTokenCsrf(usuarioCreado.id);
  const contextoInicial = await preferenciasService.evaluarContextoConsejoUsuario(usuarioCreado);

  return {
    usuario: serializarUsuario(usuarioCreado),
    sesionToken,
    csrfToken,
    preferencias: preferenciasService.serializarPreferencias(
      null,
      usuarioCreado.id,
      contextoInicial
    ),
    avatar_data_url: null,
  };
}

async function iniciarSesion({ email, password }) {
  const emailNormalizado = email.trim().toLowerCase();
  const usuario = await Usuario.scope('conPassword').findOne({
    where: { email: emailNormalizado },
  });

  const hashObjetivo = usuario ? usuario.password_hash : DUMMY_BCRYPT_HASH;
  const coincide = await bcrypt.compare(password, hashObjetivo);

  if (!usuario || !coincide) {
    throw new UnauthorizedError('Credenciales invalidas.', 'CREDENCIALES_INVALIDAS');
  }

  const sesionToken = firmarTokenSesion({
    id: usuario.id,
    rol: usuario.rol,
    token_version: usuario.token_version,
  });
  const csrfToken = generarTokenCsrf(usuario.id);
  const { preferencias, avatar_data_url } = await preferenciasService.obtenerPreferenciasYAvatar(
    usuario
  );

  return {
    usuario: serializarUsuario(usuario),
    sesionToken,
    csrfToken,
    preferencias,
    avatar_data_url,
  };
}

async function obtenerSesionActual(usuario) {
  const { preferencias, avatar_data_url } = await preferenciasService.obtenerPreferenciasYAvatar(
    usuario
  );
  return {
    usuario: serializarUsuario(usuario),
    csrfToken: generarTokenCsrf(usuario.id),
    preferencias,
    avatar_data_url,
  };
}

async function cerrarSesion(usuarioId) {
  await Usuario.increment('token_version', {
    by: 1,
    where: { id: usuarioId },
  });
}

module.exports = {
  registrarUsuario,
  iniciarSesion,
  obtenerSesionActual,
  cerrarSesion,
  serializarUsuario,
};
