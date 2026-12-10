import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import passport from 'passport'; // <-- FALTABA
import jwt from 'jsonwebtoken';   // <-- FALTABA

import { requestId } from './middlewares/requestId.js';
import { notFound } from './middlewares/notFound.js';
import { errorHandler } from './middlewares/errorHandler.js';
import { env } from './config/env.js';
import librosRoutes from './routes/libros.js';
import usuariosRoutes from './routes/usuarios.js';
import reservasRoutes from './routes/reservas.js';
import prestamosRoutes from './routes/prestamos.js';
import authRoutes from './routes/auth.js';
import catalogosRoutes from './routes/catalogos.js';
import reportesRoutes from './routes/reportes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, '..', 'public');

export function createApp() {
  const app = express();

  // --- Rutas públicas (antes de los middlewares) ---
  app.get('/api/health', (_req, res) => {
    res.json({ estado: 'ok', servicio: 'biblioteca-digital' });
  });

  // --- Middlewares de seguridad y entorno ---
  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGIN }));
  app.use(express.json({ limit: '5mb' }));
  app.use(requestId);
  
  // --- Inicializar Passport (NUEVO) ---
  app.use(passport.initialize());

  // --- API ---
  app.use('/api/auth', authRoutes);
  app.use('/api/libros', librosRoutes);
  app.use('/api/usuarios', usuariosRoutes);
  app.use('/api/reservas', reservasRoutes);
  app.use('/api/prestamos', prestamosRoutes);
  app.use('/api/reportes', reportesRoutes);
  app.use('/api', catalogosRoutes);

  // --- Rutas de Google OAuth (MOVIDAS ADENTRO DE createApp) ---
  app.get('/api/auth/google', passport.authenticate('google', { scope: ['profile', 'email'] }));
  app.get('/api/auth/google/callback', 
    passport.authenticate('google', { failureRedirect: '/api/auth/me' }),
    (req, res) => {
      const token = jwt.sign(
        { id: req.user.id, email: req.user.email, rol: req.user.rol },
        env.JWT_SECRET,
        { expiresIn: '7d' }
      );
      res.json({ token, usuario: req.user });
    }
  );

  // --- Frontend estático ---
  app.use(express.static(PUBLIC_DIR, { extensions: ['html'] }));

  // --- Middleware 404 ---
  app.use(notFound);

  // --- Middleware de errores ---
  app.use(errorHandler);

  return app;
}
