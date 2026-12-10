import { pool } from '../db/pool.js';
import { reservaRepository } from '../repositories/reservaRepository.js';
import { prestamoRepository } from '../repositories/prestamoRepository.js';
import { historialEventosRepository } from '../repositories/historialEventosRepository.js';
import { libroRepository } from '../repositories/libroRepository.js';
import { AppError } from '../utils/AppError.js';

const LIMITE_RESERVAS_ACTIVAS = 5;
const DURACION_RESERVA_HORAS = 48;
const LIMITE_PRESTAMOS_ACTIVOS = 3;
const DURACION_PRESTAMO_DIAS = 14;

export const reservaService = {
  async reservar(usuario_id, libro_id) {
    const libro = await libroRepository.obtenerPorId(libro_id);
    if (!libro) {
      throw new AppError('Libro no encontrado', 404);
    }

    if (libro.copias_disponibles <= 0) {
      throw new AppError('No hay copias disponibles para este libro', 409);
    }

    const cliente = await pool.connect();
    try {
      await cliente.query('BEGIN');

      const libroBloqueado = await prestamoRepository.bloquearLibro(libro_id, cliente);
      if (!libroBloqueado || libroBloqueado.copias_disponibles <= 0) {
        throw new AppError('No hay copias disponibles para este libro', 409);
      }

      const reservaExistente = await reservaRepository.obtenerActivaPorUsuarioYLibro(
        usuario_id,
        libro_id,
        cliente
      );
      if (reservaExistente) {
        throw new AppError('Ya tienes una reserva activa de este libro', 409, {
          campo: 'libro_id',
        });
      }

      const reservasActivas = await reservaRepository.contarActivasPorUsuario(usuario_id, cliente);
      if (reservasActivas >= LIMITE_RESERVAS_ACTIVAS) {
        throw new AppError('Has alcanzado el límite de 5 reservas activas', 409);
      }

      const fechaExpiracion = new Date(Date.now() + DURACION_RESERVA_HORAS * 60 * 60 * 1000);
      const reserva = await reservaRepository.crear(
        { usuario_id, libro_id, fecha_expiracion: fechaExpiracion },
        cliente
      );

      const actualizado = await reservaRepository.decrementarCopiasDisponibles(libro_id, cliente);
      if (!actualizado) {
        throw new AppError('No hay copias disponibles para este libro', 409);
      }

      await historialEventosRepository.crear(
        {
          usuario_id,
          libro_id,
          reserva_id: reserva.id,
          accion: 'reserva_creada',
          detalle: { libro_titulo: libro.titulo },
        },
        cliente
      );

      await cliente.query('COMMIT');
      return reserva;
    } catch (error) {
      await cliente.query('ROLLBACK');
      throw error;
    } finally {
      cliente.release();
    }
  },

  async cancelar(reserva_id, usuario_id, esAdmin) {
    const reserva = await reservaRepository.obtenerPorId(reserva_id);
    if (!reserva) {
      throw new AppError('Reserva no encontrada', 404);
    }

    if (!esAdmin && reserva.usuario_id !== usuario_id) {
      throw new AppError('No tienes permiso para cancelar esta reserva', 403);
    }

    if (reserva.estado !== 'activa') {
      throw new AppError('Solo se pueden cancelar reservas activas', 409);
    }

    const cliente = await pool.connect();
    try {
      await cliente.query('BEGIN');

      const reservaCancelada = await reservaRepository.cancelar(reserva_id, cliente);
      if (!reservaCancelada) {
        throw new AppError('Solo se pueden cancelar reservas activas', 409);
      }

      await reservaRepository.incrementarCopiasDisponibles(reserva.libro_id, cliente);

      await historialEventosRepository.crear(
        {
          usuario_id: reserva.usuario_id,
          libro_id: reserva.libro_id,
          reserva_id: reserva.id,
          accion: 'reserva_cancelada',
          detalle: { libro_titulo: reserva.libro_titulo },
        },
        cliente
      );

      await cliente.query('COMMIT');
      return reservaCancelada;
    } catch (error) {
      await cliente.query('ROLLBACK');
      throw error;
    } finally {
      cliente.release();
    }
  },

  async retirar(reserva_id, usuario_id, esAdmin) {
    const reserva = await reservaRepository.obtenerPorId(reserva_id);
    if (!reserva) {
      throw new AppError('Reserva no encontrada', 404);
    }

    if (!esAdmin && reserva.usuario_id !== usuario_id) {
      throw new AppError('No tienes permiso para retirar esta reserva', 403);
    }

    if (reserva.estado !== 'activa') {
      throw new AppError('Solo se pueden retirar reservas activas', 409);
    }

    const prestamosActivos = await prestamoRepository.contarActivosPorUsuario(reserva.usuario_id);
    if (prestamosActivos >= LIMITE_PRESTAMOS_ACTIVOS) {
      throw new AppError('Has alcanzado el límite de 3 préstamos activos', 409);
    }

    const cliente = await pool.connect();
    try {
      await cliente.query('BEGIN');

      const reservaRetirada = await reservaRepository.retirar(reserva_id, cliente);
      if (!reservaRetirada) {
        throw new AppError('Solo se pueden retirar reservas activas', 409);
      }

      const fechaVencimiento = new Date(Date.now() + DURACION_PRESTAMO_DIAS * 24 * 60 * 60 * 1000);
      const prestamo = await prestamoRepository.crear(
        {
          usuario_id: reserva.usuario_id,
          libro_id: reserva.libro_id,
          reserva_id: reserva.id,
          fecha_vencimiento: fechaVencimiento,
        },
        cliente
      );

      await historialEventosRepository.crear(
        {
          usuario_id: reserva.usuario_id,
          libro_id: reserva.libro_id,
          prestamo_id: prestamo.id,
          reserva_id: reserva.id,
          accion: 'reserva_retirada',
          detalle: { libro_titulo: reserva.libro_titulo, prestamo_id: prestamo.id },
        },
        cliente
      );

      await cliente.query('COMMIT');
      return prestamo;
    } catch (error) {
      await cliente.query('ROLLBACK');
      throw error;
    } finally {
      cliente.release();
    }
  },

  async listarMisReservas(usuario_id) {
    return await reservaRepository.listarPorUsuario(usuario_id);
  },

  async listarTodas() {
    return await reservaRepository.listarTodos();
  },

  async expirarVencidas() {
    return await reservaRepository.expirarVencidas();
  },
};
