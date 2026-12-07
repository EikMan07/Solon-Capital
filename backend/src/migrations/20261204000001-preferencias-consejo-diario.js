'use strict';

/**
 * Migración 009: Control diario del micro-consejo de Solón en preferencias_usuario (3FN).
 * Cero tablas nuevas y cero tipos ENUM: validación mediante restricción CHECK nombrada.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('preferencias_usuario', 'mostrar_consejo_diario', {
      type: Sequelize.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    });

    await queryInterface.addColumn('preferencias_usuario', 'ultimo_consejo_fecha', {
      type: Sequelize.DATEONLY,
      allowNull: true,
      defaultValue: null,
    });

    await queryInterface.addColumn('preferencias_usuario', 'ultimo_consejo_indice', {
      type: Sequelize.INTEGER,
      allowNull: true,
      defaultValue: null,
    });

    await queryInterface.sequelize.query(`
      ALTER TABLE preferencias_usuario
        ADD CONSTRAINT chk_preferencias_ultimo_consejo_indice
          CHECK (ultimo_consejo_indice IS NULL OR (ultimo_consejo_indice >= 0 AND ultimo_consejo_indice <= 100));
    `);
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query(`
      ALTER TABLE preferencias_usuario
        DROP CONSTRAINT IF EXISTS chk_preferencias_ultimo_consejo_indice;
    `);

    await queryInterface.removeColumn('preferencias_usuario', 'ultimo_consejo_indice');
    await queryInterface.removeColumn('preferencias_usuario', 'ultimo_consejo_fecha');
    await queryInterface.removeColumn('preferencias_usuario', 'mostrar_consejo_diario');
  },
};
