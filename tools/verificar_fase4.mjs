// Prueba de humo temporal de la Fase 4. No forma parte de la suite Jest.
import assert from 'node:assert/strict';
import request from 'supertest';

process.env.DATABASE_URL = 'postgresql://postgres@127.0.0.1:55432/biblioteca_pruebas';
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'secreto-de-pruebas';
process.env.CORS_ORIGIN = '*';
process.env.PORT = '0';

const { createApp } = await import('../src/app.js');
const { pool } = await import('../src/db/pool.js');
const { cerrarPoolImportacion } = await import('../src/workers/pool.js');

const app = createApp();

function calcularDigitoControl(primeros12) {
  let suma = 0;
  for (let i = 0; i < 12; i++) {
    const digito = Number(primeros12[i]);
    suma += i % 2 === 0 ? digito : digito * 3;
  }
  return (10 - (suma % 10)) % 10;
}

function generarIsbn(indice) {
  const primeros12 = `979${String(indice).padStart(9, '0')}`;
  return primeros12 + calcularDigitoControl(primeros12);
}

async function login(email, password) {
  const respuesta = await request(app).post('/api/auth/login').send({ email, password });
  assert.equal(respuesta.status, 200, `login ${email}`);
  return respuesta.body.datos.token;
}

try {
  const tokenAdmin = await login('admin@biblioteca.com', 'Admin123!');
  const tokenUsuario = await login('usuario1@biblioteca.com', 'Usuario123!');

  const autores = await request(app).get('/api/autores');
  const categorias = await request(app).get('/api/categorias');
  const autorId = autores.body.datos[0].id;
  const categoriaId = categorias.body.datos[0].id;

  const resumen = await request(app)
    .get('/api/reportes/resumen')
    .set('Authorization', `Bearer ${tokenAdmin}`);
  assert.equal(resumen.status, 200);
  assert.ok(resumen.body.datos.totales.libros_activos >= 30);
  assert.ok(Array.isArray(resumen.body.datos.vencidos.prestamos));
  console.log('PASS | reporte resumen | libros:', resumen.body.datos.totales.libros_activos);

  const vencidos = await request(app)
    .get('/api/reportes/vencidos')
    .set('Authorization', `Bearer ${tokenAdmin}`);
  assert.equal(vencidos.status, 200);
  console.log('PASS | reporte vencidos | total:', vencidos.body.datos.total);

  const sinPermiso = await request(app)
    .get('/api/reportes/resumen')
    .set('Authorization', `Bearer ${tokenUsuario}`);
  assert.equal(sinPermiso.status, 403);
  console.log('PASS | usuario normal recibe 403 en reportes');

  const encabezado =
    'isbn,titulo,autor_id,categoria_id,anio_publicacion,editorial,descripcion,portada_url,copias_totales,copias_disponibles,activo';
  const csvPequeno = [
    encabezado,
    `${generarIsbn(900001)},Importado válido 1,${autorId},${categoriaId},2020,Editorial A,Descripción,https://example.com/a.jpg,3,3,true`,
    `${generarIsbn(900002)},Importado válido 2,${autorId},${categoriaId},2021,Editorial B,Descripción,,2,2,true`,
    '9780000000000,Importado inválido,no-es-uuid,no-es-uuid,2020,,,,1,1,true',
  ].join('\n');

  const importacion = await request(app)
    .post('/api/libros/importar')
    .set('Authorization', `Bearer ${tokenAdmin}`)
    .set('Content-Type', 'text/csv')
    .send(csvPequeno);
  assert.equal(importacion.status, 200);
  assert.equal(importacion.body.datos.totalFilas, 3);
  assert.equal(importacion.body.datos.filasValidas, 2);
  assert.equal(importacion.body.datos.insertados, 2);
  assert.equal(importacion.body.datos.filasInvalidas, 1);
  console.log(
    'PASS | importación pequeña | insertados:',
    importacion.body.datos.insertados,
    '| inválidas:',
    importacion.body.datos.filasInvalidas
  );

  const importacionUsuario = await request(app)
    .post('/api/libros/importar')
    .set('Authorization', `Bearer ${tokenUsuario}`)
    .set('Content-Type', 'text/csv')
    .send(csvPequeno);
  assert.equal(importacionUsuario.status, 403);
  console.log('PASS | usuario normal recibe 403 al importar');

  const lineas = [encabezado];
  for (let i = 1; i <= 5000; i++) {
    lineas.push(
      `${generarIsbn(i)},Libro masivo ${i},${autorId},${categoriaId},${2000 + (i % 25)},Editorial ${i % 50},Descripción ${i},,${3 + (i % 5)},${3 + (i % 5)},true`
    );
  }
  const csvGrande = lineas.join('\n');
  const inicio = Date.now();
  const importacionGrande = await request(app)
    .post('/api/libros/importar')
    .set('Authorization', `Bearer ${tokenAdmin}`)
    .set('Content-Type', 'text/csv')
    .send(csvGrande);
  const duracion = Date.now() - inicio;
  assert.equal(importacionGrande.status, 200);
  assert.equal(importacionGrande.body.datos.totalFilas, 5000);
  assert.equal(importacionGrande.body.datos.filasValidas, 5000);
  assert.equal(importacionGrande.body.datos.insertados, 5000);
  assert.equal(importacionGrande.body.datos.lotesFallidos, 0);
  console.log(
    `PASS | importación de 5000 filas | insertados: ${importacionGrande.body.datos.insertados} | lotes: ${importacionGrande.body.datos.lotes.length} | ${duracion} ms`
  );

  const conteo = await pool.query(
    "SELECT COUNT(*)::int AS total FROM libros WHERE isbn LIKE '979%' AND activo = true"
  );
  assert.ok(conteo.rows[0].total >= 5000, 'deben existir al menos 5000 libros importados');
  console.log('PASS | libros con prefijo de prueba en base:', conteo.rows[0].total);

  const resumenFinal = await request(app)
    .get('/api/reportes/resumen')
    .set('Authorization', `Bearer ${tokenAdmin}`);
  assert.equal(resumenFinal.status, 200);
  console.log(
    'PASS | resumen final | libros activos:',
    resumenFinal.body.datos.totales.libros_activos
  );
} finally {
  await cerrarPoolImportacion();
  await pool.end();
}
