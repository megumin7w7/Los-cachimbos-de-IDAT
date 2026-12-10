import { usuarioService } from '../services/usuarioService.js';

export const usuarioController = {
  async listar(req, res) {
    const usuarios = await usuarioService.listar();
    res.json({ datos: usuarios });
  },

  async obtenerPorId(req, res) {
    const usuario = await usuarioService.obtenerPorId(req.params.id);
    res.json({ datos: usuario });
  },

  async crear(req, res) {
    const usuario = await usuarioService.crear(req.body);
    res.status(201).json({ datos: usuario });
  },

  async actualizar(req, res) {
    const esAdmin = req.usuario && req.usuario.rol === 'admin';
    const usuarioSolicitanteId = req.usuario ? req.usuario.id : null;
    const usuario = await usuarioService.actualizar(
      req.params.id,
      req.body,
      usuarioSolicitanteId,
      esAdmin
    );
    res.json({ datos: usuario });
  },

  async eliminar(req, res) {
    await usuarioService.eliminar(req.params.id);
    res.status(204).send();
  },
};
