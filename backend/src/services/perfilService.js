'use strict';

const { sequelize, Usuario, DeudaActual } = require('../models');
const { NotFoundError, ValidationError } = require('../utils/errors');
const { serializarUsuario } = require('./authService');

function calcularFechaEstimadaLiquidacion(mesesRestantes) {
  const hoy = new Date();
  const objetivo = new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth() + mesesRestantes, 1));
  const yyyy = objetivo.getUTCFullYear();
  const mm = String(objetivo.getUTCMonth() + 1).padStart(2, '0');
  return `${yyyy}-${mm}-01`;
}

function serializarDeuda(deuda) {
  if (!deuda) return null;
  const plano = typeof deuda.toJSON === 'function' ? deuda.toJSON() : { ...deuda };

  const plazoTotal =
    plano.plazo_total_meses !== null && plano.plazo_total_meses !== undefined
      ? Number(plano.plazo_total_meses)
      : null;
  const mesesRestantes =
    plano.meses_restantes !== null && plano.meses_restantes !== undefined
      ? Number(plano.meses_restantes)
      : null;
  const saldoInicial =
    plano.saldo_inicial !== null && plano.saldo_inicial !== undefined
      ? Number(plano.saldo_inicial)
      : null;
  const saldoPendiente =
    plano.saldo_pendiente !== null && plano.saldo_pendiente !== undefined
      ? Number(plano.saldo_pendiente)
      : null;
  const pagosRegistrados =
    plano.pagos_registrados !== null && plano.pagos_registrados !== undefined
      ? Number(plano.pagos_registrados)
      : 0;
  const archivada = Boolean(plano.archivada);
  const activa = Boolean(plano.activa);

  let progresoPorcentaje = null;
  if (archivada) {
    progresoPorcentaje = 100;
  } else if (saldoInicial !== null && saldoInicial > 0 && saldoPendiente !== null) {
    const pagado = Math.max(0, saldoInicial - saldoPendiente);
    progresoPorcentaje = Number(Math.min(100, Math.max(0, (pagado / saldoInicial) * 100)).toFixed(1));
  } else if (plazoTotal !== null && plazoTotal > 0 && mesesRestantes !== null) {
    const pct = ((plazoTotal - mesesRestantes) / plazoTotal) * 100;
    progresoPorcentaje = Number(Math.min(100, Math.max(0, pct)).toFixed(1));
  }

  const fechaEstimadaLiquidacion =
    !archivada && mesesRestantes !== null && mesesRestantes > 0
      ? calcularFechaEstimadaLiquidacion(mesesRestantes)
      : null;

  return {
    ...plano,
    cuota_mensual: Number(plano.cuota_mensual),
    activa,
    plazo_total_meses: plazoTotal,
    meses_restantes: mesesRestantes,
    saldo_inicial: saldoInicial,
    saldo_pendiente: saldoPendiente,
    pagos_registrados: pagosRegistrados,
    archivada,
    progreso_porcentaje: progresoPorcentaje,
    fecha_estimada_liquidacion: fechaEstimadaLiquidacion,
  };
}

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
  const filas = await DeudaActual.findAll({
    where: { usuario_id: usuarioId },
    order: [
      ['archivada', 'ASC'],
      ['activa', 'DESC'],
      ['id', 'DESC'],
    ],
  });
  return filas.map(serializarDeuda);
}

