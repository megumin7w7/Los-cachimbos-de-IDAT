import { authService } from '../services/authService.js';
import { env } from '../config/env.js';

export const authController = {
  googleConfig(_req, res) {
    res.json({
      datos: {
        configurada: Boolean(env.GOOGLE_CLIENT_ID),
        clientId: env.GOOGLE_CLIENT_ID || null,
      },
    });
  },

  async iniciarSesionGoogle(req, res) {
    const resultado = await authService.iniciarSesionGoogle(req.body.credential);
    res.json({ datos: resultado });
  },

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
