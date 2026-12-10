import dotenv from 'dotenv';
dotenv.config();

import { Pool } from 'pg';
import fs from 'fs';
import path from 'path';

const DATABASE_URL = process.env.DATABASE_URL;

if (!DATABASE_URL) {
  console.error('ERROR: DATABASE_URL no está definida en el entorno.');
  process.exit(1);
}

const esLocal = DATABASE_URL.includes('localhost') || DATABASE_URL.includes('127.0.0.1');

async function aplicarSeed() {
  const seedPath = path.join(process.cwd(), 'db', 'seed', '001_datos_ejemplo.sql');

  if (!fs.existsSync(seedPath)) {
    console.error(`ERROR: No se encontró el seed en ${seedPath}`);
    process.exit(1);
  }

  const sql = fs.readFileSync(seedPath, 'utf8');

  const pool = new Pool({
    connectionString: DATABASE_URL,
    ssl: !esLocal ? { rejectUnauthorized: false } : false
  });

  try {
    console.log('Aplicando seed de datos de ejemplo...');
    await pool.query(sql);
    console.log('✅ Seed aplicado correctamente.');

    // Verificación rápida de conteos
    const categorias = await pool.query('SELECT count(*) FROM categorias');
    const autores = await pool.query('SELECT count(*) FROM autores');
    const libros = await pool.query('SELECT count(*) FROM libros');
    const usuarios = await pool.query('SELECT count(*) FROM usuarios');

    console.log(`\nDatos insertados:`);
    console.log(`  Categorías: ${categorias.rows[0].count}`);
    console.log(`  Autores:    ${autores.rows[0].count}`);
    console.log(`  Libros:     ${libros.rows[0].count}`);
    console.log(`  Usuarios:   ${usuarios.rows[0].count}`);
  } catch (err) {
    console.error('❌ Error aplicando el seed:', err.message);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

aplicarSeed();