async function crearDeuda(usuarioId, datos) {
  const cuota = Number(datos.cuota_mensual);
  let plazo =
    datos.plazo_total_meses !== undefined && datos.plazo_total_meses !== null
      ? Number(datos.plazo_total_meses)
      : null;
  let meses =
    datos.meses_restantes !== undefined && datos.meses_restantes !== null
      ? Number(datos.meses_restantes)
      : null;
  let saldo =
    datos.saldo_pendiente !== undefined && datos.saldo_pendiente !== null
      ? Number(Number(datos.saldo_pendiente).toFixed(2))
      : null;

  if (plazo !== null && meses !== null && meses > plazo) {
    throw new ValidationError(
      'Los meses restantes no pueden superar el plazo total de la deuda.',
      'MESES_RESTANTES_INVALIDOS'
    );
  }

  if (plazo !== null && meses === null) {
    meses = plazo;
  }

  if (meses !== null && meses > 0 && plazo === null) {
    plazo = meses;
  }

  if (meses !== null && meses > 0 && saldo === null) {
    saldo = Number((cuota * meses).toFixed(2));
  }

  if (saldo !== null && saldo > 0 && meses === null) {
    meses = Math.min(600, Math.max(1, Math.ceil(saldo / cuota)));
    if (plazo === null) {
      plazo = meses;
    } else if (meses > plazo) {
      plazo = meses;
    }
  }

  const debeArchivar =
    (saldo !== null && saldo <= 0) || (meses !== null && meses <= 0);

  let archivada = false;
  let archivadaEn = null;
  let activa = datos.activa !== undefined ? Boolean(datos.activa) : true;

  if (debeArchivar) {
    archivada = true;
    activa = false;
    archivadaEn = new Date();
    if (saldo !== null) saldo = 0;
    if (meses !== null) meses = 0;
  }

  const creada = await DeudaActual.create({
    usuario_id: usuarioId,
    descripcion: datos.descripcion,
    cuota_mensual: cuota,
    moneda: datos.moneda,
    activa,
    plazo_total_meses: plazo,
    meses_restantes: meses,
    saldo_inicial: saldo !== null ? saldo : null,
    saldo_pendiente: saldo,
    pagos_registrados: 0,
    archivada,
    archivada_en: archivadaEn,
  });

  return serializarDeuda(creada);
}

async function actualizarDeuda(usuarioId, deudaId, datos) {
  const deuda = await DeudaActual.findOne({
    where: { id: deudaId, usuario_id: usuarioId },
  });
  if (!deuda) {
    throw new NotFoundError('Deuda no encontrada.', 'DEUDA_NO_ENCONTRADA');
  }

  if (deuda.archivada === true && datos.activa === true && datos.archivada !== false) {
    throw new ValidationError(
      'Esta deuda esta archivada; primero debe reactivarla desde el historial.',
      'DEUDA_ARCHIVADA_INACTIVA'
    );
  }

  if (datos.descripcion !== undefined) deuda.descripcion = datos.descripcion;
  if (datos.cuota_mensual !== undefined) deuda.cuota_mensual = Number(datos.cuota_mensual);
  if (datos.moneda !== undefined) deuda.moneda = datos.moneda;
  if (datos.plazo_total_meses !== undefined) deuda.plazo_total_meses = datos.plazo_total_meses;
  if (datos.meses_restantes !== undefined) deuda.meses_restantes = datos.meses_restantes;
  if (datos.saldo_pendiente !== undefined) {
    deuda.saldo_pendiente =
      datos.saldo_pendiente !== null ? Number(Number(datos.saldo_pendiente).toFixed(2)) : null;
  }
  if (datos.activa !== undefined) deuda.activa = Boolean(datos.activa);

  const plazoFinal =
    deuda.plazo_total_meses !== null && deuda.plazo_total_meses !== undefined
      ? Number(deuda.plazo_total_meses)
      : null;
  const mesesFinal =
    deuda.meses_restantes !== null && deuda.meses_restantes !== undefined
      ? Number(deuda.meses_restantes)
      : null;
  const saldoFinal =
    deuda.saldo_pendiente !== null && deuda.saldo_pendiente !== undefined
      ? Number(deuda.saldo_pendiente)
      : null;

  if (plazoFinal !== null && mesesFinal !== null && mesesFinal > plazoFinal) {
    throw new ValidationError(
      'Los meses restantes no pueden superar el plazo total de la deuda.',
      'MESES_RESTANTES_INVALIDOS'
    );
  }

  if (
    saldoFinal !== null &&
    saldoFinal > 0 &&
    (deuda.saldo_inicial === null ||
      deuda.saldo_inicial === undefined ||
      saldoFinal > Number(deuda.saldo_inicial))
  ) {
    deuda.saldo_inicial = saldoFinal;
  }

  const liquidadaPorCero =
    (saldoFinal !== null && saldoFinal <= 0) || (mesesFinal !== null && mesesFinal <= 0);

  if (datos.archivada === false) {
    if (liquidadaPorCero) {
      throw new ValidationError(
        'Para reactivar una deuda liquidada debe indicar un saldo pendiente y meses restantes mayores a cero.',
        'DESARCHIVADO_SALDO_CERO'
      );
    }
    deuda.archivada = false;
    deuda.archivada_en = null;
    if (datos.activa === undefined) {
      deuda.activa = true;
    }
  } else if (datos.archivada === true || liquidadaPorCero) {
    deuda.archivada = true;
    deuda.activa = false;
    deuda.archivada_en = deuda.archivada_en || new Date();
    if (liquidadaPorCero) {
      if (saldoFinal !== null) deuda.saldo_pendiente = 0;
      if (mesesFinal !== null) deuda.meses_restantes = 0;
    }
  }

  await deuda.save();
  return serializarDeuda(deuda);
}

