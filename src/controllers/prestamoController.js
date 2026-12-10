import { prestamoService } from '../services/prestamoService.js';

export const prestamoController = {
  async listar(req, res) {
    const esAdmin = req.usuario.rol === 'admin';
    const prestamos = await prestamoService.listar(req.usuario.id, esAdmin);
    res.json({ datos: prestamos });
  },

  async historial(req, res) {
    const esAdmin = req.usuario.rol === 'admin';
    const historial = await prestamoService.historial(req.usuario.id, esAdmin);
    res.json({ datos: historial });
  },

  async devolver(req, res) {
    const esAdmin = req.usuario.rol === 'admin';
    const prestamo = await prestamoService.devolver(req.params.id, req.usuario.id, esAdmin);
    res.json({ datos: prestamo });
  },
};
