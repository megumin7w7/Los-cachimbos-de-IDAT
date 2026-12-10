import { pool } from '../db/pool.js';

export const usuarioRepository = {
  async listar() {
    const result = await pool.query(
      `
      SELECT id, nombre, email, rol, activo, creado_en, actualizado_en
      FROM usuarios
      ORDER BY creado_en DESC
      `
    );
    return result.rows;
  },

  async obtenerPorId(id) {
    const result = await pool.query(
      `
      SELECT id, nombre, email, rol, activo, creado_en, actualizado_en
      FROM usuarios
      WHERE id = $1
      `,
      [id]
    );
    return result.rows[0] || null;
  },

  async obtenerPorEmail(email) {
    const result = await pool.query(
      `
      SELECT id, nombre, email, password_hash, rol, activo, creado_en, actualizado_en
      FROM usuarios
      WHERE lower(email) = lower($1)
      `,
      [email]
    );
    return result.rows[0] || null;
  },

  async obtenerPorEmailGoogle(email) {
    const result = await pool.query(
      `
      SELECT id, nombre, email, password_hash, google_sub, rol, activo, creado_en, actualizado_en
      FROM usuarios
      WHERE lower(email) = lower($1)
      `,
      [email]
    );
    return result.rows[0] || null;
  },

  async obtenerPorGoogleSub(googleSub) {
    const result = await pool.query(
      `
      SELECT id, nombre, email, google_sub, rol, activo, creado_en, actualizado_en
      FROM usuarios
      WHERE google_sub = $1
      `,
      [googleSub]
    );
    return result.rows[0] || null;
  },

  async crear(usuario) {
    const { nombre, email, password_hash, rol } = usuario;
    const result = await pool.query(
      `
      INSERT INTO usuarios (nombre, email, password_hash, rol)
      VALUES ($1, $2, $3, $4)
      RETURNING id, nombre, email, rol, activo, creado_en, actualizado_en
      `,
      [nombre, email, password_hash, rol]
    );
    return result.rows[0];
  },

  async crearConGoogle(usuario) {
    const { nombre, email, password_hash, google_sub, rol } = usuario;
    const result = await pool.query(
      `
      INSERT INTO usuarios (nombre, email, password_hash, google_sub, rol)
      VALUES ($1, $2, $3, $4, $5)
      ON CONFLICT (email) DO NOTHING
      RETURNING id, nombre, email, google_sub, rol, activo, creado_en, actualizado_en
      `,
      [nombre, email, password_hash, google_sub, rol]
    );
    return result.rows[0] || null;
  },

  async vincularGoogle(id, googleSub) {
    const result = await pool.query(
      `
      UPDATE usuarios
      SET google_sub = $2, actualizado_en = now()
      WHERE id = $1 AND google_sub IS NULL
      RETURNING id, nombre, email, google_sub, rol, activo, creado_en, actualizado_en
      `,
      [id, googleSub]
    );
    return result.rows[0] || null;
  },

  async actualizar(id, datos) {
    const campos = [];
    const valores = [];
    let paramIndex = 1;

    const camposPermitidos = ['nombre', 'email', 'password_hash', 'rol', 'activo'];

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
      UPDATE usuarios
      SET ${campos.join(', ')}, actualizado_en = now()
      WHERE id = $${paramIndex}
      RETURNING id, nombre, email, rol, activo, creado_en, actualizado_en
      `,
      valores
    );
    return result.rows[0] || null;
  },

  async eliminarLogico(id) {
    const result = await pool.query(
      `
      UPDATE usuarios
      SET activo = false, actualizado_en = now()
      WHERE id = $1
      RETURNING id
      `,
      [id]
    );
    return result.rows[0] || null;
  },

  async emailExiste(email, excluirId = null) {
    if (excluirId) {
      const result = await pool.query(
        'SELECT id FROM usuarios WHERE lower(email) = lower($1) AND id <> $2',
        [email, excluirId]
      );
      return result.rows.length > 0;
    }
    const result = await pool.query(
      'SELECT id FROM usuarios WHERE lower(email) = lower($1)',
      [email]
    );
    return result.rows.length > 0;
  },
};
