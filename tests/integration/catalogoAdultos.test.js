import request from 'supertest';
import { app, bearer, iniciarSesion } from '../helpers/api.js';
import { reiniciarBaseDeDatos } from '../helpers/baseDatos.js';
import { pool } from '../../src/db/pool.js';

const CATEGORIA_ADULTA = 'Hentai (18+)';
const ISBN_ADULTO = '9780000000019';

let tokenAdmin;
let categoriaAdultaId;
let libroAdultoId;

beforeEach(async () => {
  await reiniciarBaseDeDatos();
  tokenAdmin = await iniciarSesion('admin@biblioteca.com', '12345678');

  const categoria = await pool.query(
    'INSERT INTO categorias (nombre) VALUES ($1) RETURNING id',
    [CATEGORIA_ADULTA]
  );
  categoriaAdultaId = categoria.rows[0].id;

  const autor = await pool.query(
    "SELECT id FROM autores WHERE nombre = 'Gabriel García Márquez'"
  );
  const libro = await pool.query(
    `
    INSERT INTO libros (isbn, titulo, autor_id, categoria_id, copias_totales, copias_disponibles)
    VALUES ($1, 'Contenido reservado para adultos', $2, $3, 1, 1)
    RETURNING id
    `,
    [ISBN_ADULTO, autor.rows[0].id, categoriaAdultaId]
  );
  libroAdultoId = libro.rows[0].id;

  // Movimientos del libro adulto para comprobar que tampoco aparecen en los
  // reportes del panel: el usuario 4 no tiene actividad en el seed.
  const usuario = await pool.query(
    "SELECT id FROM usuarios WHERE email = 'usuario4@biblioteca.com'"
  );
  await pool.query(
    `
    INSERT INTO reservas (usuario_id, libro_id, estado, fecha_reserva, fecha_expiracion)
    VALUES ($1, $2, 'activa', now() - interval '1 hour', now() + interval '47 hours')
    `,
    [usuario.rows[0].id, libroAdultoId]
  );
  await pool.query(
    `
    INSERT INTO prestamos (usuario_id, libro_id, fecha_prestamo, fecha_vencimiento, estado)
    VALUES ($1, $2, now() - interval '20 days', now() - interval '5 days', 'activo')
    `,
    [usuario.rows[0].id, libroAdultoId]
  );
});

afterAll(async () => {
  await pool.end();
});

describe('filtro de la categoría para adultos', () => {
  test('el catálogo público conserva la categoría y sus libros', async () => {
    const categorias = await request(app).get('/api/categorias');
    expect(categorias.status).toBe(200);
    expect(categorias.body.datos).toContainEqual(
      expect.objectContaining({ id: categoriaAdultaId, nombre: CATEGORIA_ADULTA })
    );

    const libros = await request(app).get('/api/libros?limite=100');
    expect(libros.status).toBe(200);
    expect(libros.body.paginacion.total).toBe(31);
    expect(libros.body.datos.some((libro) => libro.id === libroAdultoId)).toBe(true);
  });

  test('el filtro del panel oculta la categoría y sus libros', async () => {
    const categorias = await request(app).get('/api/categorias?excluirAdultos=true');
    expect(categorias.status).toBe(200);
    expect(categorias.body.datos).toHaveLength(8);
    expect(categorias.body.datos.some((categoria) => categoria.nombre === CATEGORIA_ADULTA)).toBe(
      false
    );

    const libros = await request(app).get('/api/libros?limite=100&excluirAdultos=true');
    expect(libros.status).toBe(200);
    expect(libros.body.paginacion.total).toBe(30);
    expect(libros.body.datos.some((libro) => libro.id === libroAdultoId)).toBe(false);
    expect(
      libros.body.datos.some((libro) => libro.categoria_nombre === CATEGORIA_ADULTA)
    ).toBe(false);
  });

  test('los reportes administrativos omiten los movimientos de la categoría', async () => {
    const resumen = await request(app)
      .get('/api/reportes/resumen')
      .set('Authorization', bearer(tokenAdmin));
    expect(resumen.status).toBe(200);
    expect(resumen.body.datos.totales).toMatchObject({
      libros_activos: 30,
      reservas_activas: 2,
      prestamos_activos: 3,
      prestamos_vencidos: 1,
    });
    expect(resumen.body.datos.vencidos.total).toBe(1);
    expect(resumen.body.datos.usuarios_con_actividad_30_dias).toBe(3);

    const vencidos = await request(app)
      .get('/api/reportes/vencidos')
      .set('Authorization', bearer(tokenAdmin));
    expect(vencidos.status).toBe(200);
    expect(vencidos.body.datos.total).toBe(1);
    expect(vencidos.body.datos.prestamos[0].libro_titulo).not.toBe(
      'Contenido reservado para adultos'
    );
  });
});
