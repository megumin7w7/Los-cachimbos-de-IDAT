import express, { Router } from 'express';
import { libroController } from '../controllers/libroController.js';
import { importacionController } from '../controllers/importacionController.js';
import { validar } from '../middlewares/validar.js';
import { autenticar } from '../middlewares/autenticar.js';
import { autorizar } from '../middlewares/autorizar.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  libroCrearSchema,
  libroActualizarSchema,
  libroObtenerSchema,
  libroListarSchema,
} from '../schemas/libroSchema.js';

const router = Router();

// GET /api/libros - Listar con búsqueda, paginación y orden (público)
router.get('/', validar(libroListarSchema), asyncHandler(libroController.listar));

// POST /api/libros/importar - Importar CSV (solo admin, máximo 5 MB)
// Debe declararse antes de /:id para que "importar" no se interprete como un ID.
router.post(
  '/importar',
  autenticar,
  autorizar('admin'),
  express.text({ type: ['text/csv', 'text/plain'], limit: '5mb' }),
  asyncHandler(importacionController.importar)
);

// GET /api/libros/:id - Obtener un libro (público)
router.get('/:id', validar(libroObtenerSchema), asyncHandler(libroController.obtenerPorId));

// POST /api/libros - Crear libro (solo admin)
router.post(
  '/',
  autenticar,
  autorizar('admin'),
  validar(libroCrearSchema),
  asyncHandler(libroController.crear)
);

// PUT /api/libros/:id - Actualizar libro (solo admin)
router.put(
  '/:id',
  autenticar,
  autorizar('admin'),
  validar(libroActualizarSchema),
  asyncHandler(libroController.actualizar)
);

// DELETE /api/libros/:id - Eliminar lógicamente (solo admin)
router.delete(
  '/:id',
  autenticar,
  autorizar('admin'),
  validar(libroObtenerSchema),
  asyncHandler(libroController.eliminar)
);

export default router;
