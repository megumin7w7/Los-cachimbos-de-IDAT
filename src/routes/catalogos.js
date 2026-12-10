import { Router } from 'express';
import { catalogoController } from '../controllers/catalogoController.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.get('/categorias', asyncHandler(catalogoController.listarCategorias));
router.get('/autores', asyncHandler(catalogoController.listarAutores));

export default router;
