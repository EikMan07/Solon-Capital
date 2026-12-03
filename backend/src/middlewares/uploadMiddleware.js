'use strict';

const multer = require('multer');
const { ValidationError } = require('../utils/errors');

const MAX_IMAGEN_BYTES = Math.floor(1.5 * 1024 * 1024);
const MAX_AVATAR_BYTES = 512 * 1024;

const uploadImagen = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGEN_BYTES,
    files: 1,
  },
}).single('imagen');

const uploadAvatar = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_AVATAR_BYTES,
    files: 1,
  },
}).single('avatar');

function detectarMimePorMagicBytes(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WebP: RIFF....WEBP
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') {
    return 'image/webp';
  }

  return null;
}

/**
 * Valida la firma binaria real (magic bytes) en RAM sin confiar en extension ni Content-Type.
 */
function validarMagicBytesImagen(req, res, next) {
  if (!req.file || !Buffer.isBuffer(req.file.buffer) || req.file.buffer.length === 0) {
    return next(new ValidationError('Debe adjuntar una imagen en el campo "imagen".', 'IMAGEN_REQUERIDA'));
  }

  const mimeReal = detectarMimePorMagicBytes(req.file.buffer);
  if (!mimeReal) {
    req.file.buffer = null;
    return next(
      new ValidationError(
        'El archivo no corresponde a una imagen JPEG, PNG o WebP valida.',
        'IMAGEN_FORMATO_INVALIDO'
      )
    );
  }

  req.imagenMimeDetectado = mimeReal;
  return next();
}

/**
 * Valida la firma binaria real (magic bytes) de la foto de perfil (JPEG, PNG o WebP; nunca SVG).
 */
function validarMagicBytesAvatar(req, res, next) {
  if (!req.file || !Buffer.isBuffer(req.file.buffer) || req.file.buffer.length === 0) {
    return next(new ValidationError('Debe adjuntar una imagen en el campo "avatar".', 'AVATAR_REQUERIDO'));
  }

  const mimeReal = detectarMimePorMagicBytes(req.file.buffer);
  if (!mimeReal) {
    req.file.buffer = null;
    return next(
      new ValidationError(
        'El archivo no corresponde a una imagen JPEG, PNG o WebP valida.',
        'AVATAR_FORMATO_INVALIDO'
      )
    );
  }

  req.imagenMimeDetectado = mimeReal;
  return next();
}

module.exports = {
  uploadImagen,
  validarMagicBytesImagen,
  uploadAvatar,
  validarMagicBytesAvatar,
  detectarMimePorMagicBytes,
  MAX_IMAGEN_BYTES,
  MAX_AVATAR_BYTES,
};
