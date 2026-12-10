import { jest } from '@jest/globals';
import jwt from 'jsonwebtoken';
import { autenticar } from '../../src/middlewares/autenticar.js';
import { autorizar, propioOAdmin } from '../../src/middlewares/autorizar.js';
import { validar } from '../../src/middlewares/validar.js';
import { errorHandler } from '../../src/middlewares/errorHandler.js';
import { notFound } from '../../src/middlewares/notFound.js';
import { requestId } from '../../src/middlewares/requestId.js';
import { asyncHandler } from '../../src/utils/asyncHandler.js';
import { AppError } from '../../src/utils/AppError.js';
import { env } from '../../src/config/env.js';
import { z } from 'zod';

const USUARIO_ID = '11111111-1111-4111-8111-111111111111';
const OTRO_ID = '22222222-2222-4222-8222-222222222222';

function respuestaSimulada() {
  const res = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
    setHeader: jest.fn(),
  };
  return res;
}

describe('middleware autenticar', () => {
  test('rechaza peticiones sin cabecera Bearer', () => {
    const next = jest.fn();
    autenticar({ headers: {} }, {}, next);
    expect(next.mock.calls[0][0]).toBeInstanceOf(AppError);
    expect(next.mock.calls[0][0].codigoEstado).toBe(401);
  });

  test('rechaza Bearer sin token y esquemas distintos', () => {
    const next = jest.fn();
    autenticar({ headers: { authorization: 'Bearer ' } }, {}, next);
    expect(next.mock.calls[0][0].message).toBe('Token no válido');
    const next2 = jest.fn();
    autenticar({ headers: { authorization: 'Basic abc' } }, {}, next2);
    expect(next2.mock.calls[0][0].codigoEstado).toBe(401);
  });

  test('acepta un token válido y adjunta el usuario', () => {
    const token = jwt.sign({ id: USUARIO_ID, email: 'a@b.com', rol: 'admin' }, env.JWT_SECRET, {
      expiresIn: '1h',
    });
    const req = { headers: { authorization: `Bearer ${token}` } };
    const next = jest.fn();
    autenticar(req, {}, next);
    expect(next).toHaveBeenCalledWith();
    expect(req.usuario).toEqual({ id: USUARIO_ID, email: 'a@b.com', rol: 'admin' });
  });

  test('distingue token inválido y token expirado', () => {
    const next = jest.fn();
    autenticar(
      { headers: { authorization: `Bearer ${jwt.sign({ id: 'x' }, 'otro-secreto')}` } },
      {},
      next
    );
    expect(next.mock.calls[0][0].message).toBe('Token no válido');

    const expirado = jwt.sign({ id: USUARIO_ID }, env.JWT_SECRET, { expiresIn: -10 });
    const next2 = jest.fn();
    autenticar({ headers: { authorization: `Bearer ${expirado}` } }, {}, next2);
    expect(next2.mock.calls[0][0].message).toBe('Token expirado');
  });
});

describe('middlewares de autorización', () => {
  test('autorizar exige usuario y rol permitido', () => {
    const next = jest.fn();
    autorizar('admin')({}, {}, next);
    expect(next.mock.calls[0][0].codigoEstado).toBe(401);

    const next2 = jest.fn();
    autorizar('admin')({ usuario: { rol: 'usuario' } }, {}, next2);
    expect(next2.mock.calls[0][0].codigoEstado).toBe(403);

    const next3 = jest.fn();
    autorizar('admin', 'usuario')({ usuario: { rol: 'usuario' } }, {}, next3);
    expect(next3).toHaveBeenCalledWith();
  });

  test('propioOAdmin permite al propio usuario o a un admin', () => {
    const next = jest.fn();
    propioOAdmin('id')({ usuario: { id: USUARIO_ID, rol: 'usuario' }, params: { id: USUARIO_ID } }, {}, next);
    expect(next).toHaveBeenCalledWith();

    const next2 = jest.fn();
    propioOAdmin('id')({ usuario: { id: USUARIO_ID, rol: 'usuario' }, params: { id: OTRO_ID } }, {}, next2);
    expect(next2.mock.calls[0][0].codigoEstado).toBe(403);

    const next3 = jest.fn();
    propioOAdmin('id')({ usuario: { id: OTRO_ID, rol: 'admin' }, params: { id: USUARIO_ID } }, {}, next3);
    expect(next3).toHaveBeenCalledWith();

    const next4 = jest.fn();
    propioOAdmin()({}, {}, next4);
    expect(next4.mock.calls[0][0].codigoEstado).toBe(401);
  });
});

