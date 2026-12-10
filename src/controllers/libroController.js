import { libroService } from '../services/libroService.js';

export const libroController = {
  async listar(req, res) {
    const { libros, total, pagina, limite } = await libroService.listar(req.query);
    res.json({
      datos: libros,
      paginacion: { total, pagina, limite, paginas: Math.ceil(total / limite) },
    });
  },

  async obtenerPorId(req, res) {
    const libro = await libroService.obtenerPorId(req.params.id);
    res.json({ datos: libro });
  },

  async crear(req, res) {
    const libro = await libroService.crear(req.body);
    res.status(201).json({ datos: libro });
  },

  async actualizar(req, res) {
    const libro = await libroService.actualizar(req.params.id, req.body);
    res.json({ datos: libro });
  },

  async eliminar(req, res) {
    await libroService.eliminar(req.params.id);
    res.status(204).send();
  },
};
