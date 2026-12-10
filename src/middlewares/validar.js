import { AppError } from '../utils/AppError.js';

/**
 * Middleware de validación con zod.
 * Valida body, query y params según el esquema proporcionado.
 * @param {Object} schema - Esquema de zod con keys: body, query, params (opcionales)
 */
export function validar(schema) {
  return (req, res, next) => {
    const datosAValidar = {
      body: req.body ?? {},
      query: req.query ?? {},
      params: req.params ?? {},
    };

    const resultado = schema.safeParse(datosAValidar);

    if (!resultado.success) {
      const detalles = resultado.error.errors.map((e) => ({
        campo: e.path.join('.'),
        mensaje: e.message,
      }));
      throw new AppError('Error de validación', 400, { detalles });
    }

    // Asignar los datos parseados (con valores por defecto y coerción de tipos)
    if (resultado.data.body !== undefined) req.body = resultado.data.body;
    if (resultado.data.query !== undefined) req.query = resultado.data.query;
    if (resultado.data.params !== undefined) req.params = resultado.data.params;

    next();
  };
}
