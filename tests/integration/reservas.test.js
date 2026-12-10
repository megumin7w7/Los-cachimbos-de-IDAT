import request from 'supertest';
import { app, iniciarSesion, bearer } from '../helpers/api.js';
import { reiniciarBaseDeDatos } from '../helpers/baseDatos.js';
import { pool } from '../../src/db/pool.js';

let tokenAdmin;
let tokenU1;
let tokenU2;
let tokenU4;
let libroId;

beforeEach(async () => {
  await reiniciarBaseDeDatos();
  tokenAdmin = await iniciarSesion('admin@biblioteca.com', 'Admin123!');
  tokenU1 = await iniciarSesion('usuario1@biblioteca.com', 'Usuario123!');
  tokenU2 = await iniciarSesion('usuario2@biblioteca.com', 'Usuario123!');
  tokenU4 = await iniciarSesion('usuario4@biblioteca.com', 'Usuario123!');
  const libro = await pool.query("SELECT id FROM libros WHERE isbn = '978-0553293357'");
  libroId = libro.rows[0].id;
});

afterAll(async () => {
  await pool.end();
});

describe('creación de reservas', () => {
  test('reserva un libro disponible y descuenta una copia', async () => {
    const respuesta = await request(app)
      .post('/api/reservas')
      .set('Authorization', bearer(tokenU4))
      .send({ libro_id: libroId });
    expect(respuesta.status).toBe(201);
    expect(respuesta.body.datos.estado).toBe('activa');

    const libro = await request(app).get(`/api/libros/${libroId}`);
    expect(libro.body.datos.copias_disponibles).toBe(2);

    const misReservas = await request(app)
      .get('/api/reservas/mis')
      .set('Authorization', bearer(tokenU4));
    expect(misReservas.body.datos).toHaveLength(1);
  });

  test('rechaza reservas duplicadas, libros inexistentes y sin token', async () => {
    await request(app)
      .post('/api/reservas')
      .set('Authorization', bearer(tokenU4))
      .send({ libro_id: libroId });

    const duplicada = await request(app)
      .post('/api/reservas')
      .set('Authorization', bearer(tokenU4))
      .send({ libro_id: libroId });
    expect(duplicada.status).toBe(409);

    const inexistente = await request(app)
      .post('/api/reservas')
      .set('Authorization', bearer(tokenU4))
      .send({ libro_id: '00000000-0000-4000-8000-000000000000' });
    expect(inexistente.status).toBe(404);

    expect((await request(app).post('/api/reservas').send({ libro_id: libroId })).status).toBe(401);
  });

  test('devuelve 409 cuando no quedan copias', async () => {
    await pool.query("UPDATE libros SET copias_disponibles = 0 WHERE id = $1", [libroId]);
    const respuesta = await request(app)
      .post('/api/reservas')
      .set('Authorization', bearer(tokenU4))
      .send({ libro_id: libroId });
    expect(respuesta.status).toBe(409);
  });

  test('aplica el límite de 5 reservas activas por usuario', async () => {
    const libros = await pool.query('SELECT id FROM libros ORDER BY titulo LIMIT 6');
    for (const libro of libros.rows.slice(0, 5)) {
      const respuesta = await request(app)
        .post('/api/reservas')
        .set('Authorization', bearer(tokenU4))
        .send({ libro_id: libro.id });
      expect(respuesta.status).toBe(201);
    }
    const sexta = await request(app)
      .post('/api/reservas')
      .set('Authorization', bearer(tokenU4))
      .send({ libro_id: libros.rows[5].id });
    expect(sexta.status).toBe(409);
    expect(sexta.body.error.mensaje).toContain('límite de 5 reservas');
  });
});

describe('cancelación de reservas', () => {
  test('el dueño cancela, se restaura la copia y no puede repetir', async () => {
    const creada = await request(app)
      .post('/api/reservas')
      .set('Authorization', bearer(tokenU4))
      .send({ libro_id: libroId });
    const id = creada.body.datos.id;

    const cancelada = await request(app)
      .delete(`/api/reservas/${id}`)
      .set('Authorization', bearer(tokenU4));
    expect(cancelada.status).toBe(200);

    const libro = await request(app).get(`/api/libros/${libroId}`);
    expect(libro.body.datos.copias_disponibles).toBe(3);

    const repetida = await request(app)
      .delete(`/api/reservas/${id}`)
      .set('Authorization', bearer(tokenU4));
    expect(repetida.status).toBe(409);
  });

  test('otro usuario no puede cancelar y un admin sí', async () => {
    const creada = await request(app)
      .post('/api/reservas')
      .set('Authorization', bearer(tokenU4))
      .send({ libro_id: libroId });
    const id = creada.body.datos.id;

    const ajeno = await request(app)
      .delete(`/api/reservas/${id}`)
      .set('Authorization', bearer(tokenU2));
    expect(ajeno.status).toBe(403);

    const admin = await request(app)
      .delete(`/api/reservas/${id}`)
      .set('Authorization', bearer(tokenAdmin));
    expect(admin.status).toBe(200);

    const inexistente = await request(app)
      .delete('/api/reservas/00000000-0000-4000-8000-000000000000')
      .set('Authorization', bearer(tokenAdmin));
    expect(inexistente.status).toBe(404);
  });

  test('un admin ve todas las reservas y un usuario solo las suyas', async () => {
    const admin = await request(app)
      .get('/api/reservas')
      .set('Authorization', bearer(tokenAdmin));
    expect(admin.status).toBe(200);
    expect(admin.body.datos.length).toBe(3);

    const usuario = await request(app)
      .get('/api/reservas')
      .set('Authorization', bearer(tokenU1));
    expect(usuario.status).toBe(200);
    expect(usuario.body.datos.every((reserva) => reserva.usuario_id !== undefined)).toBe(true);
    expect(usuario.body.datos.length).toBe(1);
  });
});

