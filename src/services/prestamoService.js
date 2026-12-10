import { pool } from '../db/pool.js';
import { prestamoRepository } from '../repositories/prestamoRepository.js';
import { reservaRepository } from '../repositories/reservaRepository.js';
import { historialEventosRepository } from '../repositories/historialEventosRepository.js';
import { AppError } from '../utils/AppError.js';

export const prestamoService = {
  async listar(usuario_id, esAdmin) {
    if (esAdmin) {
      return await prestamoRepository.listarActivosTodos();
    }
    return await prestamoRepository.listarActivosPorUsuario(usuario_id);
  },

  async historial(usuario_id, esAdmin) {
    if (esAdmin) {
      return await prestamoRepository.listarHistorialTodos();
    }
    return await prestamoRepository.listarHistorialPorUsuario(usuario_id);
  },

  async devolver(prestamo_id, usuario_id, esAdmin) {
    const prestamo = await prestamoRepository.obtenerPorId(prestamo_id);
    if (!prestamo) {
      throw new AppError('Préstamo no encontrado', 404);
    }

    if (!esAdmin && prestamo.usuario_id !== usuario_id) {
      throw new AppError('No tienes permiso para devolver este préstamo', 403);
    }

    if (prestamo.estado !== 'activo') {
      throw new AppError('Este préstamo ya fue devuelto', 409);
    }

    const cliente = await pool.connect();
    try {
      await cliente.query('BEGIN');

      const devuelto = await prestamoRepository.devolver(prestamo_id, cliente);
      if (!devuelto) {
        throw new AppError('Este préstamo ya fue devuelto', 409);
      }

      await reservaRepository.incrementarCopiasDisponibles(prestamo.libro_id, cliente);

      await historialEventosRepository.crear(
        {
          usuario_id: prestamo.usuario_id,
          libro_id: prestamo.libro_id,
          prestamo_id: prestamo.id,
          reserva_id: prestamo.reserva_id,
          accion: 'prestamo_devuelto',
          detalle: { libro_titulo: prestamo.libro_titulo },
        },
        cliente
      );

      await cliente.query('COMMIT');
      return devuelto;
    } catch (error) {
      await cliente.query('ROLLBACK');
      throw error;
    } finally {
      cliente.release();
    }
  },
};
