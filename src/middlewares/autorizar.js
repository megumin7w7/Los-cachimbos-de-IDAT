import { AppError } from '../utils/AppError.js';

/**
 * Restringe una ruta a los roles indicados.
 * Debe usarse después de `autenticar`.
 */
export function autorizar(...rolesPermitidos) {
  return (req, _res, next) => {
    if (!req.usuario) {
      return next(new AppError('No autenticado', 401));
    }
    if (!rolesPermitidos.includes(req.usuario.rol)) {
      return next(new AppError('No tienes permiso para realizar esta acción', 403));
    }
    next();
  };
}

/**
 * Permite el acceso al propio usuario o a un administrador.
 * El identificador se toma de `req.params[parametro]`.
 */
export function propioOAdmin(parametro = 'id') {
  return (req, _res, next) => {
    if (!req.usuario) {
      return next(new AppError('No autenticado', 401));
    }
    const esPropio = req.usuario.id === req.params[parametro];
    if (req.usuario.rol !== 'admin' && !esPropio) {
      return next(new AppError('No tienes permiso para acceder a este recurso', 403));
    }
    next();
  };
}
