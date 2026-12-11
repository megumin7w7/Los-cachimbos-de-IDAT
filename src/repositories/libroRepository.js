import { pool } from '../db/pool.js';
import { CONDICION_CATEGORIA_ADULTA } from '../utils/categorias.js';

export const libroRepository = {
  async listar({ q, categoria, disponible, pagina, limite, orden, excluirAdultos }) {
    const params = [];
    let whereClauses = ['activo = true'];
    let paramIndex = 1;

    if (q) {
      params.push(`%${q}%`);
      whereClauses.push(`titulo ILIKE $${paramIndex++}`);
    }
    if (categoria) {
      params.push(categoria);
      whereClauses.push(`categoria_id = $${paramIndex++}`);
    }
    if (disponible === 'true') {
      whereClauses.push('copias_disponibles > 0');
    }
    // El panel administrativo solicita este filtro para no mostrar la
    // categoría para adultos. El catálogo público no lo envía.
    if (excluirAdultos === 'true') {
      whereClauses.push(
        `l.categoria_id NOT IN (SELECT id FROM categorias WHERE ${CONDICION_CATEGORIA_ADULTA})`
      );
    }

    const whereSQL = whereClauses.join(' AND ');
    const ordenValido = orden === 'titulo' ? 'titulo' : orden === 'anio_publicacion' ? 'anio_publicacion' : 'titulo';
    const direccion = orden === 'desc' ? 'DESC' : 'ASC';

    const offset = (pagina - 1) * limite;

    // Consulta de datos
    const datosResult = await pool.query(
      `
      SELECT l.id, l.isbn, l.titulo, l.autor_id, l.categoria_id, l.anio_publicacion,
             l.editorial, l.descripcion, l.portada_url, l.copias_totales,
             l.copias_disponibles, l.activo, l.creado_en, l.actualizado_en,
             a.nombre AS autor_nombre, c.nombre AS categoria_nombre
      FROM libros l
      JOIN autores a ON l.autor_id = a.id
      JOIN categorias c ON l.categoria_id = c.id
      WHERE ${whereSQL}
      ORDER BY ${ordenValido} ${direccion}
      LIMIT $${paramIndex++} OFFSET $${paramIndex++}
      `,
      [...params, limite, offset]
    );

    // Consulta de total
    const totalResult = await pool.query(
      `
      SELECT count(*) AS total
      FROM libros l
      WHERE ${whereSQL}
      `,
      params
    );

    return {
      libros: datosResult.rows,
      total: parseInt(totalResult.rows[0].total, 10),
      pagina,
      limite,
    };
  },

  async obtenerPorId(id) {
    const result = await pool.query(
      `
      SELECT l.id, l.isbn, l.titulo, l.autor_id, l.categoria_id, l.anio_publicacion,
             l.editorial, l.descripcion, l.portada_url, l.copias_totales,
             l.copias_disponibles, l.activo, l.creado_en, l.actualizado_en,
             a.nombre AS autor_nombre, c.nombre AS categoria_nombre
      FROM libros l
      JOIN autores a ON l.autor_id = a.id
      JOIN categorias c ON l.categoria_id = c.id
      WHERE l.id = $1 AND l.activo = true
      `,
      [id]
    );
    return result.rows[0] || null;
  },

  async crear(libro) {
    const {
      isbn, titulo, autor_id, categoria_id, anio_publicacion,
      editorial, descripcion, portada_url, copias_totales, copias_disponibles,
    } = libro;
    const result = await pool.query(
      `
      INSERT INTO libros (isbn, titulo, autor_id, categoria_id, anio_publicacion,
                          editorial, descripcion, portada_url, copias_totales, copias_disponibles)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING id, isbn, titulo, autor_id, categoria_id, anio_publicacion,
                editorial, descripcion, portada_url, copias_totales, copias_disponibles,
                activo, creado_en, actualizado_en
      `,
      [isbn, titulo, autor_id, categoria_id, anio_publicacion || null,
       editorial || null, descripcion || null, portada_url || null,
       copias_totales, copias_disponibles || copias_totales]
    );
    return result.rows[0];
  },

  async actualizar(id, datos) {
    const campos = [];
    const valores = [];
    let paramIndex = 1;

    const camposPermitidos = [
      'isbn', 'titulo', 'autor_id', 'categoria_id', 'anio_publicacion',
      'editorial', 'descripcion', 'portada_url', 'copias_totales',
      'copias_disponibles', 'activo',
    ];

    for (const campo of camposPermitidos) {
      if (datos[campo] !== undefined) {
        campos.push(`${campo} = $${paramIndex++}`);
        valores.push(datos[campo]);
      }
    }

    if (campos.length === 0) {
      return null;
    }

    valores.push(id);
    const result = await pool.query(
      `
      UPDATE libros
      SET ${campos.join(', ')}, actualizado_en = now()
      WHERE id = $${paramIndex}
      RETURNING id, isbn, titulo, autor_id, categoria_id, anio_publicacion,
                editorial, descripcion, portada_url, copias_totales, copias_disponibles,
                activo, creado_en, actualizado_en
      `,
      valores
    );
    return result.rows[0] || null;
  },

  async eliminarLogico(id) {
    const result = await pool.query(
      `
      UPDATE libros
      SET activo = false, actualizado_en = now()
      WHERE id = $1
      RETURNING id
      `,
      [id]
    );
    return result.rows[0] || null;
  },

  async existePorIsbn(isbn, excluirId = null) {
    if (excluirId) {
      const result = await pool.query(
        'SELECT id FROM libros WHERE isbn = $1 AND id <> $2',
        [isbn, excluirId]
      );
      return result.rows.length > 0;
    }
    const result = await pool.query(
      'SELECT id FROM libros WHERE isbn = $1',
      [isbn]
    );
    return result.rows.length > 0;
  },
};
