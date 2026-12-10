import { pool } from '../db/pool.js';

export const reporteRepository = {
  async totales() {
    const resultado = await pool.query(`
      SELECT
        (SELECT COUNT(*)::int FROM libros WHERE activo = true) AS libros_activos,
        (SELECT COALESCE(SUM(copias_totales), 0)::int FROM libros WHERE activo = true) AS copias_totales,
        (SELECT COALESCE(SUM(copias_disponibles), 0)::int FROM libros WHERE activo = true) AS copias_disponibles,
        (SELECT COUNT(*)::int FROM usuarios WHERE activo = true) AS usuarios_activos,
        (SELECT COUNT(*)::int FROM reservas WHERE estado = 'activa') AS reservas_activas,
        (SELECT COUNT(*)::int FROM prestamos WHERE estado = 'activo') AS prestamos_activos,
        (SELECT COUNT(*)::int FROM prestamos
          WHERE estado = 'activo' AND fecha_vencimiento < CURRENT_DATE) AS prestamos_vencidos
    `);
    return resultado.rows[0];
  },

  async vencidos() {
    const resultado = await pool.query(`
      SELECT p.id, p.fecha_prestamo, p.fecha_vencimiento,
             (CURRENT_DATE - p.fecha_vencimiento::date)::int AS dias_vencido,
             u.id AS usuario_id, u.nombre AS usuario_nombre, u.email AS usuario_email,
             l.id AS libro_id, l.titulo AS libro_titulo
      FROM prestamos p
      JOIN usuarios u ON u.id = p.usuario_id
      JOIN libros l ON l.id = p.libro_id
      WHERE p.estado = 'activo' AND p.fecha_vencimiento < CURRENT_DATE
      ORDER BY p.fecha_vencimiento ASC
    `);
    return resultado.rows;
  },

  async masPrestados(limite = 5) {
    const resultado = await pool.query(
      `
      SELECT l.id, l.titulo, a.nombre AS autor_nombre, COUNT(p.id)::int AS prestamos
      FROM prestamos p
      JOIN libros l ON l.id = p.libro_id
      JOIN autores a ON a.id = l.autor_id
      GROUP BY l.id, l.titulo, a.nombre
      ORDER BY prestamos DESC, l.titulo ASC
      LIMIT $1
      `,
      [limite]
    );
    return resultado.rows;
  },

  async usuariosConActividad(dias = 30) {
    const resultado = await pool.query(
      `
      SELECT COUNT(DISTINCT usuario_id)::int AS total
      FROM (
        SELECT usuario_id FROM prestamos
        WHERE fecha_prestamo >= now() - ($1 || ' days')::interval
        UNION
        SELECT usuario_id FROM reservas
        WHERE fecha_reserva >= now() - ($1 || ' days')::interval
      ) actividad
      `,
      [dias]
    );
    return resultado.rows[0].total;
  },
};
