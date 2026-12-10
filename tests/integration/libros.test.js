import request from 'supertest';
import { app, iniciarSesion, bearer } from '../helpers/api.js';
import { reiniciarBaseDeDatos } from '../helpers/baseDatos.js';
import { pool } from '../../src/db/pool.js';
import { cerrarPoolImportacion } from '../../src/workers/pool.js';

let tokenAdmin;
let tokenUsuario;
let autorId;
let categoriaId;

beforeEach(async () => {
  await reiniciarBaseDeDatos();
  tokenAdmin = await iniciarSesion('admin@biblioteca.com', 'Admin123!');
  tokenUsuario = await iniciarSesion('usuario1@biblioteca.com', 'Usuario123!');
  const [autores, categorias] = await Promise.all([
    request(app).get('/api/autores'),
    request(app).get('/api/categorias'),
  ]);
  autorId = autores.body.datos[0].id;
  categoriaId = categorias.body.datos[0].id;
});

afterAll(async () => {
  await cerrarPoolImportacion();
  await pool.end();
});

function libroNuevo(overrides = {}) {
  return {
    isbn: '9788499999999',
    titulo: 'Libro de integración',
    autor_id: autorId,
    categoria_id: categoriaId,
    anio_publicacion: 2024,
    editorial: 'Editorial de pruebas',
    copias_totales: 2,
    copias_disponibles: 2,
    ...overrides,
  };
}

describe('catálogo público', () => {
  test('lista con paginación y orden por título', async () => {
    const respuesta = await request(app).get('/api/libros?pagina=1&limite=10&orden=titulo');
    expect(respuesta.status).toBe(200);
    expect(respuesta.body.datos).toHaveLength(10);
    expect(respuesta.body.paginacion).toMatchObject({ total: 30, pagina: 1, limite: 10, paginas: 3 });
  });

  test('busca por título y filtra por categoría', async () => {
    const busqueda = await request(app).get('/api/libros?q=potter');
    expect(busqueda.status).toBe(200);
    expect(busqueda.body.paginacion.total).toBe(1);
    expect(busqueda.body.datos[0].titulo).toContain('Harry Potter');

    const categorias = await request(app).get('/api/categorias');
    const ciencia = categorias.body.datos.find((categoria) => categoria.nombre === 'Ciencia');
    const filtro = await request(app).get(`/api/libros?categoria=${ciencia.id}`);
    expect(filtro.status).toBe(200);
    expect(filtro.body.paginacion.total).toBe(2);
  });

  test('filtra solo disponibles y tolera intentos de inyección SQL', async () => {
    const disponibles = await request(app).get('/api/libros?disponible=true&limite=50');
    expect(disponibles.status).toBe(200);
    expect(
      disponibles.body.datos.every((libro) => libro.copias_disponibles > 0)
    ).toBe(true);

    const inyeccion = await request(app).get('/api/libros?q=%27%20OR%201%3D1%20--');
    expect(inyeccion.status).toBe(200);
    expect(inyeccion.body.paginacion.total).toBe(0);
  });

  test('valida la paginación', async () => {
    const respuesta = await request(app).get('/api/libros?pagina=abc&limite=-1');
    expect(respuesta.status).toBe(400);
  });

  test('obtiene un libro y devuelve 404 si no existe', async () => {
    const listado = await request(app).get('/api/libros?q=1984');
    const id = listado.body.datos[0].id;
    const detalle = await request(app).get(`/api/libros/${id}`);
    expect(detalle.status).toBe(200);
    expect(detalle.body.datos.id).toBe(id);
    expect(detalle.body.datos.autor_nombre).toEqual(expect.any(String));

    const inexistente = await request(app).get('/api/libros/00000000-0000-4000-8000-000000000000');
    expect(inexistente.status).toBe(404);

    const invalido = await request(app).get('/api/libros/no-es-uuid');
    expect(invalido.status).toBe(400);
  });

  test('expone catálogos de autores y categorías', async () => {
    const [autores, categorias] = await Promise.all([
      request(app).get('/api/autores'),
      request(app).get('/api/categorias'),
    ]);
    expect(autores.status).toBe(200);
    expect(autores.body.datos.length).toBeGreaterThanOrEqual(20);
    expect(categorias.status).toBe(200);
    expect(categorias.body.datos).toHaveLength(8);
  });
});

