import { Router } from 'express';
import { authController } from '../controllers/authController.js';
import { validar } from '../middlewares/validar.js';
import { autenticar } from '../middlewares/autenticar.js';
import { authGoogleSchema, authLoginSchema, authRegistroSchema } from '../schemas/authSchema.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.get('/google/config', authController.googleConfig);
router.post(
  '/google',
  validar(authGoogleSchema),
  asyncHandler(authController.iniciarSesionGoogle)
);
router.post('/registro', validar(authRegistroSchema), asyncHandler(authController.registro));
router.post('/login', validar(authLoginSchema), asyncHandler(authController.login));
router.get('/me', autenticar, asyncHandler(authController.me));

export default router;
