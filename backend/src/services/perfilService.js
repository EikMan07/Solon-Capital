'use strict';

const { Usuario, DeudaActual } = require('../models');
const { NotFoundError } = require('../utils/errors');
const { serializarUsuario } = require('./authService');

async function obtenerPerfil(usuarioId) {
  const usuario = await Usuario.findByPk(usuarioId);
  if (!usuario) {
    throw new NotFoundError('Usuario no encontrado.', 'USUARIO_NO_ENCONTRADO');
  }
  return serializarUsuario(usuario);
}

async function actualizarPerfil(usuarioId, datos) {
  const usuario = await Usuario.findByPk(usuarioId);
  if (!usuario) {
    throw new NotFoundError('Usuario no encontrado.', 'USUARIO_NO_ENCONTRADO');
  }

  if (datos.moneda_preferida !== undefined) {
    usuario.moneda_preferida = datos.moneda_preferida;
  }
  if (datos.ingreso_neto_mensual !== undefined) {
    usuario.ingreso_neto_mensual = datos.ingreso_neto_mensual;
  }
  if (datos.gastos_fijos_mensuales !== undefined) {
    usuario.gastos_fijos_mensuales = datos.gastos_fijos_mensuales;
  }

  await usuario.save();
  return serializarUsuario(usuario);
}

async function listarDeudas(usuarioId) {
  return DeudaActual.findAll({
    where: { usuario_id: usuarioId },
    order: [['created_at', 'DESC']],
  });
}

async function crearDeuda(usuarioId, datos) {
  return DeudaActual.create({
    usuario_id: usuarioId,
    descripcion: datos.descripcion,
    cuota_mensual: datos.cuota_mensual,
    moneda: datos.moneda,
    activa: datos.activa !== undefined ? datos.activa : true,
  });
}

async function actualizarDeuda(usuarioId, deudaId, datos) {
  const deuda = await DeudaActual.findOne({
    where: { id: deudaId, usuario_id: usuarioId },
  });
  if (!deuda) {
    throw new NotFoundError('Deuda no encontrada.', 'DEUDA_NO_ENCONTRADA');
  }

  if (datos.descripcion !== undefined) deuda.descripcion = datos.descripcion;
  if (datos.cuota_mensual !== undefined) deuda.cuota_mensual = datos.cuota_mensual;
  if (datos.moneda !== undefined) deuda.moneda = datos.moneda;
  if (datos.activa !== undefined) deuda.activa = datos.activa;

  await deuda.save();
  return deuda;
}

async function eliminarDeuda(usuarioId, deudaId) {
  const eliminados = await DeudaActual.destroy({
    where: { id: deudaId, usuario_id: usuarioId },
  });
  if (!eliminados) {
    throw new NotFoundError('Deuda no encontrada.', 'DEUDA_NO_ENCONTRADA');
  }
}

module.exports = {
  obtenerPerfil,
  actualizarPerfil,
  listarDeudas,
  crearDeuda,
  actualizarDeuda,
  eliminarDeuda,
};
