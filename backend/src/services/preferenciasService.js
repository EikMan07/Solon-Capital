'use strict';

const { sequelize, Usuario, PreferenciaUsuario } = require('../models');
const { NotFoundError, ValidationError } = require('../utils/errors');
const { MAX_AVATAR_BYTES } = require('../middlewares/uploadMiddleware');

const PREFERENCIAS_DEFAULT = Object.freeze({
  tema: 'dark',
  tamano_fuente: 'normal',
  daltonismo: 'ninguno',
  idioma: 'es',
  cursor_interactivo: true,
  fondo_animado: true,
  efecto_spotlight: true,
  animaciones_interfaz: true,
  densidad_interfaz: 'comoda',
});

const CAMPOS_PREFERENCIAS = [
  'tema',
  'tamano_fuente',
  'daltonismo',
  'idioma',
  'cursor_interactivo',
  'fondo_animado',
  'efecto_spotlight',
  'animaciones_interfaz',
  'densidad_interfaz',
];

function serializarPreferencias(registro) {
  if (!registro) {
    return { ...PREFERENCIAS_DEFAULT };
  }
  return {
    tema: registro.tema ?? PREFERENCIAS_DEFAULT.tema,
    tamano_fuente: registro.tamano_fuente ?? PREFERENCIAS_DEFAULT.tamano_fuente,
    daltonismo: registro.daltonismo ?? PREFERENCIAS_DEFAULT.daltonismo,
    idioma: registro.idioma ?? PREFERENCIAS_DEFAULT.idioma,
    cursor_interactivo:
      typeof registro.cursor_interactivo === 'boolean'
        ? registro.cursor_interactivo
        : PREFERENCIAS_DEFAULT.cursor_interactivo,
    fondo_animado:
      typeof registro.fondo_animado === 'boolean'
        ? registro.fondo_animado
        : PREFERENCIAS_DEFAULT.fondo_animado,
    efecto_spotlight:
      typeof registro.efecto_spotlight === 'boolean'
        ? registro.efecto_spotlight
        : PREFERENCIAS_DEFAULT.efecto_spotlight,
    animaciones_interfaz:
      typeof registro.animaciones_interfaz === 'boolean'
        ? registro.animaciones_interfaz
        : PREFERENCIAS_DEFAULT.animaciones_interfaz,
    densidad_interfaz: registro.densidad_interfaz ?? PREFERENCIAS_DEFAULT.densidad_interfaz,
  };
}

function construirAvatarDataUrl(registro) {
  if (!registro || !registro.avatar_mime || !registro.avatar_base64) {
    return null;
  }
  return `data:${registro.avatar_mime};base64,${registro.avatar_base64}`;
}

function serializarPerfilBasico(usuario) {
  return {
    id: usuario.id,
    nombre_completo: usuario.nombre,
    correo: usuario.email,
    rol: usuario.rol,
    creado_en: usuario.created_at || null,
  };
}

async function obtenerPreferenciasYAvatar(usuarioId) {
  const registro = await PreferenciaUsuario.findOne({
    where: { usuario_id: usuarioId },
  });
  return {
    preferencias: serializarPreferencias(registro),
    avatar_data_url: construirAvatarDataUrl(registro),
  };
}

async function obtenerPerfilYPreferencias(usuario) {
  const estado = await obtenerPreferenciasYAvatar(usuario.id);
  return {
    perfil: serializarPerfilBasico(usuario),
    preferencias: estado.preferencias,
    avatar_data_url: estado.avatar_data_url,
  };
}

async function actualizarPerfilBasico(usuarioId, { nombre_completo }) {
  const usuario = await Usuario.findByPk(usuarioId);
  if (!usuario) {
    throw new NotFoundError('Usuario no encontrado.', 'USUARIO_NO_ENCONTRADO');
  }

  usuario.nombre = nombre_completo.trim();
  await usuario.save();

  return {
    perfil: serializarPerfilBasico(usuario),
  };
}

async function actualizarPreferencias(usuarioId, cambios) {
  const camposActualizar = {};
  for (const campo of CAMPOS_PREFERENCIAS) {
    if (Object.prototype.hasOwnProperty.call(cambios, campo) && cambios[campo] !== undefined) {
      camposActualizar[campo] = cambios[campo];
    }
  }

  const registroActualizado = await sequelize.transaction(async (transaction) => {
    const [registro] = await PreferenciaUsuario.findOrCreate({
      where: { usuario_id: usuarioId },
      defaults: {
        usuario_id: usuarioId,
        ...PREFERENCIAS_DEFAULT,
      },
      transaction,
    });

    if (Object.keys(camposActualizar).length > 0) {
      await registro.update(camposActualizar, { transaction });
    }

    return registro;
  });

  return {
    preferencias: serializarPreferencias(registroActualizado),
    avatar_data_url: construirAvatarDataUrl(registroActualizado),
  };
}

async function actualizarAvatar(usuarioId, buffer, mimeReal) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new ValidationError('Debe adjuntar una imagen valida.', 'AVATAR_REQUERIDO');
  }
  if (buffer.length > MAX_AVATAR_BYTES) {
    throw new ValidationError('La imagen supera el limite maximo de 512 KB.', 'AVATAR_MUY_GRANDE');
  }

  const base64 = buffer.toString('base64');

  const registroActualizado = await sequelize.transaction(async (transaction) => {
    const [registro] = await PreferenciaUsuario.findOrCreate({
      where: { usuario_id: usuarioId },
      defaults: {
        usuario_id: usuarioId,
        ...PREFERENCIAS_DEFAULT,
      },
      transaction,
    });

    await registro.update(
      {
        avatar_mime: mimeReal,
        avatar_base64: base64,
      },
      { transaction }
    );

    return registro;
  });

  return {
    avatar_data_url: construirAvatarDataUrl(registroActualizado),
  };
}

async function eliminarAvatar(usuarioId) {
  const registro = await PreferenciaUsuario.findOne({
    where: { usuario_id: usuarioId },
  });

  if (registro) {
    await registro.update({
      avatar_mime: null,
      avatar_base64: null,
    });
  }

  return {
    avatar_data_url: null,
  };
}

module.exports = {
  PREFERENCIAS_DEFAULT,
  serializarPreferencias,
  construirAvatarDataUrl,
  serializarPerfilBasico,
  obtenerPreferenciasYAvatar,
  obtenerPerfilYPreferencias,
  actualizarPerfilBasico,
  actualizarPreferencias,
  actualizarAvatar,
  eliminarAvatar,
};
