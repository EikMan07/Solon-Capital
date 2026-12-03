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
} = require('../models');
const { ConflictError, NotFoundError } = require('../utils/errors');
const { serializarUsuario } = require('./authService');
const bccrService = require('./bccrService');
const emailService = require('./emailService');
const motorFinancieroService = require('./motorFinancieroService');
const reportesEjecutivosAgent = require('./ia/reportesEjecutivosAgent');

async function listarUsuarios() {
  return Usuario.findAll({
    attributes: ['id', 'rol', 'nombre', 'email', 'moneda_preferida', 'created_at', 'updated_at'],
    order: [['id', 'ASC']],
  });
}

async function cambiarRolUsuario(adminId, usuarioObjetivoId, nuevoRol) {
  return sequelize.transaction(async (transaction) => {
    const objetivo = await Usuario.findByPk(usuarioObjetivoId, { transaction });
    if (!objetivo) {
      throw new NotFoundError('Usuario no encontrado.', 'USUARIO_NO_ENCONTRADO');
    }

    if (objetivo.rol === 'administrador' && nuevoRol !== 'administrador') {
      const totalAdmins = await Usuario.count({
        where: { rol: 'administrador' },
        transaction,
      });
      if (totalAdmins <= 1) {
        throw new ConflictError(
          'No es posible degradar al ultimo administrador activo del sistema.',
          'ULTIMO_ADMINISTRADOR'
        );
      }
    }

    objetivo.rol = nuevoRol;
    objetivo.token_version = Number(objetivo.token_version) + 1;
    await objetivo.save({ transaction });

    return serializarUsuario(objetivo);
  });
}

async function listarParametros() {
  return ParametroSistema.findAll({ order: [['clave', 'ASC']] });
}

async function actualizarParametro(adminId, clave, valor) {
  const parametro = await ParametroSistema.findByPk(clave);
  if (!parametro) {
    throw new NotFoundError('Parametro del sistema no encontrado.', 'PARAMETRO_NO_ENCONTRADO');
  }

  parametro.valor = valor;
  parametro.actualizado_por = adminId;
  await parametro.save();
  return parametro;
}

async function sincronizarBccrYAlertar() {
  const registroHoy = await bccrService.sincronizarTipoCambioBccr();
  const recientes = await TipoCambio.findAll({
    order: [['fecha', 'DESC']],
    limit: 2,
  });

  const ventaHoy = Number(registroHoy.venta_usd);
  const compraHoy = Number(registroHoy.compra_usd);
  let variacionPct = 0;

  if (recientes.length > 1) {
    const ventaAnterior = Number(recientes[1].venta_usd);
    if (ventaAnterior > 0) {
      variacionPct = motorFinancieroService.redondearHalfUp(
        ((ventaHoy - ventaAnterior) / ventaAnterior) * 100,
        2
      );
    }
  }

  const param = await ParametroSistema.findByPk('variacion_cambiaria_alerta_pct');
  const umbralPct = param ? Number(param.valor) : 1.5;

  let alertasEnviadas = 0;
  if (Math.abs(variacionPct) >= umbralPct) {
    const deudasUsd = await DeudaActual.findAll({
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

    const destinatarios = new Map();
    for (const d of deudasUsd) {
      if (d.usuario && !destinatarios.has(d.usuario.id)) {
        destinatarios.set(d.usuario.id, d.usuario);
      }
    }

    for (const u of destinatarios.values()) {
      const resCorreo = await emailService.enviarAlertaCambiaria(u.email, u.nombre, {
        fecha: registroHoy.fecha,
        compra_usd: compraHoy,
        venta_usd: ventaHoy,
        variacion_pct: variacionPct,
      });
      if (resCorreo?.enviado) {
        alertasEnviadas += 1;
      }
    }
  }

  return {
    fecha: registroHoy.fecha,
    compra_usd: compraHoy,
    venta_usd: ventaHoy,
    variacion_pct: variacionPct,
    alertas_enviadas: alertasEnviadas,
  };
}

async function sincronizarBccrManual() {
  return sincronizarBccrYAlertar();
}

async function sincronizarBccrYAlertarDesdeWebhook() {
  return sincronizarBccrYAlertar();
}

async function generarReporteEjecutivo(admin) {
  const [totalUsuarios, totalAnalisis, analisisCriticos, totalCasosAsesoria, dtiAvgRow] = await Promise.all([
    Usuario.count(),
    AnalisisCredito.count(),
    AnalisisCredito.count({ where: { tramo_dti: 'sobreendeudamiento_critico' } }),
    CasoAsesoria.count({ where: { estado: { [Op.ne]: 'revocado_usuario' } } }),
    AnalisisCredito.findOne({
      attributes: [[sequelize.fn('AVG', sequelize.col('dti_porcentaje')), 'dti_promedio']],
      raw: true,
    }),
  ]);

  const agregados = {
    total_usuarios: totalUsuarios,
    total_analisis: totalAnalisis,
    analisis_criticos: analisisCriticos,
    total_casos_asesoria: totalCasosAsesoria,
    dti_promedio: dtiAvgRow?.dti_promedio
      ? motorFinancieroService.redondearHalfUp(Number(dtiAvgRow.dti_promedio), 2)
      : 0,
  };

  const narrativa = await reportesEjecutivosAgent.generarReporteEjecutivoIa({
    usuarioId: admin.id,
    agregados,
  });

  return {
    agregados,
    reporte: narrativa,
  };
}

module.exports = {
  listarUsuarios,
  cambiarRolUsuario,
  listarParametros,
  actualizarParametro,
  sincronizarBccrManual,
  sincronizarBccrYAlertarDesdeWebhook,
  generarReporteEjecutivo,
};
