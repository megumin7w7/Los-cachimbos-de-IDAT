import { z } from 'zod';

export const usuarioRegistroSchema = z.object({
  body: z.object({
    nombre: z.string().min(1, 'Nombre es obligatorio').max(200),
    email: z.string().email('Email inválido').max(255),
    password: z.string().min(6, 'Contraseña debe tener al menos 6 caracteres'),
    rol: z.enum(['admin', 'usuario']).default('usuario'),
  }),
});

export const usuarioActualizarSchema = z.object({
  params: z.object({
    id: z.string().uuid('ID de usuario inválido'),
  }),
  body: z.object({
    nombre: z.string().min(1).max(200).optional(),
    email: z.string().email().max(255).optional(),
    password: z.string().min(6).optional(),
    rol: z.enum(['admin', 'usuario']).optional(),
    activo: z.boolean().optional(),
  }),
});

export const usuarioObtenerSchema = z.object({
  params: z.object({
    id: z.string().uuid('ID de usuario inválido'),
  }),
});
