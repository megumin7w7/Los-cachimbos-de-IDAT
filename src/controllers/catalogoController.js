import { catalogoRepository } from '../repositories/catalogoRepository.js';

export const catalogoController = {
  async listarCategorias(_req, res) {
    const categorias = await catalogoRepository.listarCategorias();
    res.json({ datos: categorias });
  },

  async listarAutores(_req, res) {
    const autores = await catalogoRepository.listarAutores();
    res.json({ datos: autores });
  },
};
