import { Router } from 'express';
import { usuarioController } from '../controllers/usuarioController.js';
import { validar } from '../middlewares/validar.js';
import { autenticar } from '../middlewares/autenticar.js';
import { autorizar, propioOAdmin } from '../middlewares/autorizar.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  usuarioRegistroSchema,
  usuarioActualizarSchema,
  usuarioObtenerSchema,
} from '../schemas/usuarioSchema.js';

const router = Router();

router.use(autenticar);

// GET /api/usuarios - Listar usuarios (solo admin)
router.get('/', autorizar('admin'), asyncHandler(usuarioController.listar));

// GET /api/usuarios/:id - Obtener un usuario (admin o el propio usuario)
router.get(
  '/:id',
  validar(usuarioObtenerSchema),
  propioOAdmin('id'),
  asyncHandler(usuarioController.obtenerPorId)
);

// POST /api/usuarios - Crear usuario (solo admin)
router.post(
  '/',
  autorizar('admin'),
  validar(usuarioRegistroSchema),
  asyncHandler(usuarioController.crear)
);

// PUT /api/usuarios/:id - Actualizar usuario (admin o el propio usuario)
router.put(
  '/:id',
  validar(usuarioActualizarSchema),
  propioOAdmin('id'),
  asyncHandler(usuarioController.actualizar)
);

// DELETE /api/usuarios/:id - Eliminar lógicamente (solo admin)
router.delete(
  '/:id',
  autorizar('admin'),
  validar(usuarioObtenerSchema),
  asyncHandler(usuarioController.eliminar)
);

export default router;
