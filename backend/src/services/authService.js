'use strict';

const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { Op } = require('sequelize');
const {
  sequelize,
  Usuario,
  ConsentimientoLegal,
  TokenRecuperacionPassword,
  IdentidadOauth,
} = require('../models');
const { ConflictError, UnauthorizedError, ValidationError } = require('../utils/errors');
const { getEnv, obtenerOrigenesPermitidos } = require('../config/env');
const { firmarTokenSesion } = require('../middlewares/authMiddleware');
const { generarTokenCsrf } = require('../middlewares/csrf');
const emailService = require('./emailService');
const n8nClientService = require('./n8nClientService');
const preferenciasService = require('./preferenciasService');

// Hash bcrypt valido de 12 rondas usado para mantener tiempo constante cuando el correo no existe.
const DUMMY_BCRYPT_HASH = '$2a$12$R9h/cIPz0gi.URNNX3kh2OPST9/PgBkqquzi.Ss7KIUgO2t0jWMUW';

function serializarUsuario(usuario, opciones = {}) {
  let tienePasswordLocal = true;
  if (typeof opciones.tienePasswordLocal === 'boolean') {
    tienePasswordLocal = opciones.tienePasswordLocal;
  } else if (
    typeof usuario?.getDataValue === 'function' &&
    usuario.getDataValue('password_hash') !== undefined
  ) {
    tienePasswordLocal = Boolean(usuario.getDataValue('password_hash'));
  } else if (usuario && Object.prototype.hasOwnProperty.call(usuario, 'password_hash')) {
    tienePasswordLocal = Boolean(usuario.password_hash);
  }

  let proveedoresOauth = [];
  if (Array.isArray(opciones.proveedoresOauth)) {
    proveedoresOauth = [...new Set(opciones.proveedoresOauth.filter(Boolean))];
  } else if (Array.isArray(usuario?.identidades_oauth)) {
    proveedoresOauth = [
      ...new Set(usuario.identidades_oauth.map((item) => item?.proveedor).filter(Boolean)),
    ];
  }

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
    tiene_password_local: tienePasswordLocal,
    proveedores_oauth: proveedoresOauth,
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
    usuario: serializarUsuario(usuarioCreado, {
      tienePasswordLocal: true,
      proveedoresOauth: [],
    }),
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
    include: [
      {
        model: IdentidadOauth,
        as: 'identidades_oauth',
        attributes: ['proveedor'],
      },
    ],
  });

  const tienePassword = Boolean(usuario && usuario.password_hash);
  const hashObjetivo = tienePassword ? usuario.password_hash : DUMMY_BCRYPT_HASH;
  const coincide = await bcrypt.compare(password, hashObjetivo);

  if (!tienePassword || !coincide) {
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
  const usuarioCompleto = await Usuario.scope('conPassword').findByPk(usuario.id, {
    include: [
      {
        model: IdentidadOauth,
        as: 'identidades_oauth',
        attributes: ['proveedor'],
      },
    ],
  });
  const objetivo = usuarioCompleto || usuario;
  const { preferencias, avatar_data_url } = await preferenciasService.obtenerPreferenciasYAvatar(
    objetivo
  );
  return {
    usuario: serializarUsuario(objetivo),
    csrfToken: generarTokenCsrf(objetivo.id),
    preferencias,
    avatar_data_url,
  };
}

const RESPUESTA_NEUTRA_RECUPERACION = Object.freeze({
  ok: true,
  mensaje:
    'Si el correo electrónico está registrado en Solón Capital, recibirá un enlace de restablecimiento en los próximos minutos.',
});

const MINUTOS_VIGENCIA_RECUPERACION = 30;

function obtenerOrigenFrontendRecuperacion() {
  try {
    const env = getEnv();
    const origenes = obtenerOrigenesPermitidos(env);
    if (env.CORS_ORIGIN && env.CORS_ORIGIN.trim().length > 0) {
      const primeroCors = env.CORS_ORIGIN.split(',')
        .map((item) => item.trim())
        .find(Boolean);
      if (primeroCors) {
        return new URL(primeroCors).origin;
      }
    }
    if (origenes.length > 0) {
      return origenes[0];
    }
  } catch (_err) {
    // Respaldo controlado si el entorno aun no fue precargado
  }
  return String(process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, '');
}

