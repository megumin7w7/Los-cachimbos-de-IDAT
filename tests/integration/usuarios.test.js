import request from 'supertest';
import { app, iniciarSesion, bearer } from '../helpers/api.js';
import { reiniciarBaseDeDatos } from '../helpers/baseDatos.js';
import { pool } from '../../src/db/pool.js';

let tokenAdmin;
let tokenUsuario;
let usuarioId;

beforeEach(async () => {
  await reiniciarBaseDeDatos();
  tokenAdmin = await iniciarSesion('admin@biblioteca.com', 'Admin123!');
  tokenUsuario = await iniciarSesion('usuario1@biblioteca.com', 'Usuario123!');
  const me = await request(app)
    .get('/api/auth/me')
    .set('Authorization', bearer(tokenUsuario));
  usuarioId = me.body.datos.id;
});

afterAll(async () => {
  await pool.end();
});

describe('listado y consulta de usuarios', () => {
  test('el admin lista usuarios sin hashes de contraseña', async () => {
    const respuesta = await request(app)
      .get('/api/usuarios')
      .set('Authorization', bearer(tokenAdmin));
    expect(respuesta.status).toBe(200);
    expect(respuesta.body.datos).toHaveLength(5);
    expect(respuesta.body.datos[0].password_hash).toBeUndefined();
  });

  test('un usuario normal no puede listar usuarios', async () => {
    expect(
      (
        await request(app)
          .get('/api/usuarios')
          .set('Authorization', bearer(tokenUsuario))
      ).status
    ).toBe(403);
    expect((await request(app).get('/api/usuarios')).status).toBe(401);
  });

  test('permite consultar el propio perfil y bloquea el de otros', async () => {
    const propio = await request(app)
      .get(`/api/usuarios/${usuarioId}`)
      .set('Authorization', bearer(tokenUsuario));
    expect(propio.status).toBe(200);
    expect(propio.body.datos.email).toBe('usuario1@biblioteca.com');

    const otro = await request(app)
      .get('/api/usuarios/00000000-0000-4000-8000-000000000001')
      .set('Authorization', bearer(tokenUsuario));
    expect(otro.status).toBe(403);

    const adminVeOtro = await request(app)
      .get(`/api/usuarios/${usuarioId}`)
      .set('Authorization', bearer(tokenAdmin));
    expect(adminVeOtro.status).toBe(200);

    const inexistente = await request(app)
      .get('/api/usuarios/00000000-0000-4000-8000-000000000000')
      .set('Authorization', bearer(tokenAdmin));
    expect(inexistente.status).toBe(404);

    const invalido = await request(app)
      .get('/api/usuarios/no-es-uuid')
      .set('Authorization', bearer(tokenAdmin));
    expect(invalido.status).toBe(400);
  });
});

describe('CRUD de usuarios', () => {
  test('el admin crea un usuario que puede iniciar sesión', async () => {
    const creado = await request(app)
      .post('/api/usuarios')
      .set('Authorization', bearer(tokenAdmin))
      .send({
        nombre: 'Cuenta Nueva',
        email: 'cuenta.nueva@biblioteca.test',
        password: 'Clave123!',
        rol: 'usuario',
      });
    expect(creado.status).toBe(201);
    expect(creado.body.datos.password_hash).toBeUndefined();

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'cuenta.nueva@biblioteca.test', password: 'Clave123!' });
    expect(login.status).toBe(200);
  });

  test('rechaza duplicados, validación y permisos de creación', async () => {
    const duplicado = await request(app)
      .post('/api/usuarios')
      .set('Authorization', bearer(tokenAdmin))
      .send({
        nombre: 'Repetido',
        email: 'usuario1@biblioteca.com',
        password: 'Clave123!',
      });
    expect(duplicado.status).toBe(409);

    const invalido = await request(app)
      .post('/api/usuarios')
      .set('Authorization', bearer(tokenAdmin))
      .send({ nombre: '', email: 'mal', password: '1' });
    expect(invalido.status).toBe(400);

    const usuario = await request(app)
      .post('/api/usuarios')
      .set('Authorization', bearer(tokenUsuario))
      .send({
        nombre: 'Sin permiso',
        email: 'sin.permiso@biblioteca.test',
        password: 'Clave123!',
      });
    expect(usuario.status).toBe(403);
  });

  test('un usuario edita su perfil pero no puede cambiarse rol ni desactivarse', async () => {
    const respuesta = await request(app)
      .put(`/api/usuarios/${usuarioId}`)
      .set('Authorization', bearer(tokenUsuario))
      .send({ nombre: 'Nombre Propio', rol: 'admin', activo: false });
    expect(respuesta.status).toBe(200);
    expect(respuesta.body.datos.nombre).toBe('Nombre Propio');
    expect(respuesta.body.datos.rol).toBe('usuario');
    expect(respuesta.body.datos.activo).toBe(true);
  });

  test('el admin cambia rol, estado y contraseña de otro usuario', async () => {
    const actualizado = await request(app)
      .put(`/api/usuarios/${usuarioId}`)
      .set('Authorization', bearer(tokenAdmin))
      .send({ rol: 'admin', activo: false, password: 'NuevaClave123!' });
    expect(actualizado.status).toBe(200);
    expect(actualizado.body.datos.rol).toBe('admin');
    expect(actualizado.body.datos.activo).toBe(false);

    const loginViejo = await request(app)
      .post('/api/auth/login')
      .send({ email: 'usuario1@biblioteca.com', password: 'Usuario123!' });
    expect(loginViejo.status).toBe(401);
  });

  test('rechaza email duplicado y actualizaciones inválidas', async () => {
    const duplicado = await request(app)
      .put(`/api/usuarios/${usuarioId}`)
      .set('Authorization', bearer(tokenUsuario))
      .send({ email: 'usuario2@biblioteca.com' });
    expect(duplicado.status).toBe(409);

    const invalido = await request(app)
      .put(`/api/usuarios/${usuarioId}`)
      .set('Authorization', bearer(tokenUsuario))
      .send({ email: 'no-es-email' });
    expect(invalido.status).toBe(400);

    const inexistente = await request(app)
      .put('/api/usuarios/00000000-0000-4000-8000-000000000000')
      .set('Authorization', bearer(tokenAdmin))
      .send({ nombre: 'Nadie' });
    expect(inexistente.status).toBe(404);
  });

  test('el admin desactiva una cuenta y deja de poder iniciar sesión', async () => {
    const eliminado = await request(app)
      .delete(`/api/usuarios/${usuarioId}`)
      .set('Authorization', bearer(tokenAdmin));
    expect(eliminado.status).toBe(204);

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'usuario1@biblioteca.com', password: 'Usuario123!' });
    expect(login.status).toBe(401);

    const usuario = await request(app)
      .delete(`/api/usuarios/${usuarioId}`)
      .set('Authorization', bearer(tokenUsuario));
    expect(usuario.status).toBe(403);

    const inexistente = await request(app)
      .delete('/api/usuarios/00000000-0000-4000-8000-000000000000')
      .set('Authorization', bearer(tokenAdmin));
    expect(inexistente.status).toBe(404);
  });
});
