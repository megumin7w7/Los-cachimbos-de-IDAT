import { z } from 'zod';

export const libroCrearSchema = z.object({
  body: z.object({
    isbn: z.string().min(1, 'ISBN es obligatorio').max(50),
    titulo: z.string().min(1, 'Título es obligatorio').max(300),
    autor_id: z.string().uuid('ID de autor inválido'),
    categoria_id: z.string().uuid('ID de categoría inválido'),
    anio_publicacion: z.number().int().optional(),
    editorial: z.string().max(200).optional(),
    descripcion: z.string().optional(),
    portada_url: z.string().url('URL de portada inválida').optional().or(z.literal('')),
    copias_totales: z.number().int().min(1, 'Debe haber al menos 1 copia'),
    copias_disponibles: z.number().int().min(0).optional(),
  }),
});

export const libroActualizarSchema = z.object({
  params: z.object({
    id: z.string().uuid('ID de libro inválido'),
  }),
  body: z.object({
    isbn: z.string().min(1).max(50).optional(),
    titulo: z.string().min(1).max(300).optional(),
    autor_id: z.string().uuid().optional(),
    categoria_id: z.string().uuid().optional(),
    anio_publicacion: z.number().int().optional(),
    editorial: z.string().max(200).optional(),
    descripcion: z.string().optional(),
    portada_url: z.string().url().optional().or(z.literal('')),
    copias_totales: z.number().int().min(1).optional(),
    copias_disponibles: z.number().int().min(0).optional(),
    activo: z.boolean().optional(),
  }),
});

export const libroObtenerSchema = z.object({
  params: z.object({
    id: z.string().uuid('ID de libro inválido'),
  }),
});

export const libroListarSchema = z.object({
  query: z.object({
    q: z.string().optional(),
    categoria: z.string().optional(),
    disponible: z.enum(['true', 'false']).optional(),
    pagina: z.string().regex(/^\d+$/).optional().transform((v) => (v ? parseInt(v, 10) : 1)),
    limite: z.string().regex(/^\d+$/).optional().transform((v) => (v ? parseInt(v, 10) : 10)),
    orden: z.string().optional(),
    excluirAdultos: z.enum(['true', 'false']).optional(),
  }),
});
