import { pool } from '../db/pool.js';

export const historialEventosRepository = {
  async crear(
    { usuario_id, libro_id, prestamo_id, reserva_id, accion, detalle },
    ejecutor = pool
  ) {
    const result = await ejecutor.query(
      `
      INSERT INTO historial_eventos (usuario_id, libro_id, prestamo_id, reserva_id, accion, detalle)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING id, usuario_id, libro_id, prestamo_id, reserva_id, accion, detalle, creado_en
      `,
      [usuario_id, libro_id, prestamo_id, reserva_id, accion, detalle ? JSON.stringify(detalle) : null]
    );
    return result.rows[0];
  },

  async listarPorUsuario(usuario_id, limite = 50) {
    const result = await pool.query(
      `
      SELECT he.id, he.usuario_id, he.libro_id, he.prestamo_id, he.reserva_id,
             he.accion, he.detalle, he.creado_en,
             l.titulo AS libro_titulo
      FROM historial_eventos he
      LEFT JOIN libros l ON he.libro_id = l.id
      WHERE he.usuario_id = $1
      ORDER BY he.creado_en DESC
      LIMIT $2
      `,
      [usuario_id, limite]
    );
    return result.rows;
  },

  async listarTodos(limite = 100) {
    const result = await pool.query(
      `
      SELECT he.id, he.usuario_id, he.libro_id, he.prestamo_id, he.reserva_id,
             he.accion, he.detalle, he.creado_en,
             u.nombre AS usuario_nombre, l.titulo AS libro_titulo
      FROM historial_eventos he
      LEFT JOIN usuarios u ON he.usuario_id = u.id
      LEFT JOIN libros l ON he.libro_id = l.id
      ORDER BY he.creado_en DESC
      LIMIT $1
      `,
      [limite]
    );
    return result.rows;
  },
};
