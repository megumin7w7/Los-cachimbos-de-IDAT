import { AppError } from '../utils/AppError.js';

/**
 * Middleware para rutas no encontradas (404).
 */
export function notFound(req, res, next) {
  throw new AppError(`Ruta no encontrada: ${req.method} ${req.originalUrl}`, 404);
}
