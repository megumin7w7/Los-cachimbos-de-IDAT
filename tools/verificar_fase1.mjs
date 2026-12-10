import dotenv from 'dotenv';
dotenv.config();

import { Pool } from 'pg';

const DATABASE_URL = process.env.DATABASE_URL;

if (!DATABASE_URL) {
  console.error('❌ ERROR: DATABASE_URL no está definida.');
  console.error('   Copia .env.example a .env y rellena DATABASE_URL con tu cadena de Supabase.');
  process.exit(1);
}

const esLocal = DATABASE_URL.includes('localhost') || DATABASE_URL.includes('127.0.0.1');

const pool = new Pool({
  connectionString: DATABASE_URL,
  ssl: !esLocal ? { rejectUnauthorized: false } : false
});

let fallos = 0;
let pasadas = 0;

function registrar(nombre, ok, detalle = '') {
  if (ok) {
    pasadas++;
    console.log(`✅ ${nombre}`);
  } else {
    fallos++;
    console.log(`❌ ${nombre} ${detalle ? `— ${detalle}` : ''}`);
  }
}

async function probarInsercionInvalida(nombre, sql, params, codigoEsperado) {
  try {
    await pool.query(sql, params);
    registrar(nombre, false, 'No se rechazó (se insertó cuando debía fallar)');
  } catch (err) {
    const ok = err.code === codigoEsperado;
    registrar(nombre, ok, `código ${err.code} (esperado ${codigoEsperado})`);
  }
}

async function main() {
  console.log('🔍 Verificando Fase 1 — Base de datos\n');
  console.log(`   Conectando a: ${esLocal ? 'localhost' : 'Supabase remoto'}\n`);

  // ── 1. Verificar que las 7 tablas existen y RLS está activo ──
  console.log('─── RLS en tablas ───');
  const tablas = ['usuarios', 'autores', 'categorias', 'libros', 'reservas', 'prestamos', 'historial_eventos'];
  const rlsResult = await pool.query(`
    SELECT relname AS tabla, relrowsecurity AS rls_activa
    FROM pg_class
    WHERE relkind = 'r' AND relnamespace = 'public'::regnamespace
      AND relname = ANY($1)
    ORDER BY relname
  `, [tablas]);

  const rlsMap = new Map(rlsResult.rows.map(r => [r.tabla, r.rls_activa]));
  for (const tabla of tablas) {
    const activa = rlsMap.get(tabla) === true;
    registrar(`RLS activo en ${tabla}`, activa);
  }

  // ── 2. Obtener IDs válidos para las pruebas ──
  console.log('\n─── Inserciones inválidas ───');

  const usuarioAdmin = await pool.query("SELECT id FROM usuarios WHERE rol = 'admin' LIMIT 1");
  const categoriaFiccion = await pool.query("SELECT id FROM categorias WHERE nombre = 'Ficción' LIMIT 1");
  const autorGarcia = await pool.query("SELECT id FROM autores WHERE nombre = 'Gabriel García Márquez' LIMIT 1");
  const libroEjemplo = await pool.query("SELECT id, isbn FROM libros LIMIT 1");
  const usuario1 = await pool.query("SELECT id FROM usuarios WHERE email = 'usuario1@biblioteca.com' LIMIT 1");

  if (usuarioAdmin.rows.length === 0 || categoriaFiccion.rows.length === 0 || autorGarcia.rows.length === 0 || libroEjemplo.rows.length === 0 || usuario1.rows.length === 0) {
    console.error('❌ No se encontraron datos de referencia. ¿Se aplicó el seed correctamente?');
    process.exit(1);
  }

  const adminId = usuarioAdmin.rows[0].id;
  const categoriaId = categoriaFiccion.rows[0].id;
  const autorId = autorGarcia.rows[0].id;
  const libroId = libroEjemplo.rows[0].id;
  const libroIsbn = libroEjemplo.rows[0].isbn;
  const usuarioId1 = usuario1.rows[0].id;

  // Prueba 1: copias negativas (CHECK violation → 23514)
  await probarInsercionInvalida(
    'Copias negativas rechazadas',
    'INSERT INTO libros (isbn, titulo, autor_id, categoria_id, copias_totales, copias_disponibles) VALUES ($1, $2, $3, $4, 5, -1)',
    ['ISBN-NEG-001', 'Libro prueba copias negativas', autorId, categoriaId],
    '23514'
  );

  // Prueba 2: email duplicado (unique violation → 23505)
  await probarInsercionInvalida(
    'Email duplicado rechazado',
    'INSERT INTO usuarios (nombre, email, password_hash, rol) VALUES ($1, $2, $3, $4)',
    ['Usuario duplicado', 'admin@biblioteca.com', '$2a$10$hashfalso', 'usuario'],
    '23505'
  );

  // Prueba 3: ISBN duplicado (unique violation → 23505)
  await probarInsercionInvalida(
    'ISBN duplicado rechazado',
    'INSERT INTO libros (isbn, titulo, autor_id, categoria_id, copias_totales, copias_disponibles) VALUES ($1, $2, $3, $4, 5, 5)',
    [libroIsbn, 'Libro ISBN duplicado', autorId, categoriaId],
    '23505'
  );

  // Prueba 4: doble reserva activa (unique partial index → 23505)
  // Primero creamos una reserva activa para usuario1 y libroEjemplo
  await pool.query(
    'INSERT INTO reservas (usuario_id, libro_id, estado, fecha_reserva, fecha_expiracion) VALUES ($1, $2, $3, now(), now() + interval \'48 hours\')',
    [usuarioId1, libroId, 'activa']
  );
  await probarInsercionInvalida(
    'Doble reserva activa rechazada',
    'INSERT INTO reservas (usuario_id, libro_id, estado, fecha_reserva, fecha_expiracion) VALUES ($1, $2, $3, now(), now() + interval \'48 hours\')',
    [usuarioId1, libroId, 'activa'],
    '23505'
  );

  // Prueba 5: FK inexistente (foreign key violation → 23503)
  await probarInsercionInvalida(
    'FK inexistente rechazada',
    'INSERT INTO libros (isbn, titulo, autor_id, categoria_id, copias_totales, copias_disponibles) VALUES ($1, $2, $3, $4, 5, 5)',
    ['ISBN-FK-001', 'Libro FK inválida', '00000000-0000-0000-0000-000000000000', categoriaId],
    '23503'
  );

  // ── Resumen ──
  console.log('\n─── Resumen ───');
  console.log(`   Pasadas: ${pasadas}`);
  console.log(`   Fallos:  ${fallos}`);
  console.log(`   Total:   ${pasadas + fallos}`);

  if (fallos > 0) {
    console.log('\n❌ Algunas verificaciones fallaron. Revisa los errores arriba.');
    process.exit(1);
  } else {
    console.log('\n✅ Todas las verificaciones de Fase 1 pasaron.');
  }

  await pool.end();
}

main().catch(err => {
  console.error('❌ Error inesperado:', err.message);
  process.exit(1);
});
