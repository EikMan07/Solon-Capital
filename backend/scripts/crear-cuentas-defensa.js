'use strict';

/**
 * Script CLI explicito e idempotente para crear o verificar las 4 cuentas limpias
 * de exposicion (sin deudas, ingresos, analisis ni casos precargados).
 *
 * Uso en PowerShell:
 *   $env:DATABASE_URL="postgres://..."
 *   $env:DEFENSA_PASSWORD="..."
 *   npm run db:seed:defensa
 */

function validarRequisitosEntorno() {
  const databaseUrl = typeof process.env.DATABASE_URL === 'string' ? process.env.DATABASE_URL.trim() : '';
  const claveAcceso =
    typeof process.env.DEFENSA_PASSWORD === 'string' ? process.env.DEFENSA_PASSWORD : '';

  if (!databaseUrl) {
    process.stderr.write('[Defensa] Error: la variable de entorno DATABASE_URL es obligatoria.\n');
    process.exit(1);
  }
  if (!claveAcceso || claveAcceso.trim().length < 8) {
    process.stderr.write(
      '[Defensa] Error: la variable de entorno DEFENSA_' +
        'PASSWORD es obligatoria (minimo 8 caracteres).\n'
    );
    process.exit(1);
  }

  return { claveAcceso };
}

const CUENTAS_LIMPIAS_DEFENSA = Object.freeze([
  {
    email: 'deudor@solon.test',
    rol: 'deudor',
    nombre: 'Camila Rojas Morales',
  },
  {
    email: 'asesor@solon.test',
    rol: 'asesor_financiero',
    nombre: 'Marco Brenes Vargas',
  },
  {
    email: 'admin@solon.test',
    rol: 'administrador',
    nombre: 'Valeria Mora Campos',
  },
  {
    email: 'auditor@solon.test',
    rol: 'auditor_gobernanza',
    nombre: 'Andres Solis Navarro',
  },
]);

async function asegurarCuentasDefensa() {
  const { claveAcceso } = validarRequisitosEntorno();

  const { sequelize, Usuario, ConsentimientoLegal, PreferenciaUsuario } = require('../src/models');
  const { PREFERENCIAS_DEFAULT } = require('../src/services/preferenciasService');

  try {
    await sequelize.authenticate();

    const resultados = [];

    for (const cuenta of CUENTAS_LIMPIAS_DEFENSA) {
      const estadoCuenta = await sequelize.transaction(async (transaction) => {
        let usuario = await Usuario.findOne({
          where: { email: cuenta.email },
          transaction,
        });

        let estado = 'existente';
        if (!usuario) {
          usuario = await Usuario.create(
            {
              rol: cuenta.rol,
              nombre: cuenta.nombre,
              email: cuenta.email,
              password_hash: claveAcceso,
              moneda_preferida: 'CRC',
              ingreso_neto_mensual: null,
              gastos_fijos_mensuales: 0,
            },
            { transaction }
          );
          estado = 'creada';
        }

        const consentimientoExistente = await ConsentimientoLegal.findOne({
          where: {
            usuario_id: usuario.id,
            tipo: 'terminos_privacidad',
          },
          transaction,
        });

        if (!consentimientoExistente) {
          await ConsentimientoLegal.create(
            {
              usuario_id: usuario.id,
              hash_usuario_anonimo: null,
              tipo: 'terminos_privacidad',
              version_documento: 'v1.0-2026',
              otorgado: true,
              otorgado_en: new Date(),
              revocado_en: null,
            },
            { transaction }
          );
        }

        await PreferenciaUsuario.findOrCreate({
          where: { usuario_id: usuario.id },
          defaults: {
            usuario_id: usuario.id,
            ...PREFERENCIAS_DEFAULT,
            ultimo_consejo_fecha: null,
            ultimo_consejo_indice: null,
          },
          transaction,
        });

        return {
          correo: usuario.email,
          rol: usuario.rol,
          estado,
        };
      });

      resultados.push(estadoCuenta);
    }

    console.log('[Defensa] Resumen de las 4 cuentas limpias:');
    for (const item of resultados) {
      console.log(` - ${item.correo} | ${item.rol} | ${item.estado}`);
    }
  } finally {
    await sequelize.close();
  }
}

asegurarCuentasDefensa().catch((err) => {
  console.error('[Defensa] Error al preparar las cuentas limpias:', err?.message || 'error');
  process.exit(1);
});
