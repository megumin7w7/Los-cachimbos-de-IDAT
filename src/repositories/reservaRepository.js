import { pool } from '../db/pool.js';

// `ejecutor` permite usar la misma conexión dentro de una transacción.
// Por defecto se usa el pool.
export const reservaRepository = {
  async obtenerPorId(id, ejecutor = pool) {
    const result = await ejecutor.query(
      `
      SELECT r.id, r.usuario_id, r.libro_id, r.estado, r.fecha_reserva,
             r.fecha_expiracion, r.creado_en, r.actualizado_en,
             l.titulo AS libro_titulo, l.isbn AS libro_isbn,
             u.nombre AS usuario_nombre, u.email AS usuario_email
      FROM reservas r
      JOIN libros l ON r.libro_id = l.id
      JOIN usuarios u ON r.usuario_id = u.id
      WHERE r.id = $1
      `,
      [id]
    );
    return result.rows[0] || null;
  },

  async obtenerActivaPorUsuarioYLibro(usuario_id, libro_id, ejecutor = pool) {
    const result = await ejecutor.query(
      `
      SELECT id FROM reservas
      WHERE usuario_id = $1 AND libro_id = $2 AND estado = 'activa'
      `,
      [usuario_id, libro_id]
    );
    return result.rows[0] || null;
  },

  async crear({ usuario_id, libro_id, fecha_expiracion }, ejecutor = pool) {
    const result = await ejecutor.query(
      `
      INSERT INTO reservas (usuario_id, libro_id, estado, fecha_reserva, fecha_expiracion)
      VALUES ($1, $2, 'activa', now(), $3)
      RETURNING id, usuario_id, libro_id, estado, fecha_reserva, fecha_expiracion, creado_en, actualizado_en
      `,
      [usuario_id, libro_id, fecha_expiracion]
    );
    return result.rows[0];
  },

  async cancelar(id, ejecutor = pool) {
    const result = await ejecutor.query(
      `
      UPDATE reservas
      SET estado = 'cancelada', actualizado_en = now()
      WHERE id = $1 AND estado = 'activa'
      RETURNING id, usuario_id, libro_id, estado, fecha_reserva, fecha_expiracion
      `,
      [id]
    );
    return result.rows[0] || null;
  },

  async retirar(id, ejecutor = pool) {
    const result = await ejecutor.query(
      `
      UPDATE reservas
      SET estado = 'retirada', actualizado_en = now()
      WHERE id = $1 AND estado = 'activa'
      RETURNING id, usuario_id, libro_id, estado, fecha_reserva, fecha_expiracion
      `,
      [id]
    );
    return result.rows[0] || null;
  },

  async expirarVencidas(ejecutor = pool) {
    const result = await ejecutor.query(
      `
      UPDATE reservas
      SET estado = 'expirada', actualizado_en = now()
      WHERE estado = 'activa' AND fecha_expiracion < now()
      RETURNING id, usuario_id, libro_id
      `,
      []
    );
    return result.rows;
  },

  async listarPorUsuario(usuario_id, ejecutor = pool) {
    const result = await ejecutor.query(
      `
      SELECT r.id, r.usuario_id, r.libro_id, r.estado, r.fecha_reserva,
             r.fecha_expiracion, r.creado_en, r.actualizado_en,
             l.titulo AS libro_titulo, l.isbn AS libro_isbn
      FROM reservas r
      JOIN libros l ON r.libro_id = l.id
      WHERE r.usuario_id = $1
      ORDER BY r.creado_en DESC
      `,
      [usuario_id]
    );
    return result.rows;
  },

  async listarTodos(ejecutor = pool) {
    const result = await ejecutor.query(
      `
      SELECT r.id, r.usuario_id, r.libro_id, r.estado, r.fecha_reserva,
             r.fecha_expiracion, r.creado_en, r.actualizado_en,
             l.titulo AS libro_titulo, u.nombre AS usuario_nombre
      FROM reservas r
      JOIN libros l ON r.libro_id = l.id
      JOIN usuarios u ON r.usuario_id = u.id
      ORDER BY r.creado_en DESC
      `
    );
    return result.rows;
  },

  async contarActivasPorUsuario(usuario_id, ejecutor = pool) {
    const result = await ejecutor.query(
      `
      SELECT count(*) AS total FROM reservas
      WHERE usuario_id = $1 AND estado = 'activa'
      `,
      [usuario_id]
    );
    return parseInt(result.rows[0].total, 10);
  },

  async decrementarCopiasDisponibles(libro_id, ejecutor = pool) {
    const result = await ejecutor.query(
      `
      UPDATE libros
      SET copias_disponibles = copias_disponibles - 1, actualizado_en = now()
      WHERE id = $1 AND copias_disponibles > 0
      RETURNING id, copias_disponibles
      `,
      [libro_id]
    );
    return result.rows[0] || null;
  },

  async incrementarCopiasDisponibles(libro_id, ejecutor = pool) {
    const result = await ejecutor.query(
      `
      UPDATE libros
      SET copias_disponibles = LEAST(copias_disponibles + 1, copias_totales),
          actualizado_en = now()
      WHERE id = $1
      RETURNING id, copias_disponibles
      `,
      [libro_id]
    );
    return result.rows[0] || null;
  },
};
