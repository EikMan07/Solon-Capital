'use strict';

class AppError extends Error {
  constructor(mensaje, statusCode = 500, codigo = 'INTERNAL_ERROR', detalles = null) {
    super(mensaje);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.status = statusCode;
    this.codigo = codigo;
    this.code = codigo;
    this.detalles = detalles;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

class ValidationError extends AppError {
  constructor(mensaje = 'Datos de entrada invalidos', codigo = 'VALIDATION_ERROR', detalles = null) {
    super(mensaje, 400, codigo, detalles);
  }
}

class UnauthorizedError extends AppError {
  constructor(mensaje = 'No autorizado', codigo = 'UNAUTHORIZED', detalles = null) {
    super(mensaje, 401, codigo, detalles);
  }
}

class ForbiddenError extends AppError {
  constructor(mensaje = 'Acceso denegado', codigo = 'FORBIDDEN', detalles = null) {
    super(mensaje, 403, codigo, detalles);
  }
}

class NotFoundError extends AppError {
  constructor(mensaje = 'Recurso no encontrado', codigo = 'NOT_FOUND', detalles = null) {
    super(mensaje, 404, codigo, detalles);
  }
}

class ConflictError extends AppError {
  constructor(mensaje = 'Conflicto con el estado actual del recurso', codigo = 'CONFLICT', detalles = null) {
    super(mensaje, 409, codigo, detalles);
  }
}

class ExternalServiceError extends AppError {
  constructor(
    mensaje = 'Servicio externo no disponible temporalmente',
    statusCode = 503,
    codigo = 'EXTERNAL_SERVICE_ERROR',
    detalles = null
  ) {
    const validStatus = statusCode === 502 || statusCode === 503 ? statusCode : 503;
    super(mensaje, validStatus, codigo, detalles);
  }
}

module.exports = {
  AppError,
  ValidationError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
  ExternalServiceError,
};
