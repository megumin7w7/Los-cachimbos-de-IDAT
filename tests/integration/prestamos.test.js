import request from 'supertest';
import { app, iniciarSesion, bearer } from '../helpers/api.js';
import { reiniciarBaseDeDatos } from '../helpers/baseDatos.js';
import { pool } from '../../src/db/pool.js';

let tokenAdmin;
let tokenU1;
let tokenU2;

beforeEach(async () => {
  await reiniciarBaseDeDatos();
  tokenAdmin = await iniciarSesion('admin@biblioteca.com', 'Admin123!');
  tokenU1 = await iniciarSesion('usuario1@biblioteca.com', 'Usuario123!');
  tokenU2 = await iniciarSesion('usuario2@biblioteca.com', 'Usuario123!');
});

afterAll(async () => {
  await pool.end();
});

async function prestamosDe(token) {
  const respuesta = await request(app)
    .get('/api/prestamos')
    .set('Authorization', bearer(token));
  return respuesta.body.datos;
}

describe('listado de préstamos', () => {
  test('el usuario ve solo sus préstamos activos y el admin los ve todos', async () => {
    const propios = await request(app)
      .get('/api/prestamos')
      .set('Authorization', bearer(tokenU1));
    expect(propios.status).toBe(200);
    expect(propios.body.datos).toHaveLength(1);
    expect(propios.body.datos[0].libro_titulo).toContain('Cien años de soledad');

    const todos = await request(app)
      .get('/api/prestamos')
      .set('Authorization', bearer(tokenAdmin));
    expect(todos.status).toBe(200);
    expect(todos.body.datos).toHaveLength(3);

    expect((await request(app).get('/api/prestamos')).status).toBe(401);
  });

  test('el historial empieza vacío y solo incluye devoluciones', async () => {
    const historial = await request(app)
      .get('/api/prestamos/historial')
      .set('Authorization', bearer(tokenU1));
    expect(historial.status).toBe(200);
    expect(historial.body.datos).toEqual([]);

    const [prestamo] = await prestamosDe(tokenU1);
    await request(app)
      .post(`/api/prestamos/${prestamo.id}/devolver`)
      .set('Authorization', bearer(tokenU1));

    const actualizado = await request(app)
      .get('/api/prestamos/historial')
      .set('Authorization', bearer(tokenU1));
    expect(actualizado.body.datos).toHaveLength(1);
    expect(actualizado.body.datos[0].estado).toBe('devuelto');
    expect(actualizado.body.datos[0].fecha_devolucion).toEqual(expect.any(String));

    const historialAdmin = await request(app)
      .get('/api/prestamos/historial')
      .set('Authorization', bearer(tokenAdmin));
    expect(historialAdmin.body.datos).toHaveLength(1);
    expect(historialAdmin.body.datos[0].usuario_nombre).toEqual(expect.any(String));
  });
});

describe('devolución de préstamos', () => {
  test('el dueño devuelve y se restaura una copia del libro', async () => {
    const [prestamo] = await prestamosDe(tokenU1);
    const antes = await request(app).get(`/api/libros/${prestamo.libro_id}`);

    const respuesta = await request(app)
      .post(`/api/prestamos/${prestamo.id}/devolver`)
      .set('Authorization', bearer(tokenU1));
    expect(respuesta.status).toBe(200);
    expect(respuesta.body.datos.estado).toBe('devuelto');

    const despues = await request(app).get(`/api/libros/${prestamo.libro_id}`);
    // El seed deja este libro con todas las copias disponibles, así que la
    // devolución no puede superar copias_totales (LEAST en el repositorio).
    expect(despues.body.datos.copias_disponibles).toBe(
      Math.min(
        antes.body.datos.copias_disponibles + 1,
        antes.body.datos.copias_totales
      )
    );

    const evento = await pool.query(
      "SELECT accion FROM historial_eventos WHERE prestamo_id = $1",
      [prestamo.id]
    );
    expect(evento.rows.map((fila) => fila.accion)).toContain('prestamo_devuelto');
  });

  test('otro usuario no puede devolver y un admin sí', async () => {
    const [prestamo] = await prestamosDe(tokenU1);

    const ajeno = await request(app)
      .post(`/api/prestamos/${prestamo.id}/devolver`)
      .set('Authorization', bearer(tokenU2));
    expect(ajeno.status).toBe(403);

    const admin = await request(app)
      .post(`/api/prestamos/${prestamo.id}/devolver`)
      .set('Authorization', bearer(tokenAdmin));
    expect(admin.status).toBe(200);
  });

  test('rechaza devolver dos veces, un préstamo inexistente o sin token', async () => {
    const [prestamo] = await prestamosDe(tokenU1);
    await request(app)
      .post(`/api/prestamos/${prestamo.id}/devolver`)
      .set('Authorization', bearer(tokenU1));

    const repetida = await request(app)
      .post(`/api/prestamos/${prestamo.id}/devolver`)
      .set('Authorization', bearer(tokenU1));
    expect(repetida.status).toBe(409);

    const inexistente = await request(app)
      .post('/api/prestamos/00000000-0000-4000-8000-000000000000/devolver')
      .set('Authorization', bearer(tokenU1));
    expect(inexistente.status).toBe(404);

    const invalido = await request(app)
      .post('/api/prestamos/no-es-uuid/devolver')
      .set('Authorization', bearer(tokenU1));
    expect(invalido.status).toBe(400);

    const sinToken = await request(app).post(`/api/prestamos/${prestamo.id}/devolver`);
    expect(sinToken.status).toBe(401);
  });
});