async function registrarPagoDeuda(usuarioId, deudaId, { monto_pago } = {}) {
  return sequelize.transaction(async (transaction) => {
    const deuda = await DeudaActual.findOne({
      where: { id: deudaId, usuario_id: usuarioId },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (!deuda) {
      throw new NotFoundError('Deuda no encontrada.', 'DEUDA_NO_ENCONTRADA');
    }

    if (deuda.archivada === true) {
      throw new ValidationError('Esta deuda ya fue liquidada y archivada.', 'DEUDA_YA_ARCHIVADA');
    }

    const cuota = Number(deuda.cuota_mensual);
    const montoAplicado =
      monto_pago !== undefined && monto_pago !== null ? Number(monto_pago) : cuota;

    let nuevoSaldo =
      deuda.saldo_pendiente !== null && deuda.saldo_pendiente !== undefined
        ? Number(deuda.saldo_pendiente)
        : null;
    let nuevosMeses =
      deuda.meses_restantes !== null && deuda.meses_restantes !== undefined
        ? Number(deuda.meses_restantes)
        : null;

    if (nuevoSaldo !== null) {
      if (
        deuda.saldo_inicial === null ||
        deuda.saldo_inicial === undefined ||
        (nuevoSaldo > 0 && Number(deuda.saldo_inicial) < nuevoSaldo)
      ) {
        deuda.saldo_inicial = nuevoSaldo;
      }
      nuevoSaldo = Math.max(0, Number((nuevoSaldo - montoAplicado).toFixed(2)));
      if (nuevoSaldo <= 0.005) {
        nuevoSaldo = 0;
        if (nuevosMeses !== null) {
          nuevosMeses = 0;
        }
      } else if (nuevosMeses !== null) {
        if (montoAplicado >= cuota - 0.005) {
          if (nuevosMeses === 1 && nuevoSaldo < cuota * 0.05) {
            nuevoSaldo = 0;
            nuevosMeses = 0;
          } else {
            const estimadosPorSaldo = Math.max(1, Math.ceil(nuevoSaldo / cuota));
            nuevosMeses = Math.min(Math.max(1, nuevosMeses - 1), estimadosPorSaldo);
          }
        } else {
          const estimadosPorSaldo = Math.max(1, Math.ceil(nuevoSaldo / cuota));
          nuevosMeses = Math.min(nuevosMeses, estimadosPorSaldo);
        }
      }
    } else if (nuevosMeses !== null) {
      nuevosMeses = Math.max(0, nuevosMeses - 1);
    }

    const seArchivo =
      (nuevoSaldo !== null && nuevoSaldo === 0) ||
      (nuevosMeses !== null && nuevosMeses === 0);

    if (seArchivo) {
      deuda.archivada = true;
      deuda.activa = false;
      deuda.archivada_en = new Date();
      if (nuevoSaldo !== null) nuevoSaldo = 0;
      if (nuevosMeses !== null) nuevosMeses = 0;
    }

    deuda.saldo_pendiente = nuevoSaldo;
    deuda.meses_restantes = nuevosMeses;
    deuda.pagos_registrados = (deuda.pagos_registrados ?? 0) + 1;

    await deuda.save({ transaction });

    return {
      deuda: serializarDeuda(deuda),
      monto_aplicado: Number(montoAplicado.toFixed(2)),
      archivada_automaticamente: seArchivo,
    };
  });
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
  serializarDeuda,
  obtenerPerfil,
  actualizarPerfil,
  listarDeudas,
  crearDeuda,
  actualizarDeuda,
  registrarPagoDeuda,
  eliminarDeuda,
};
