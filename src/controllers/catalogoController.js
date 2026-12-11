import { catalogoRepository } from '../repositories/catalogoRepository.js';
import { solicitaExcluirAdultos } from '../utils/categorias.js';

export const catalogoController = {
  async listarCategorias(req, res) {
    const categorias = await catalogoRepository.listarCategorias({
      excluirAdultos: solicitaExcluirAdultos(req.query.excluirAdultos),
    });
    res.json({ datos: categorias });
  },

  async listarAutores(_req, res) {
    const autores = await catalogoRepository.listarAutores();
    res.json({ datos: autores });
  },
};
