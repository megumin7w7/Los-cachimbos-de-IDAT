import { Router } from 'express';
import { authController } from '../controllers/authController.js';
import { validar } from '../middlewares/validar.js';
import { autenticar } from '../middlewares/autenticar.js';
import { authLoginSchema, authRegistroSchema } from '../schemas/authSchema.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.post('/registro', validar(authRegistroSchema), asyncHandler(authController.registro));
router.post('/login', validar(authLoginSchema), asyncHandler(authController.login));
router.get('/me', autenticar, asyncHandler(authController.me));

export default router;
