'use strict';

const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const {
  sequelize,
  Usuario,
  BitacoraAgenteIa,
  ConsentimientoLegal,
  SolicitudEliminacion,
} = require('../models');
const { ConflictError, NotFoundError, UnauthorizedError } = require('../utils/errors');
const emailService = require('./emailService');
const n8nClientService = require('./n8nClientService');

function generarHashAnonimo(usuarioId) {
  return crypto
    .createHash('sha256')
    .update(`solon-ley8968:${usuarioId}:${Date.now()}:${crypto.randomBytes(8).toString('hex')}`)
    .digest('hex');
}

/**
 * Baja definitiva e irreversible conforme al derecho de supresion (Ley N. 8968).
 */
async function eliminarCuentaDefinitiva(usuarioId, passwordPlano) {
  const usuario = await Usuario.scope('conPassword').findByPk(usuarioId);
  if (!usuario) {
    throw new NotFoundError('Usuario no encontrado.', 'USUARIO_NO_ENCONTRADO');
  }

  const passwordValida = await bcrypt.compare(passwordPlano, usuario.password_hash);
  if (!passwordValida) {
    throw new UnauthorizedError('Contrasena incorrecta.', 'CREDENCIALES_INVALIDAS');
  }

  if (usuario.rol === 'administrador') {
    const totalAdmins = await Usuario.count({ where: { rol: 'administrador' } });
    if (totalAdmins <= 1) {
      throw new ConflictError(
        'No se puede eliminar al ultimo administrador activo del sistema.',
        'ULTIMO_ADMINISTRADOR'
      );
    }
  }

  const hashUsuarioAnonimo = generarHashAnonimo(usuario.id);
  let emailTemporal = usuario.email;
  let nombreTemporal = usuario.nombre;

  const solicitud = await sequelize.transaction(async (transaction) => {
    await BitacoraAgenteIa.update(
      {
        usuario_id: null,
        hash_usuario_anonimo: hashUsuarioAnonimo,
      },
      { where: { usuario_id: usuarioId }, transaction }
    );

    await ConsentimientoLegal.update(
      {
        usuario_id: null,
        hash_usuario_anonimo: hashUsuarioAnonimo,
      },
      { where: { usuario_id: usuarioId }, transaction }
    );

    const solicitudCreada = await SolicitudEliminacion.create(
      {
        hash_usuario_anonimo: hashUsuarioAnonimo,
        estado: 'completada',
        webhook_n8n_enviado: false,
        ejecutada_en: new Date(),
      },
      { transaction }
    );

    await Usuario.destroy({ where: { id: usuarioId }, transaction });

    return solicitudCreada;
  });

  try {
    const resultadoCorreo = await emailService.enviarCorreoConfirmacionBaja(emailTemporal, nombreTemporal);
    if (!resultadoCorreo?.enviado) {
      solicitud.estado = 'completada_sin_correo';
      await solicitud.save();
    }
  } finally {
    emailTemporal = null;
    nombreTemporal = null;
  }

  const resultadoWebhook = await n8nClientService.notificarBajaUsuario({
    solicitudId: solicitud.id,
    hashAnonimo: hashUsuarioAnonimo,
    fechaBaja: solicitud.ejecutada_en.toISOString(),
  });

  if (resultadoWebhook?.enviado) {
    solicitud.webhook_n8n_enviado = true;
    await solicitud.save();
  }

  return {
    solicitud_id: solicitud.id,
    estado: solicitud.estado,
    webhook_n8n_enviado: solicitud.webhook_n8n_enviado,
  };
}

module.exports = {
  eliminarCuentaDefinitiva,
  generarHashAnonimo,
};
