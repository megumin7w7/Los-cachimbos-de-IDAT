import { authService } from '../services/authService.js';

export const authController = {
  async registro(req, res) {
    // El registro público siempre crea usuarios con rol "usuario".
    // Los administradores solo se crean desde el panel de administración.
    const { nombre, email, password } = req.body;
    const resultado = await authService.registro({ nombre, email, password, rol: 'usuario' });
    res.status(201).json({ datos: resultado });
  },

  async login(req, res) {
    const { email, password } = req.body;
    const resultado = await authService.login(email, password);
    res.json({ datos: resultado });
  },

  async me(req, res) {
    const usuario = await authService.obtenerUsuario(req.usuario.id);
    res.json({ datos: usuario });
  },
};
