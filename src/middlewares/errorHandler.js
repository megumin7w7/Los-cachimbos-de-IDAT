import { AppError } from '../utils/AppError.js';

// Códigos de PostgreSQL -> HTTP
const CODIGOS_PG = {
  '23505': 409, // unique_violation
  '23503': 409, // foreign_key_violation
  '22P02': 400, // invalid_text_representation
  '23514': 400, // check_violation
};

/**
 * Middleware central de manejo de errores.
 * Devuelve siempre el formato: { error: { codigo, mensaje, detalles, requestId } }
 */
export function errorHandler(err, req, res, next) {
  const requestId = req.requestId || 'desconocido';

  let codigoEstado = err.codigoEstado || 500;
  let mensaje = err.message || 'Error interno del servidor';
  let detalles = err.detalles || null;
  let esOperativo = err.esOperativo !== false;

  // Errores de los parsers de Express (cuerpo demasiado grande o JSON inválido).
  if (err.type === 'entity.too.large' || err.status === 413) {
    codigoEstado = 413;
    mensaje = 'El cuerpo de la petición es demasiado grande';
    detalles = null;
    esOperativo = true;
  } else if (err.type === 'entity.parse.failed') {
    codigoEstado = 400;
    mensaje = 'El cuerpo de la petición no es válido';
    detalles = null;
    esOperativo = true;
  }

  // Traducir errores de PostgreSQL
  if (err.code && CODIGOS_PG[err.code]) {
    codigoEstado = CODIGOS_PG[err.code];
    mensaje = 'Conflicto de datos';
    detalles = { codigoPostgreSQL: err.code, tabla: err.table, columna: err.column };
    esOperativo = true;
  }

  // Si no es operativo (error de programación), no exponer detalles
  if (!esOperativo && codigoEstado === 500) {
    mensaje = 'Error interno del servidor';
    detalles = null;
  }

  // En desarrollo, incluir stack trace
  const respuesta = {
    error: {
      codigo: err.codigo || `ERROR_${codigoEstado}`,
      mensaje,
      detalles,
      requestId,
    },
  };

  if (process.env.NODE_ENV === 'development' && err.stack) {
    respuesta.error.stack = err.stack;
  }

  res.status(codigoEstado).json(respuesta);
}