describe('retiro de reservas', () => {
  test('convierte la reserva en préstamo y permite devolverlo', async () => {
    const creada = await request(app)
      .post('/api/reservas')
      .set('Authorization', bearer(tokenU4))
      .send({ libro_id: libroId });
    const id = creada.body.datos.id;

    const prestamo = await request(app)
      .post(`/api/reservas/${id}/retirar`)
      .set('Authorization', bearer(tokenU4));
    expect(prestamo.status).toBe(200);
    expect(prestamo.body.datos.estado).toBe('activo');
    expect(prestamo.body.datos.fecha_vencimiento).toEqual(expect.any(String));

    const devuelto = await request(app)
      .post(`/api/prestamos/${prestamo.body.datos.id}/devolver`)
      .set('Authorization', bearer(tokenU4));
    expect(devuelto.status).toBe(200);

    const libro = await request(app).get(`/api/libros/${libroId}`);
    expect(libro.body.datos.copias_disponibles).toBe(3);
  });

  test('rechaza retirar dos veces y retirar la reserva de otro', async () => {
    const creada = await request(app)
      .post('/api/reservas')
      .set('Authorization', bearer(tokenU4))
      .send({ libro_id: libroId });
    const id = creada.body.datos.id;

    await request(app)
      .post(`/api/reservas/${id}/retirar`)
      .set('Authorization', bearer(tokenU4));

    const repetida = await request(app)
      .post(`/api/reservas/${id}/retirar`)
      .set('Authorization', bearer(tokenU4));
    expect(repetida.status).toBe(409);

    const otra = await request(app)
      .post('/api/reservas')
      .set('Authorization', bearer(tokenU2))
      .send({ libro_id: libroId });
    const ajena = await request(app)
      .post(`/api/reservas/${otra.body.datos.id}/retirar`)
      .set('Authorization', bearer(tokenU4));
    expect(ajena.status).toBe(403);
  });

  test('aplica el límite de 3 préstamos activos', async () => {
    const libros = await pool.query('SELECT id FROM libros ORDER BY titulo LIMIT 4');
    for (const libro of libros.rows) {
      const reserva = await request(app)
        .post('/api/reservas')
        .set('Authorization', bearer(tokenU4))
        .send({ libro_id: libro.id });
      expect(reserva.status).toBe(201);
    }

    const reservas = await request(app)
      .get('/api/reservas/mis')
      .set('Authorization', bearer(tokenU4));
    const ids = reservas.body.datos.map((reserva) => reserva.id);
    for (const id of ids.slice(0, 3)) {
      const retiro = await request(app)
        .post(`/api/reservas/${id}/retirar`)
        .set('Authorization', bearer(tokenU4));
      expect(retiro.status).toBe(200);
    }
    const cuarto = await request(app)
      .post(`/api/reservas/${ids[3]}/retirar`)
      .set('Authorization', bearer(tokenU4));
    expect(cuarto.status).toBe(409);
    expect(cuarto.body.error.mensaje).toContain('límite de 3 préstamos');
  });
});

describe('concurrencia de reservas', () => {
  test('10 reservas simultáneas sobre 3 copias dan 3 éxitos y 7 conflictos', async () => {
    // Se crean 5 usuarios extra para tener 10 cuentas distintas.
    const tokens = [tokenAdmin, tokenU1, tokenU2, tokenU4];
    for (let i = 5; i <= 9; i++) {
      const email = `concurrente${i}@biblioteca.test`;
      const creado = await request(app)
        .post('/api/usuarios')
        .set('Authorization', bearer(tokenAdmin))
        .send({ nombre: `Concurrente ${i}`, email, password: 'Clave123!' });
      expect(creado.status).toBe(201);
      tokens.push(await iniciarSesion(email, 'Clave123!'));
    }
    // usuario3 también existe; total 10 cuentas distintas.
    tokens.push(await iniciarSesion('usuario3@biblioteca.com', 'Usuario123!'));
    expect(tokens).toHaveLength(10);

    const respuestas = await Promise.all(
      tokens.map((token) =>
        request(app)
          .post('/api/reservas')
          .set('Authorization', bearer(token))
          .send({ libro_id: libroId })
      )
    );

    const exitos = respuestas.filter((respuesta) => respuesta.status === 201);
    const conflictos = respuestas.filter((respuesta) => respuesta.status === 409);
    expect(exitos).toHaveLength(3);
    expect(conflictos).toHaveLength(7);

    const libro = await request(app).get(`/api/libros/${libroId}`);
    expect(libro.body.datos.copias_disponibles).toBe(0);
  });
});