function hashTokenRecuperacion(tokenPlano) {
  return crypto.createHash('sha256').update(String(tokenPlano || '').trim().toLowerCase()).digest('hex');
}

async function solicitarRecuperacionPassword({ correo }) {
  const emailNormalizado = String(correo || '').trim().toLowerCase();
  const usuario = await Usuario.findOne({ where: { email: emailNormalizado } });

  if (!usuario) {
    return RESPUESTA_NEUTRA_RECUPERACION;
  }

  const tokenPlano = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashTokenRecuperacion(tokenPlano);
  const ahora = new Date();
  const expiraEn = new Date(ahora.getTime() + MINUTOS_VIGENCIA_RECUPERACION * 60 * 1000);

  await sequelize.transaction(async (transaction) => {
    await TokenRecuperacionPassword.update(
      { usado_en: ahora },
      {
        where: {
          usuario_id: usuario.id,
          usado_en: { [Op.is]: null },
        },
        transaction,
      }
    );

    await TokenRecuperacionPassword.create(
      {
        usuario_id: usuario.id,
        token_hash: tokenHash,
        creado_en: ahora,
        expira_en: expiraEn,
        usado_en: null,
      },
      { transaction }
    );
  });

  const origenFrontend = obtenerOrigenFrontendRecuperacion();
  const enlaceRecuperacion = `${origenFrontend}/restablecer-password?token=${tokenPlano}`;

  try {
    await emailService.enviarCorreoRecuperacionPassword({
      para: usuario.email,
      nombre: usuario.nombre,
      enlaceRecuperacion,
      minutosExpiracion: MINUTOS_VIGENCIA_RECUPERACION,
    });
  } catch (_err) {
    console.warn('[AuthService] Error controlado al enviar correo de recuperacion.');
  }

  return RESPUESTA_NEUTRA_RECUPERACION;
}

async function restablecerPasswordConToken({ token, nueva_password }) {
  const tokenHash = hashTokenRecuperacion(token);
  const ahora = new Date();

  await sequelize.transaction(async (transaction) => {
    const registro = await TokenRecuperacionPassword.findOne({
      where: { token_hash: tokenHash },
      lock: transaction.LOCK.UPDATE,
      transaction,
    });

    if (
      !registro ||
      registro.usado_en !== null ||
      new Date(registro.expira_en).getTime() <= ahora.getTime()
    ) {
      throw new ValidationError(
        'El enlace de recuperación es inválido o ha expirado. Solicite uno nuevo.',
        'TOKEN_RECUPERACION_INVALIDO'
      );
    }

    const usuario = await Usuario.scope('conPassword').findByPk(registro.usuario_id, {
      lock: transaction.LOCK.UPDATE,
      transaction,
    });

    if (!usuario) {
      throw new ValidationError(
        'El enlace de recuperación es inválido o ha expirado. Solicite uno nuevo.',
        'TOKEN_RECUPERACION_INVALIDO'
      );
    }

    // Usuario.beforeUpdate aplica bcrypt.hash(password_hash, 12) automaticamente.
    usuario.password_hash = nueva_password;
    usuario.token_version = Number(usuario.token_version) + 1;
    await usuario.save({ transaction });

    await TokenRecuperacionPassword.update(
      { usado_en: ahora },
      {
        where: {
          usuario_id: usuario.id,
          usado_en: { [Op.is]: null },
        },
        transaction,
      }
    );
  });

  return {
    ok: true,
    mensaje: 'Su contraseña se actualizó correctamente. Ya puede iniciar sesión con su nueva clave.',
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
  solicitarRecuperacionPassword,
  restablecerPasswordConToken,
  cerrarSesion,
  serializarUsuario,
};
