import { pool } from '../db/pool.js';
import { CONDICION_CATEGORIA_ADULTA } from '../utils/categorias.js';

export const catalogoRepository = {
  async listarCategorias({ excluirAdultos = false } = {}) {
    const filtroAdultos = excluirAdultos
      ? `WHERE NOT (${CONDICION_CATEGORIA_ADULTA})`
      : '';
    const result = await pool.query(
      `
      SELECT id, nombre
      FROM categorias
      ${filtroAdultos}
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
