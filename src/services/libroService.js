import { libroRepository } from '../repositories/libroRepository.js';
import { AppError } from '../utils/AppError.js';

export const libroService = {
  async listar(filtros) {
    return await libroRepository.listar(filtros);
  },

  async obtenerPorId(id) {
    const libro = await libroRepository.obtenerPorId(id);
    if (!libro) {
      throw new AppError('Libro no encontrado', 404);
    }
    return libro;
  },

  async crear(datos) {
    if (await libroRepository.existePorIsbn(datos.isbn)) {
      throw new AppError('Ya existe un libro con ese ISBN', 409, { campo: 'isbn' });
    }
    return await libroRepository.crear(datos);
  },

  async actualizar(id, datos) {
    const existente = await libroRepository.obtenerPorId(id);
    if (!existente) {
      throw new AppError('Libro no encontrado', 404);
    }

    if (datos.isbn && datos.isbn !== existente.isbn) {
      if (await libroRepository.existePorIsbn(datos.isbn, id)) {
        throw new AppError('Ya existe un libro con ese ISBN', 409, { campo: 'isbn' });
      }
    }

    const actualizado = await libroRepository.actualizar(id, datos);
    if (!actualizado) {
      throw new AppError('No se pudo actualizar el libro', 400);
    }
    return actualizado;
  },

  async eliminar(id) {
    const existente = await libroRepository.obtenerPorId(id);
    if (!existente) {
      throw new AppError('Libro no encontrado', 404);
    }
    return await libroRepository.eliminarLogico(id);
  },
};
