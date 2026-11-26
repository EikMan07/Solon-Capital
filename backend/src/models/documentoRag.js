'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class DocumentoRag extends Model {
    static associate() {
      // Tabla de corpus documental independiente (sin claves foráneas).
    }
  }

  // La columna search_vector es TSVECTOR GENERATED ALWAYS AS (...) STORED en PostgreSQL;
  // se omite de los atributos Sequelize para evitar escrituras directas sobre columna generada.
  DocumentoRag.init(
    {
      codigo: {
        type: DataTypes.STRING(32),
        allowNull: false,
        unique: true,
      },
      titulo: {
        type: DataTypes.STRING(180),
        allowNull: false,
      },
      categoria: {
        type: DataTypes.STRING(80),
        allowNull: false,
      },
      contenido_markdown: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
    },
    {
      sequelize,
      modelName: 'DocumentoRag',
      tableName: 'documentos_rag',
      underscored: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    }
  );

  return DocumentoRag;
};
