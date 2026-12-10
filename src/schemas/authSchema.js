import { z } from 'zod';

export const authRegistroSchema = z.object({
  body: z.object({
    nombre: z.string().min(1, 'Nombre es obligatorio').max(200),
    email: z.string().email('Email inválido').max(255),
    password: z.string().min(6, 'Contraseña debe tener al menos 6 caracteres'),
    rol: z.enum(['admin', 'usuario']).optional(),
  }),
});

export const authLoginSchema = z.object({
  body: z.object({
    email: z.string().email('Email inválido'),
    password: z.string().min(1, 'Contraseña es obligatoria'),
  }),
});

export const authGoogleSchema = z.object({
  body: z.object({
    credential: z.string().min(1, 'Credencial de Google es obligatoria').max(8192),
  }),
});

export const reservaCrearSchema = z.object({
  body: z.object({
    libro_id: z.string().uuid('ID de libro inválido'),
  }),
});

export const reservaIdSchema = z.object({
  params: z.object({
    id: z.string().uuid('ID de reserva inválido'),
  }),
});

export const prestamoDevolverSchema = z.object({
  params: z.object({
    id: z.string().uuid('ID de préstamo inválido'),
  }),
});

export const libroIdSchema = z.object({
  params: z.object({
    id: z.string().uuid('ID de libro inválido'),
  }),
});

export const usuarioIdSchema = z.object({
  params: z.object({
    id: z.string().uuid('ID de usuario inválido'),
  }),
});
