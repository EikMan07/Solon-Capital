'use strict';

const { Op } = require('sequelize');
const {
  sequelize,
  AnalisisCredito,
  CasoAsesoria,
  ConsentimientoLegal,
  Usuario,
} = require('../models');
const {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} = require('../utils/errors');
const saludFinancieraAgent = require('./ia/saludFinancieraAgent');

function normalizarMonedaPerfil(valor) {
  return String(valor ?? '').trim().toUpperCase() === 'USD' ? 'USD' : 'CRC';
}

function serializarCasoConMonedaPerfil(caso) {
  if (!caso) return null;
  const plano = typeof caso.toJSON === 'function' ? caso.toJSON() : { ...caso };
  delete plano.usuario;
  if (plano.analisis) {
    const monedaPerfil = normalizarMonedaPerfil(
      plano.analisis.usuario?.moneda_preferida || plano.analisis.moneda_perfil || 'CRC'
    );
    delete plano.analisis.usuario;
    plano.analisis = {
      ...plano.analisis,
      moneda_perfil: monedaPerfil,
    };
  }
  return plano;
}

function limpiarBorradorOrientativo(texto) {
  const limpio = String(texto || '')
    .replace(/\bTu nivel de endeudamiento\b/g, 'El nivel de endeudamiento')
    .replace(/\bcompromete tus gastos esenciales\b/gi, 'compromete los gastos esenciales')
    .replace(/\bMantienes un excedente\b/g, 'Se mantiene un excedente')
    .replace(/tipo de cambio degradado/gi, 'referencia cambiaria por validar')
    .replace(/\(\s*DTI\s*\)/gi, '')
    .replace(/\bDTI\b/g, 'nivel de endeudamiento')
    .replace(/\bdeterministas?\b/gi, '')
    .replace(/\//g, ' o ')
    .replace(/\b([a-z]{2,})_([a-z0-9_]{2,})\b/g, (m) => m.replace(/_/g, ' '))
    .replace(/[ \t]+([,.;:!?])/g, '$1')
    .replace(/\.{2,}/g, '.')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (limpio.length <= 2900) {
    return limpio;
  }
  return `${limpio.slice(0, 2897).trimEnd()}.`;
}

async function solicitarAsesoria(usuario, { analisis_id: analisisId, version_documento: versionDocumento = 'v1.0' }) {
  const analisis = await AnalisisCredito.findOne({
    where: { id: analisisId, usuario_id: usuario.id },
  });
  if (!analisis) {
    throw new NotFoundError('Analisis de credito no encontrado.', 'ANALISIS_NO_ENCONTRADO');
  }

  if (Number(analisis.dti_porcentaje) <= 50) {
    throw new ValidationError(
      'La solicitud de asesoria especializada esta disponible cuando el DTI supera el 50.00%.',
      'DTI_NO_ELEGIBLE'
    );
  }

  try {
    return await sequelize.transaction(async (transaction) => {
      const casoActivo = await CasoAsesoria.findOne({
        where: {
          analisis_id: analisis.id,
          estado: { [Op.in]: ['abierto', 'en_revision'] },
        },
        transaction,
      });

      if (casoActivo) {
        throw new ConflictError(
          'Ya existe un caso de asesoria abierto o en revision para este analisis.',
          'CASO_ACTIVO_DUPLICADO'
        );
      }

      const consentimiento = await ConsentimientoLegal.create(
        {
          usuario_id: usuario.id,
          tipo: 'acompanamiento_asesor',
          version_documento: versionDocumento,
          otorgado: true,
          otorgado_en: new Date(),
        },
        { transaction }
      );

      return CasoAsesoria.create(
        {
          usuario_id: usuario.id,
          analisis_id: analisis.id,
          consentimiento_id: consentimiento.id,
          estado: 'abierto',
        },
        { transaction }
      );
    });
  } catch (err) {
    if (err?.name === 'SequelizeUniqueConstraintError' || err?.code === '23505') {
      throw new ConflictError(
        'Ya existe un caso de asesoria activo para este analisis.',
        'CASO_ACTIVO_DUPLICADO'
      );
    }
    throw err;
  }
}

async function revocarAsesoria(usuario, casoId) {
  const caso = await CasoAsesoria.findOne({
    where: { id: casoId, usuario_id: usuario.id },
  });
  if (!caso) {
    throw new NotFoundError('Caso de asesoria no encontrado.', 'CASO_NO_ENCONTRADO');
  }

  return sequelize.transaction(async (transaction) => {
    await ConsentimientoLegal.update(
      {
        otorgado: false,
        revocado_en: new Date(),
      },
      {
        where: { id: caso.consentimiento_id },
        transaction,
      }
    );

    caso.estado = 'revocado_usuario';
    await caso.save({ transaction });
    return caso;
  });
}

async function listarCasosAsesoria(usuario) {
  if (usuario.rol === 'deudor') {
    const casosDeudor = await CasoAsesoria.findAll({
      where: { usuario_id: usuario.id },
      include: [
        {
          model: AnalisisCredito,
          as: 'analisis',
          attributes: ['id', 'nombre_producto', 'moneda', 'dti_porcentaje', 'tramo_dti', 'created_at'],
          include: [
            {
              model: Usuario,
              as: 'usuario',
              attributes: ['moneda_preferida'],
              required: false,
            },
          ],
        },
      ],
      order: [['created_at', 'DESC']],
    });
    return casosDeudor.map(serializarCasoConMonedaPerfil);
  }

  const casosAsesor = await CasoAsesoria.findAll({
    where: {
      estado: { [Op.ne]: 'revocado_usuario' },
    },
    include: [
      {
        model: ConsentimientoLegal,
        as: 'consentimiento',
        required: true,
        where: {
          tipo: 'acompanamiento_asesor',
          otorgado: true,
          revocado_en: { [Op.is]: null },
        },
        attributes: ['id', 'version_documento', 'otorgado', 'otorgado_en'],
      },
      {
        model: AnalisisCredito,
        as: 'analisis',
        required: true,
        include: [
          {
            model: Usuario,
            as: 'usuario',
            attributes: ['moneda_preferida'],
            required: false,
          },
        ],
      },
    ],
    order: [['created_at', 'ASC']],
  });
  return casosAsesor.map(serializarCasoConMonedaPerfil);
}

async function registrarRecomendacionAsesor(asesor, casoId, { recomendacion_asesor: recomendacionAsesor, estado }) {
  const caso = await CasoAsesoria.findByPk(casoId, {
    include: [
      {
        model: ConsentimientoLegal,
        as: 'consentimiento',
        required: false,
      },
    ],
  });

  if (!caso) {
    throw new NotFoundError('Caso de asesoria no encontrado.', 'CASO_NO_ENCONTRADO');
  }

  const consentimientoActivo =
    caso.estado !== 'revocado_usuario' &&
    caso.consentimiento &&
    caso.consentimiento.otorgado === true &&
    caso.consentimiento.revocado_en === null;

  if (!consentimientoActivo) {
    throw new ForbiddenError(
      'El deudor revoco o no mantiene vigente el consentimiento para acompanamiento.',
      'CONSENTIMIENTO_REVOCADO'
    );
  }

  caso.asesor_id = asesor.id;
  caso.recomendacion_asesor = recomendacionAsesor;
  caso.estado = estado || 'cerrado_asesor';
  await caso.save();

  return caso;
}

async function generarBorradorIaCaso(asesor, casoId) {
  const caso = await CasoAsesoria.findByPk(casoId, {
    include: [
      {
        model: ConsentimientoLegal,
        as: 'consentimiento',
        required: false,
      },
      {
        model: AnalisisCredito,
        as: 'analisis',
        required: false,
        include: [
          {
            model: Usuario,
            as: 'usuario',
            attributes: ['moneda_preferida'],
            required: false,
          },
        ],
      },
    ],
  });

  if (!caso) {
    throw new NotFoundError('Caso de asesoria no encontrado.', 'CASO_NO_ENCONTRADO');
  }

  const consentimientoActivo =
    caso.estado !== 'revocado_usuario' &&
    caso.consentimiento &&
    caso.consentimiento.tipo === 'acompanamiento_asesor' &&
    caso.consentimiento.otorgado === true &&
    caso.consentimiento.revocado_en === null;

  if (!consentimientoActivo) {
    throw new ForbiddenError(
      'El deudor revoco o no mantiene vigente el consentimiento para acompanamiento.',
      'CONSENTIMIENTO_REVOCADO'
    );
  }

  if (!caso.analisis) {
    throw new NotFoundError('Analisis de credito no encontrado.', 'ANALISIS_NO_ENCONTRADO');
  }

  const monedaPerfil = normalizarMonedaPerfil(
    caso.analisis.usuario?.moneda_preferida || caso.analisis.moneda_perfil || 'CRC'
  );

  const resultadoIa = await saludFinancieraAgent.generarResumenSalud({
    usuarioId: asesor.id,
    analisis: caso.analisis,
    monedaPerfil,
  });

  return {
    caso_id: caso.id,
    moneda_perfil: monedaPerfil,
    borrador_recomendacion: limpiarBorradorOrientativo(resultadoIa.resumen),
    degradado: Boolean(resultadoIa.degradado),
  };
}

module.exports = {
  solicitarAsesoria,
  revocarAsesoria,
  listarCasosAsesoria,
  registrarRecomendacionAsesor,
  generarBorradorIaCaso,
};
