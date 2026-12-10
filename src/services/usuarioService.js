import bcrypt from 'bcryptjs';
import { usuarioRepository } from '../repositories/usuarioRepository.js';
import { AppError } from '../utils/AppError.js';

const SALT_ROUNDS = 10;

export const usuarioService = {
  async listar() {
    return await usuarioRepository.listar();
  },

  async obtenerPorId(id) {
    const usuario = await usuarioRepository.obtenerPorId(id);
    if (!usuario) {
      throw new AppError('Usuario no encontrado', 404);
    }
    return usuario;
  },

  async crear(datos) {
    if (await usuarioRepository.emailExiste(datos.email)) {
      throw new AppError('Ya existe un usuario con ese email', 409, { campo: 'email' });
    }

    if (!datos.password) {
      throw new AppError('La contraseña es obligatoria', 400, { campo: 'password' });
    }

    const password_hash = await bcrypt.hash(datos.password, SALT_ROUNDS);
    return await usuarioRepository.crear({
      nombre: datos.nombre,
      email: datos.email,
      password_hash,
      rol: datos.rol || 'usuario',
    });
  },

  async actualizar(id, datos, usuarioSolicitanteId, esAdmin) {
    const existente = await usuarioRepository.obtenerPorId(id);
    if (!existente) {
      throw new AppError('Usuario no encontrado', 404);
    }

    // Un usuario solo puede editar su propio perfil, a menos que sea admin
    if (!esAdmin && usuarioSolicitanteId !== id) {
      throw new AppError('No tienes permiso para editar este usuario', 403);
    }

    if (datos.email && datos.email !== existente.email) {
      if (await usuarioRepository.emailExiste(datos.email, id)) {
        throw new AppError('Ya existe un usuario con ese email', 409, { campo: 'email' });
      }
    }

    const datosActualizar = { ...datos };

    // Un usuario normal no puede cambiarse el rol ni desactivarse a sí mismo.
    if (!esAdmin) {
      delete datosActualizar.rol;
      delete datosActualizar.activo;
    }

    if (datosActualizar.password) {
      datosActualizar.password_hash = await bcrypt.hash(datosActualizar.password, SALT_ROUNDS);
      delete datosActualizar.password;
    }

    const actualizado = await usuarioRepository.actualizar(id, datosActualizar);
    if (!actualizado) {
      throw new AppError('No se pudo actualizar el usuario', 400);
    }
    return actualizado;
  },

  async eliminar(id) {
    const existente = await usuarioRepository.obtenerPorId(id);
    if (!existente) {
      throw new AppError('Usuario no encontrado', 404);
    }
    return await usuarioRepository.eliminarLogico(id);
  },
};
