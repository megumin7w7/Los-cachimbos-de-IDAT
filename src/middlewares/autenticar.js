import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

export function autenticar(req, res, next) {
  try {
    const autorizacion = req.headers.authorization;

    if (!autorizacion || !autorizacion.startsWith('Bearer ')) {
      return next(new AppError('No hay token, acceso denegado', 401));
    }

    const token = autorizacion.split(' ')[1];

    if (!token) {
      return next(new AppError('Token no válido', 401));
    }

    const payload = jwt.verify(token, env.JWT_SECRET);

    req.usuario = {
      id: payload.id,
      email: payload.email,
      rol: payload.rol,
    };

    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return next(new AppError('Token no válido', 401));
    }
    if (error.name === 'TokenExpiredError') {
      return next(new AppError('Token expirado', 401));
    }
    return next(new AppError('Error al validar token', 500));
  }
}
