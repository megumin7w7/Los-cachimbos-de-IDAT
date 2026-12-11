import { pool } from '../db/pool.js';
import { CONDICION_CATEGORIA_ADULTA } from '../utils/categorias.js';

// Los reportes son exclusivos del panel administrativo, por lo que omiten
// siempre los libros de la categoría para adultos y sus movimientos.
const condicionLibroNoAdulto = (alias = 'l') =>
  `${alias}.categoria_id NOT IN (SELECT id FROM categorias WHERE ${CONDICION_CATEGORIA_ADULTA})`;

export const reporteRepository = {
  async totales() {
    const resultado = await pool.query(`
      SELECT
        (SELECT COUNT(*)::int FROM libros l
          WHERE l.activo = true AND ${condicionLibroNoAdulto()}) AS libros_activos,
        (SELECT COALESCE(SUM(l.copias_totales), 0)::int FROM libros l
          WHERE l.activo = true AND ${condicionLibroNoAdulto()}) AS copias_totales,
        (SELECT COALESCE(SUM(l.copias_disponibles), 0)::int FROM libros l
          WHERE l.activo = true AND ${condicionLibroNoAdulto()}) AS copias_disponibles,
        (SELECT COUNT(*)::int FROM usuarios WHERE activo = true) AS usuarios_activos,
        (SELECT COUNT(*)::int FROM reservas r
          JOIN libros l ON l.id = r.libro_id
          WHERE r.estado = 'activa' AND ${condicionLibroNoAdulto()}) AS reservas_activas,
        (SELECT COUNT(*)::int FROM prestamos p
          JOIN libros l ON l.id = p.libro_id
          WHERE p.estado = 'activo' AND ${condicionLibroNoAdulto()}) AS prestamos_activos,
        (SELECT COUNT(*)::int FROM prestamos p
          JOIN libros l ON l.id = p.libro_id
          WHERE p.estado = 'activo' AND p.fecha_vencimiento < CURRENT_DATE
            AND ${condicionLibroNoAdulto()}) AS prestamos_vencidos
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
        AND ${condicionLibroNoAdulto()}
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
      WHERE ${condicionLibroNoAdulto()}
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
        SELECT p.usuario_id FROM prestamos p
        JOIN libros l ON l.id = p.libro_id
        WHERE p.fecha_prestamo >= now() - ($1 || ' days')::interval
          AND ${condicionLibroNoAdulto()}
        UNION
        SELECT r.usuario_id FROM reservas r
        JOIN libros l ON l.id = r.libro_id
        WHERE r.fecha_reserva >= now() - ($1 || ' days')::interval
          AND ${condicionLibroNoAdulto()}
      ) actividad
      `,
      [dias]
    );
    return resultado.rows[0].total;
  },
};
