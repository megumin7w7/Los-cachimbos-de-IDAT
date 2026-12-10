import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { usuarioRepository } from '../repositories/usuarioRepository.js';
import { historialEventosRepository } from '../repositories/historialEventosRepository.js';
import { libroRepository } from '../repositories/libroRepository.js';
import { reservaRepository } from '../repositories/reservaRepository.js';
import { prestamoRepository } from '../repositories/prestamoRepository.js';
import { AppError } from '../utils/AppError.js';
import { env } from '../config/env.js';

const JWT_EXPIRATION = '7d';

export const authService = {
  async registro(datos) {
    const { nombre, email, password, rol = 'usuario' } = datos;

    if (await usuarioRepository.emailExiste(email)) {
      throw new AppError('Ya existe un usuario con ese email', 409, { campo: 'email' });
    }

    const password_hash = await bcrypt.hash(password, 10);
    const usuario = await usuarioRepository.crear({
      nombre,
      email,
      password_hash,
      rol,
    });

    const token = jwt.sign(
      { id: usuario.id, email: usuario.email, rol: usuario.rol },
      env.JWT_SECRET,
      { expiresIn: JWT_EXPIRATION }
    );

    return { usuario, token };
  },

  async login(email, password) {
    const usuario = await usuarioRepository.obtenerPorEmail(email);
    if (!usuario) {
      throw new AppError('Credenciales inválidas', 401);
    }

    const valido = await bcrypt.compare(password, usuario.password_hash);
    if (!valido) {
      throw new AppError('Credenciales inválidas', 401);
    }

    if (!usuario.activo) {
      throw new AppError('Usuario inactivo', 401);
    }

    const token = jwt.sign(
      { id: usuario.id, email: usuario.email, rol: usuario.rol },
      env.JWT_SECRET,
      { expiresIn: JWT_EXPIRATION }
    );

    return {
      usuario: {
        id: usuario.id,
        nombre: usuario.nombre,
        email: usuario.email,
        rol: usuario.rol,
        activo: usuario.activo,
      },
      token,
    };
  },

  async obtenerUsuario(id) {
    const usuario = await usuarioRepository.obtenerPorId(id);
    if (!usuario) {
      throw new AppError('Usuario no encontrado', 404);
    }
    return usuario;
  },
};
