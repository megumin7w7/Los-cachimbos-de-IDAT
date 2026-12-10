import { Router } from 'express';
import { reporteController } from '../controllers/reporteController.js';
import { autenticar } from '../middlewares/autenticar.js';
import { autorizar } from '../middlewares/autorizar.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

// Todos los reportes son solo para administradores.
router.use(autenticar, autorizar('admin'));

router.get('/resumen', asyncHandler(reporteController.resumen));
router.get('/vencidos', asyncHandler(reporteController.vencidos));

export default router;
