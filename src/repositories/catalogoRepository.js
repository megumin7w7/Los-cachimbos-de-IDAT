import { pool } from '../db/pool.js';

export const catalogoRepository = {
  async listarCategorias() {
    const result = await pool.query(
      `
      SELECT id, nombre
      FROM categorias
      ORDER BY nombre ASC
      `
    );
    return result.rows;
  },

  async listarAutores() {
    const result = await pool.query(
      `
      SELECT id, nombre
      FROM autores
      ORDER BY nombre ASC
      `
    );
    return result.rows;
  },
};
