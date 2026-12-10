import request from 'supertest';
import jwt from 'jsonwebtoken';
import { app } from '../helpers/api.js';
import { reiniciarBaseDeDatos } from '../helpers/baseDatos.js';
import { pool } from '../../src/db/pool.js';
import { env } from '../../src/config/env.js';

beforeEach(async () => {
  await reiniciarBaseDeDatos();
});

afterAll(async () => {
  await pool.end();
});

describe('salud y rutas básicas', () => {
  test('GET /api/health responde ok', async () => {
    const respuesta = await request(app).get('/api/health');
    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual({ estado: 'ok', servicio: 'biblioteca-digital' });
  });

  test('una ruta inexistente devuelve el formato de error con requestId', async () => {
    const respuesta = await request(app).get('/api/no-existe');
    expect(respuesta.status).toBe(404);
    expect(respuesta.body.error.codigo).toBe('ERROR_404');
    expect(respuesta.body.error.requestId).toMatch(/^req_/);
    expect(respuesta.headers['x-request-id']).toBe(respuesta.body.error.requestId);
  });

  test('un JSON mal formado devuelve 400', async () => {
    const respuesta = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email":');
    expect(respuesta.status).toBe(400);
    expect(respuesta.body.error.mensaje).toBe('El cuerpo de la petición no es válido');
  });
});

describe('registro', () => {
  test('crea un usuario normal y devuelve token', async () => {
    const respuesta = await request(app).post('/api/auth/registro').send({
      nombre: 'Nueva Persona',
      email: 'nueva@biblioteca.test',
      password: 'Clave123!',
      rol: 'admin',
    });
    expect(respuesta.status).toBe(201);
    expect(respuesta.body.datos.token).toEqual(expect.any(String));
    expect(respuesta.body.datos.usuario.email).toBe('nueva@biblioteca.test');
    expect(respuesta.body.datos.usuario.rol).toBe('usuario');
    expect(respuesta.body.datos.usuario.password_hash).toBeUndefined();
  });

  test('rechaza email duplicado y datos inválidos', async () => {
    const duplicado = await request(app).post('/api/auth/registro').send({
      nombre: 'Otra Persona',
      email: 'usuario1@biblioteca.com',
      password: 'Clave123!',
    });
    expect(duplicado.status).toBe(409);

    const invalido = await request(app).post('/api/auth/registro').send({
      nombre: '',
      email: 'no-es-email',
      password: '123',
    });
    expect(invalido.status).toBe(400);
    expect(invalido.body.error.detalles.detalles.length).toBeGreaterThan(0);
  });
});

describe('inicio de sesión', () => {
  test('admin y usuario pueden iniciar sesión', async () => {
    const admin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@biblioteca.com', password: 'Admin123!' });
    expect(admin.status).toBe(200);
    expect(admin.body.datos.usuario.rol).toBe('admin');
    expect(admin.body.datos.token).toEqual(expect.any(String));

    const usuario = await request(app)
      .post('/api/auth/login')
      .send({ email: 'usuario1@biblioteca.com', password: 'Usuario123!' });
    expect(usuario.status).toBe(200);
    expect(usuario.body.datos.usuario.rol).toBe('usuario');
  });

  test('rechaza contraseña incorrecta y correo inexistente', async () => {
    const malaClave = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@biblioteca.com', password: 'incorrecta' });
    expect(malaClave.status).toBe(401);

    const sinUsuario = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nadie@biblioteca.test', password: 'Clave123!' });
    expect(sinUsuario.status).toBe(401);
  });

  test('rechaza un usuario desactivado', async () => {
    await pool.query("UPDATE usuarios SET activo = false WHERE email = 'usuario2@biblioteca.com'");
    const respuesta = await request(app)
      .post('/api/auth/login')
      .send({ email: 'usuario2@biblioteca.com', password: 'Usuario123!' });
    expect(respuesta.status).toBe(401);
    expect(respuesta.body.error.mensaje).toBe('Usuario inactivo');
  });

  test('valida el cuerpo del login', async () => {
    const respuesta = await request(app)
      .post('/api/auth/login')
      .send({ email: 'sin-arroba', password: '' });
    expect(respuesta.status).toBe(400);
  });
});

describe('GET /api/auth/me', () => {
  test('devuelve el usuario autenticado', async () => {
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'usuario1@biblioteca.com', password: 'Usuario123!' });
    const respuesta = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${login.body.datos.token}`);
    expect(respuesta.status).toBe(200);
    expect(respuesta.body.datos.email).toBe('usuario1@biblioteca.com');
  });

  test('rechaza peticiones sin token, con token inválido y expirado', async () => {
    expect((await request(app).get('/api/auth/me')).status).toBe(401);

    expect(
      (
        await request(app)
          .get('/api/auth/me')
          .set('Authorization', 'Bearer token-invalido')
      ).status
    ).toBe(401);

    const expirado = jwt.sign({ id: 'x', rol: 'usuario' }, env.JWT_SECRET, { expiresIn: -10 });
    const respuesta = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${expirado}`);
    expect(respuesta.status).toBe(401);
    expect(respuesta.body.error.mensaje).toBe('Token expirado');
  });
});
