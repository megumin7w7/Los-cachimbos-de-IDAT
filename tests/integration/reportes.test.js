import request from 'supertest';
import { app, iniciarSesion, bearer } from '../helpers/api.js';
import { reiniciarBaseDeDatos } from '../helpers/baseDatos.js';
import { pool } from '../../src/db/pool.js';

let tokenAdmin;
let tokenUsuario;

beforeEach(async () => {
  await reiniciarBaseDeDatos();
  tokenAdmin = await iniciarSesion('admin@biblioteca.com', 'Admin123!');
  tokenUsuario = await iniciarSesion('usuario1@biblioteca.com', 'Usuario123!');
});

afterAll(async () => {
  await pool.end();
});

describe('GET /api/reportes/resumen', () => {
  test('devuelve totales coherentes con el seed', async () => {
    const respuesta = await request(app)
      .get('/api/reportes/resumen')
      .set('Authorization', bearer(tokenAdmin));
    expect(respuesta.status).toBe(200);

    const datos = respuesta.body.datos;
    expect(datos.generado_en).toEqual(expect.any(String));
    expect(datos.totales).toMatchObject({
      libros_activos: 30,
      usuarios_activos: 5,
      reservas_activas: 2,
      prestamos_activos: 3,
      prestamos_vencidos: 1,
    });
    expect(datos.totales.copias_totales).toBeGreaterThan(0);
    expect(datos.totales.copias_disponibles).toBeGreaterThanOrEqual(0);

    expect(datos.vencidos.total).toBe(1);
    expect(datos.vencidos.prestamos[0].usuario_email).toBe('usuario3@biblioteca.com');
    expect(datos.vencidos.prestamos[0].dias_vencido).toBeGreaterThanOrEqual(6);

    expect(Array.isArray(datos.mas_prestados)).toBe(true);
    expect(datos.mas_prestados.length).toBeGreaterThan(0);
    expect(datos.mas_prestados[0]).toMatchObject({
      titulo: expect.any(String),
      autor_nombre: expect.any(String),
      prestamos: expect.any(Number),
    });

    expect(datos.usuarios_con_actividad_30_dias).toBe(3);
  });
});

describe('GET /api/reportes/vencidos', () => {
  test('lista los préstamos vencidos con sus días de retraso', async () => {
    const respuesta = await request(app)
      .get('/api/reportes/vencidos')
      .set('Authorization', bearer(tokenAdmin));
    expect(respuesta.status).toBe(200);
    expect(respuesta.body.datos.total).toBe(1);
    expect(respuesta.body.datos.prestamos).toHaveLength(1);
    expect(respuesta.body.datos.prestamos[0]).toMatchObject({
      usuario_email: 'usuario3@biblioteca.com',
      libro_titulo: expect.any(String),
      dias_vencido: expect.any(Number),
    });
  });

  test('deja de listar un préstamo cuando se devuelve', async () => {
    const prestamos = await request(app)
      .get('/api/prestamos')
      .set('Authorization', bearer(tokenAdmin));
    const vencido = prestamos.body.datos.find(
      (prestamo) => prestamo.estado === 'activo' && new Date(prestamo.fecha_vencimiento) < new Date()
    );

    await request(app)
      .post(`/api/prestamos/${vencido.id}/devolver`)
      .set('Authorization', bearer(tokenAdmin));

    const respuesta = await request(app)
      .get('/api/reportes/vencidos')
      .set('Authorization', bearer(tokenAdmin));
    expect(respuesta.body.datos.total).toBe(0);
    expect(respuesta.body.datos.prestamos).toEqual([]);
  });
});

describe('permisos de reportes', () => {
  test('un usuario normal recibe 403 y sin token 401', async () => {
    for (const ruta of ['/api/reportes/resumen', '/api/reportes/vencidos']) {
      const usuario = await request(app)
        .get(ruta)
        .set('Authorization', bearer(tokenUsuario));
      expect(usuario.status).toBe(403);

      expect((await request(app).get(ruta)).status).toBe(401);
    }
  });
});
