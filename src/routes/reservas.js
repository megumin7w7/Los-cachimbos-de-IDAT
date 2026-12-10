import { Router } from 'express';
import { reservaController } from '../controllers/reservaController.js';
import { validar } from '../middlewares/validar.js';
import { autenticar } from '../middlewares/autenticar.js';
import { reservaCrearSchema, reservaIdSchema } from '../schemas/authSchema.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.use(autenticar);

// POST /api/reservas - Reservar un libro
router.post('/', validar(reservaCrearSchema), asyncHandler(reservaController.reservar));

// GET /api/reservas - Listar reservas (usuario ve las suyas; admin ve todas)
router.get('/', asyncHandler(reservaController.listar));

// GET /api/reservas/mis - Listar mis reservas
router.get('/mis', asyncHandler(reservaController.listarMisReservas));

// DELETE /api/reservas/:id - Cancelar una reserva
router.delete('/:id', validar(reservaIdSchema), asyncHandler(reservaController.cancelar));

// POST /api/reservas/:id/retirar - Retirar un libro reservado
router.post('/:id/retirar', validar(reservaIdSchema), asyncHandler(reservaController.retirar));

export default router;
