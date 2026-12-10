import { Router } from 'express';
import { prestamoController } from '../controllers/prestamoController.js';
import { validar } from '../middlewares/validar.js';
import { autenticar } from '../middlewares/autenticar.js';
import { prestamoDevolverSchema } from '../schemas/authSchema.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.use(autenticar);

// GET /api/prestamos - Préstamos activos (usuario o admin)
router.get('/', asyncHandler(prestamoController.listar));

// GET /api/prestamos/historial - Historial de préstamos (usuario o admin)
router.get('/historial', asyncHandler(prestamoController.historial));

// POST /api/prestamos/:id/devolver - Devolver un préstamo
router.post(
  '/:id/devolver',
  validar(prestamoDevolverSchema),
  asyncHandler(prestamoController.devolver)
);

export default router;