describe('middleware validar', () => {
  const schema = z.object({
    body: z.object({ nombre: z.string().min(2) }),
    query: z.object({ pagina: z.coerce.number().int().positive().default(1) }).optional(),
  });

  test('reemplaza body y query con los datos parseados', () => {
    const req = { body: { nombre: 'Ana' }, query: { pagina: '2' }, params: {} };
    const next = jest.fn();
    validar(schema)(req, {}, next);
    expect(next).toHaveBeenCalledWith();
    expect(req.query.pagina).toBe(2);
    expect(req.body).toEqual({ nombre: 'Ana' });
  });

  test('devuelve 400 con el detalle de zod', () => {
    let capturado;
    try {
      validar(schema)({ body: { nombre: 'A' }, query: {} }, {}, jest.fn());
    } catch (error) {
      capturado = error;
    }
    expect(capturado).toBeInstanceOf(AppError);
    expect(capturado.codigoEstado).toBe(400);
    expect(capturado.detalles.detalles[0].campo).toMatch(/body\.nombre/);
  });
});

describe('middleware errorHandler', () => {
  test('formatea AppError con detalles y requestId', () => {
    const res = respuestaSimulada();
    errorHandler(
      new AppError('Conflicto de negocio', 409, { campo: 'isbn' }),
      { requestId: 'req_1' },
      res,
      jest.fn()
    );
    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json.mock.calls[0][0]).toEqual({
      error: {
        codigo: 'ERROR_409',
        mensaje: 'Conflicto de negocio',
        detalles: { campo: 'isbn' },
        requestId: 'req_1',
      },
    });
  });

  test('traduce códigos de PostgreSQL', () => {
    const res = respuestaSimulada();
    errorHandler(
      { code: '23505', table: 'libros', column: 'isbn', message: 'duplicado' },
      {},
      res,
      jest.fn()
    );
    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json.mock.calls[0][0].error.detalles.codigoPostgreSQL).toBe('23505');
  });

  test('traduce cuerpo demasiado grande y JSON inválido', () => {
    const res = respuestaSimulada();
    errorHandler({ type: 'entity.too.large', status: 413 }, {}, res, jest.fn());
    expect(res.status).toHaveBeenCalledWith(413);

    const res2 = respuestaSimulada();
    errorHandler({ type: 'entity.parse.failed' }, {}, res2, jest.fn());
    expect(res2.status).toHaveBeenCalledWith(400);
    expect(res2.json.mock.calls[0][0].error.mensaje).toBe('El cuerpo de la petición no es válido');
  });

  test('oculta el mensaje de errores no operativos', () => {
    const res = respuestaSimulada();
    errorHandler(
      { message: 'detalle interno', codigoEstado: 500, esOperativo: false },
      {},
      res,
      jest.fn()
    );
    expect(res.json.mock.calls[0][0].error.mensaje).toBe('Error interno del servidor');
  });

  test('incluye stack solo en desarrollo', () => {
    const anterior = process.env.NODE_ENV;
    process.env.NODE_ENV = 'development';
    try {
      const res = respuestaSimulada();
      const error = new AppError('Fallo', 500);
      errorHandler(error, {}, res, jest.fn());
      expect(res.json.mock.calls[0][0].error.stack).toContain('Fallo');
    } finally {
      process.env.NODE_ENV = anterior;
    }
  });
});

describe('middlewares auxiliares', () => {
  test('requestId reutiliza o genera un identificador', () => {
    const res = respuestaSimulada();
    const req = { headers: { 'x-request-id': 'req_existente' } };
    const next = jest.fn();
    requestId(req, res, next);
    expect(req.requestId).toBe('req_existente');
    expect(res.setHeader).toHaveBeenCalledWith('X-Request-Id', 'req_existente');

    const req2 = { headers: {} };
    requestId(req2, respuestaSimulada(), jest.fn());
    expect(req2.requestId).toMatch(/^req_/);
  });

  test('notFound lanza un AppError 404 con la ruta', () => {
    expect(() => notFound({ method: 'GET', originalUrl: '/api/no-existe' })).toThrow(
      'Ruta no encontrada: GET /api/no-existe'
    );
  });

  test('asyncHandler resuelve y captura rechazos', async () => {
    const next = jest.fn();
    const ok = asyncHandler(async (_req, res) => res);
    await ok({}, { ok: true }, next);
    expect(next).not.toHaveBeenCalled();

    const error = new Error('boom');
    const falla = asyncHandler(async () => {
      throw error;
    });
    await falla({}, {}, next);
    expect(next).toHaveBeenCalledWith(error);
  });
});
