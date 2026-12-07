'use strict';
const bcrypt = require('bcryptjs');

const SALT_ROUNDS = 12;

/**
 * Seeder 004: 4 cuentas ficticias (@solon.test) para los 4 roles, perfil financiero demo y consentimiento inicial.
 * Nunca se ejecuta en producción.
 */
module.exports = {
  async up(queryInterface) {
    if (process.env.NODE_ENV === 'production') {
      return;
    }

    const now = new Date();
    const demoPassword = String(process.env.DEMO_USERS_PASSWORD || '').trim();
    if (demoPassword.length < 8) {
      throw new Error(
        'DEMO_USERS_PASSWORD es obligatoria (minimo 8 caracteres) para ejecutar el seeder demo de desarrollo.'
      );
    }
    const demoHash = await bcrypt.hash(demoPassword, SALT_ROUNDS);

    const usuarios = [
      {
        rol: 'deudor',
        nombre: 'Camila Rojas Demo',
        email: 'deudor@solon.test',
        password_hash: demoHash,
        token_version: 1,
        moneda_preferida: 'CRC',
        ingreso_neto_mensual: 850000.0,
        gastos_fijos_mensuales: 320000.0,
        created_at: now,
        updated_at: now,
      },
      {
        rol: 'asesor_financiero',
        nombre: 'Marco Brenes Asesor',
        email: 'asesor@solon.test',
        password_hash: demoHash,
        token_version: 1,
        moneda_preferida: 'CRC',
        ingreso_neto_mensual: null,
        gastos_fijos_mensuales: 0,
        created_at: now,
        updated_at: now,
      },
      {
        rol: 'administrador',
        nombre: 'Valeria Mora Admin',
        email: 'admin@solon.test',
        password_hash: demoHash,
        token_version: 1,
        moneda_preferida: 'CRC',
        ingreso_neto_mensual: null,
        gastos_fijos_mensuales: 0,
        created_at: now,
        updated_at: now,
      },
      {
        rol: 'auditor_gobernanza',
        nombre: 'Andres Solis Auditor',
        email: 'auditor@solon.test',
        password_hash: demoHash,
        token_version: 1,
        moneda_preferida: 'CRC',
        ingreso_neto_mensual: null,
        gastos_fijos_mensuales: 0,
        created_at: now,
        updated_at: now,
      },
    ];

    await queryInterface.bulkInsert('usuarios', usuarios, {
      ignoreDuplicates: true,
    });

    const [rows] = await queryInterface.sequelize.query(
      "SELECT id, email FROM usuarios WHERE email = 'deudor@solon.test' LIMIT 1;"
    );

    if (!rows || rows.length === 0) {
      return;
    }

    const deudorId = rows[0].id;

    const [deudasExistentes] = await queryInterface.sequelize.query(
      'SELECT COUNT(*)::int AS total FROM deudas_actuales WHERE usuario_id = :usuarioId;',
      { replacements: { usuarioId: deudorId } }
    );

    if (deudasExistentes[0].total === 0) {
      await queryInterface.bulkInsert('deudas_actuales', [
        {
          usuario_id: deudorId,
          descripcion: 'Prestamo personal planilla docente',
          cuota_mensual: 95000.0,
          moneda: 'CRC',
          activa: true,
          created_at: now,
          updated_at: now,
        },
        {
          usuario_id: deudorId,
          descripcion: 'Cuota equipo de computo en dolares',
          cuota_mensual: 85.0,
          moneda: 'USD',
          activa: true,
          created_at: now,
          updated_at: now,
        },
      ]);
    }

    const [consentimientosExistentes] = await queryInterface.sequelize.query(
      "SELECT COUNT(*)::int AS total FROM consentimientos_legales WHERE usuario_id = :usuarioId AND tipo = 'terminos_privacidad';",
      { replacements: { usuarioId: deudorId } }
    );

    if (consentimientosExistentes[0].total === 0) {
      await queryInterface.bulkInsert('consentimientos_legales', [
        {
          usuario_id: deudorId,
          hash_usuario_anonimo: null,
          tipo: 'terminos_privacidad',
          version_documento: 'v1.0-2026',
          otorgado: true,
          otorgado_en: now,
          revocado_en: null,
          created_at: now,
          updated_at: now,
        },
      ]);
    }
  },

  async down(queryInterface) {
    if (process.env.NODE_ENV === 'production') {
      return;
    }

    await queryInterface.bulkDelete('usuarios', {
      email: [
        'deudor@solon.test',
        'asesor@solon.test',
        'admin@solon.test',
        'auditor@solon.test',
      ],
    });
  },
};
