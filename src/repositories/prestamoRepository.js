import { pool } from '../db/pool.js';

export const prestamoRepository = {
  async obtenerPorId(id, ejecutor = pool) {
    const result = await ejecutor.query(
      `
      SELECT p.id, p.usuario_id, p.libro_id, p.reserva_id, p.fecha_prestamo,
             p.fecha_vencimiento, p.fecha_devolucion, p.estado, p.creado_en, p.actualizado_en,
             l.titulo AS libro_titulo, l.isbn AS libro_isbn,
             u.nombre AS usuario_nombre
      FROM prestamos p
      JOIN libros l ON p.libro_id = l.id
      JOIN usuarios u ON p.usuario_id = u.id
      WHERE p.id = $1
      `,
      [id]
    );
    return result.rows[0] || null;
  },

  async crear({ usuario_id, libro_id, reserva_id, fecha_vencimiento }, ejecutor = pool) {
    const result = await ejecutor.query(
      `
      INSERT INTO prestamos (usuario_id, libro_id, reserva_id, fecha_prestamo, fecha_vencimiento, estado)
      VALUES ($1, $2, $3, now(), $4, 'activo')
      RETURNING id, usuario_id, libro_id, reserva_id, fecha_prestamo,
                fecha_vencimiento, fecha_devolucion, estado, creado_en, actualizado_en
      `,
      [usuario_id, libro_id, reserva_id, fecha_vencimiento]
    );
    return result.rows[0];
  },

  async devolver(id, ejecutor = pool) {
    const result = await ejecutor.query(
      `
      UPDATE prestamos
      SET estado = 'devuelto', fecha_devolucion = now(), actualizado_en = now()
      WHERE id = $1 AND estado = 'activo'
      RETURNING id, usuario_id, libro_id, estado, fecha_devolucion
      `,
      [id]
    );
    return result.rows[0] || null;
  },

  async listarActivosPorUsuario(usuario_id, ejecutor = pool) {
    const result = await ejecutor.query(
      `
      SELECT p.id, p.usuario_id, p.libro_id, p.reserva_id, p.fecha_prestamo,
             p.fecha_vencimiento, p.fecha_devolucion, p.estado,
             l.titulo AS libro_titulo, l.isbn AS libro_isbn
      FROM prestamos p
      JOIN libros l ON p.libro_id = l.id
      WHERE p.usuario_id = $1 AND p.estado = 'activo'
      ORDER BY p.fecha_vencimiento ASC
      `,
      [usuario_id]
    );
    return result.rows;
  },

  async listarActivosTodos(ejecutor = pool) {
    const result = await ejecutor.query(
      `
      SELECT p.id, p.usuario_id, p.libro_id, p.reserva_id, p.fecha_prestamo,
             p.fecha_vencimiento, p.fecha_devolucion, p.estado,
             l.titulo AS libro_titulo, u.nombre AS usuario_nombre
      FROM prestamos p
      JOIN libros l ON p.libro_id = l.id
      JOIN usuarios u ON p.usuario_id = u.id
      WHERE p.estado = 'activo'
      ORDER BY p.fecha_vencimiento ASC
      `
    );
    return result.rows;
  },

  async listarHistorialPorUsuario(usuario_id, ejecutor = pool) {
    const result = await ejecutor.query(
      `
      SELECT p.id, p.usuario_id, p.libro_id, p.reserva_id, p.fecha_prestamo,
             p.fecha_vencimiento, p.fecha_devolucion, p.estado,
             l.titulo AS libro_titulo, l.isbn AS libro_isbn
      FROM prestamos p
      JOIN libros l ON p.libro_id = l.id
      WHERE p.usuario_id = $1 AND p.estado = 'devuelto'
      ORDER BY p.fecha_devolucion DESC
      `,
      [usuario_id]
    );
    return result.rows;
  },

  async listarHistorialTodos(ejecutor = pool) {
    const result = await ejecutor.query(
      `
      SELECT p.id, p.usuario_id, p.libro_id, p.reserva_id, p.fecha_prestamo,
             p.fecha_vencimiento, p.fecha_devolucion, p.estado,
             l.titulo AS libro_titulo, u.nombre AS usuario_nombre
      FROM prestamos p
      JOIN libros l ON p.libro_id = l.id
      JOIN usuarios u ON p.usuario_id = u.id
      WHERE p.estado = 'devuelto'
      ORDER BY p.fecha_devolucion DESC
      `
    );
    return result.rows;
  },

  async listarTodos(ejecutor = pool) {
    const result = await ejecutor.query(
      `
      SELECT p.id, p.usuario_id, p.libro_id, p.reserva_id, p.fecha_prestamo,
             p.fecha_vencimiento, p.fecha_devolucion, p.estado,
             l.titulo AS libro_titulo, u.nombre AS usuario_nombre
      FROM prestamos p
      JOIN libros l ON p.libro_id = l.id
      JOIN usuarios u ON p.usuario_id = u.id
      ORDER BY p.fecha_prestamo DESC
      `
    );
    return result.rows;
  },

  async listarVencidos(ejecutor = pool) {
    const result = await ejecutor.query(
      `
      SELECT p.id, p.usuario_id, p.libro_id, p.reserva_id, p.fecha_prestamo,
             p.fecha_vencimiento, p.fecha_devolucion, p.estado,
             l.titulo AS libro_titulo, u.nombre AS usuario_nombre, u.email AS usuario_email
      FROM prestamos p
      JOIN libros l ON p.libro_id = l.id
      JOIN usuarios u ON p.usuario_id = u.id
      WHERE p.estado = 'activo' AND p.fecha_vencimiento < now()
      ORDER BY p.fecha_vencimiento ASC
      `
    );
    return result.rows;
  },

  async contarActivosPorUsuario(usuario_id, ejecutor = pool) {
    const result = await ejecutor.query(
      `
      SELECT count(*) AS total FROM prestamos
      WHERE usuario_id = $1 AND estado = 'activo'
      `,
      [usuario_id]
    );
    return parseInt(result.rows[0].total, 10);
  },

  async bloquearLibro(libro_id, ejecutor = pool) {
    // SELECT FOR UPDATE para bloquear la fila del libro dentro de la transacción
    const result = await ejecutor.query(
      `
      SELECT id, copias_disponibles FROM libros WHERE id = $1 FOR UPDATE
      `,
      [libro_id]
    );
    return result.rows[0] || null;
  },
};