describe('CRUD de libros', () => {
  test('un admin crea, actualiza y elimina lógicamente', async () => {
    const creado = await request(app)
      .post('/api/libros')
      .set('Authorization', bearer(tokenAdmin))
      .send(libroNuevo());
    expect(creado.status).toBe(201);
    expect(creado.body.datos.isbn).toBe('9788499999999');

    const id = creado.body.datos.id;
    const actualizado = await request(app)
      .put(`/api/libros/${id}`)
      .set('Authorization', bearer(tokenAdmin))
      .send({ titulo: 'Título actualizado', copias_totales: 3, copias_disponibles: 1 });
    expect(actualizado.status).toBe(200);
    expect(actualizado.body.datos.titulo).toBe('Título actualizado');

    const eliminado = await request(app)
      .delete(`/api/libros/${id}`)
      .set('Authorization', bearer(tokenAdmin));
    expect(eliminado.status).toBe(204);

    const oculto = await request(app).get(`/api/libros/${id}`);
    expect(oculto.status).toBe(404);
  });

  test('rechaza duplicados, validación y permisos', async () => {
    const sinToken = await request(app).post('/api/libros').send(libroNuevo());
    expect(sinToken.status).toBe(401);

    const usuario = await request(app)
      .post('/api/libros')
      .set('Authorization', bearer(tokenUsuario))
      .send(libroNuevo());
    expect(usuario.status).toBe(403);

    const invalido = await request(app)
      .post('/api/libros')
      .set('Authorization', bearer(tokenAdmin))
      .send({ titulo: 'Sin resto de campos' });
    expect(invalido.status).toBe(400);

    const primero = await request(app)
      .post('/api/libros')
      .set('Authorization', bearer(tokenAdmin))
      .send(libroNuevo());
    expect(primero.status).toBe(201);

    const duplicado = await request(app)
      .post('/api/libros')
      .set('Authorization', bearer(tokenAdmin))
      .send(libroNuevo({ titulo: 'Otro título' }));
    expect(duplicado.status).toBe(409);

    const otroIsbn = await request(app)
      .post('/api/libros')
      .set('Authorization', bearer(tokenAdmin))
      .send(libroNuevo({ isbn: '9788499999982' }));
    const conflicto = await request(app)
      .put(`/api/libros/${otroIsbn.body.datos.id}`)
      .set('Authorization', bearer(tokenAdmin))
      .send({ isbn: '9788499999999' });
    expect(conflicto.status).toBe(409);
  });

  test('devuelve 404 al actualizar o eliminar libros inexistentes', async () => {
    const id = '00000000-0000-4000-8000-000000000000';
    const actualizar = await request(app)
      .put(`/api/libros/${id}`)
      .set('Authorization', bearer(tokenAdmin))
      .send({ titulo: 'Nada' });
    expect(actualizar.status).toBe(404);

    const eliminar = await request(app)
      .delete(`/api/libros/${id}`)
      .set('Authorization', bearer(tokenAdmin));
    expect(eliminar.status).toBe(404);
  });
});

describe('importación CSV', () => {
  const ENCABEZADO =
    'isbn,titulo,autor_id,categoria_id,anio_publicacion,editorial,descripcion,portada_url,copias_totales,copias_disponibles,activo';

  function csvConFilas(autor, categoria) {
    return [
      ENCABEZADO,
      `9788499999999,Importado uno,${autor},${categoria},2024,Editorial,,,2,2,true`,
      `9788499999982,Importado dos,${autor},${categoria},2023,Editorial,,,1,1,true`,
      '9780000000000,Fila inválida,no-es-uuid,no-es-uuid,2020,,,,1,1,true',
    ].join('\n');
  }

  test('inserta filas válidas e informa las inválidas', async () => {
    const respuesta = await request(app)
      .post('/api/libros/importar')
      .set('Authorization', bearer(tokenAdmin))
      .set('Content-Type', 'text/csv')
      .send(csvConFilas(autorId, categoriaId));
    expect(respuesta.status).toBe(200);
    expect(respuesta.body.datos).toMatchObject({
      totalFilas: 3,
      filasValidas: 2,
      filasInvalidas: 1,
      insertados: 2,
      duplicados: 0,
      lotesFallidos: 0,
    });
    expect(respuesta.body.datos.erroresValidacion[0].linea).toBe(4);

    const conteo = await pool.query("SELECT count(*)::int AS total FROM libros WHERE isbn LIKE '9788499%'");
    expect(conteo.rows[0].total).toBe(2);

    const repetida = await request(app)
      .post('/api/libros/importar')
      .set('Authorization', bearer(tokenAdmin))
      .set('Content-Type', 'text/csv')
      .send(csvConFilas(autorId, categoriaId));
    expect(repetida.status).toBe(200);
    expect(repetida.body.datos.duplicados).toBe(2);
  });

  test('rechaza importación sin permisos y archivos gigantes', async () => {
    const sinToken = await request(app)
      .post('/api/libros/importar')
      .set('Content-Type', 'text/csv')
      .send(ENCABEZADO);
    expect(sinToken.status).toBe(401);

    const usuario = await request(app)
      .post('/api/libros/importar')
      .set('Authorization', bearer(tokenUsuario))
      .set('Content-Type', 'text/csv')
      .send(ENCABEZADO);
    expect(usuario.status).toBe(403);

    const gigante = await request(app)
      .post('/api/libros/importar')
      .set('Authorization', bearer(tokenAdmin))
      .set('Content-Type', 'text/csv')
      .send('x'.repeat(5 * 1024 * 1024 + 100));
    expect(gigante.status).toBe(413);
    expect(gigante.body.error.mensaje).toBe('El cuerpo de la petición es demasiado grande');
  });

  test('rechaza un CSV sin encabezado válido', async () => {
    const respuesta = await request(app)
      .post('/api/libros/importar')
      .set('Authorization', bearer(tokenAdmin))
      .set('Content-Type', 'text/csv')
      .send('solo,columnas\n1,2');
    expect(respuesta.status).toBe(500);
    expect(respuesta.body.error.mensaje).toContain('No se pudo procesar el CSV');
  });
});
