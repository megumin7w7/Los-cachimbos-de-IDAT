import { reservaService } from '../services/reservaService.js';

export const reservaController = {
  async reservar(req, res) {
    const reserva = await reservaService.reservar(req.usuario.id, req.body.libro_id);
    res.status(201).json({ datos: reserva });
  },

  async listar(req, res) {
    const esAdmin = req.usuario.rol === 'admin';
    const reservas = esAdmin
      ? await reservaService.listarTodas()
      : await reservaService.listarMisReservas(req.usuario.id);
    res.json({ datos: reservas });
  },

  async listarMisReservas(req, res) {
    const reservas = await reservaService.listarMisReservas(req.usuario.id);
    res.json({ datos: reservas });
  },

  async cancelar(req, res) {
    const esAdmin = req.usuario.rol === 'admin';
    const resultado = await reservaService.cancelar(req.params.id, req.usuario.id, esAdmin);
    res.json({ datos: resultado });
  },

  async retirar(req, res) {
    const esAdmin = req.usuario.rol === 'admin';
    const resultado = await reservaService.retirar(req.params.id, req.usuario.id, esAdmin);
    res.json({ datos: resultado });
  },
};
