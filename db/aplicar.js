import dotenv from 'dotenv';
dotenv.config();

import { Pool } from 'pg';
import fs from 'fs';
import path from 'path';

const DATABASE_URL = process.env.DATABASE_URL;

if (!DATABASE_URL) {
  console.error('ERROR: DATABASE_URL no está definida en el entorno.');
  console.error('Copia .env.example a .env y rellena DATABASE_URL.');
  process.exit(1);
}

// Detectar si es una BD local (localhost o 127.0.0.1) para pedir confirmación menos estricta
const esLocal = DATABASE_URL.includes('localhost') || DATABASE_URL.includes('127.0.0.1');

async function aplicar() {
  const migrationPath = path.join(process.cwd(), 'db', 'migrations', '001_esquema.sql');
  const googleMigrationPath = path.join(
    process.cwd(),
    'db',
    'migrations',
    '002_google_auth.sql'
  );
  const hentaiMigrationPath = path.join(
    process.cwd(),
    'db',
    'migrations',
    '003_categoria_hentai_demo.sql'
  );
  const demoBooksMigrationPath = path.join(
    process.cwd(),
    'db',
    'migrations',
    '004_inactivar_fichas_demo.sql'
  );
  const seedPath = path.join(process.cwd(), 'db', 'seed', '001_datos_ejemplo.sql');

  if (!fs.existsSync(migrationPath)) {
    console.error(`ERROR: No se encontró la migración en ${migrationPath}`);
    process.exit(1);
  }

  const sql = fs.readFileSync(migrationPath, 'utf8');

  if (!esLocal) {
    console.warn('⚠️  ATENCIÓN: La DATABASE_URL no apunta a localhost.');
    try {
      const destino = new URL(DATABASE_URL);
      console.warn(`   Host: ${destino.hostname} · Base de datos: ${destino.pathname.slice(1)}`);
    } catch {
      console.warn('   (No se pudo mostrar el destino: la cadena de conexión no es una URL válida).');
    }
    const readline = (await import('readline')).createInterface({
      input: process.stdin,
      output: process.stdout
    });
    const respuesta = await new Promise(resolve => readline.question(
      '¿Estás seguro de que quieres aplicar esta migración en esa base de datos? (si/no): ',
      resolve
    ));
    readline.close();
    if (respuesta.toLowerCase() !== 'si' && respuesta.toLowerCase() !== 's') {
      console.log('Migración cancelada por el usuario.');
      process.exit(0);
    }
  }

  const pool = new Pool({
    connectionString: DATABASE_URL,
    ssl: !esLocal ? { rejectUnauthorized: false } : false
  });

  try {
    console.log('Aplicando migración 001_esquema.sql...');
    await pool.query(sql);
    console.log('✅ Migración aplicada correctamente.');

    if (fs.existsSync(googleMigrationPath)) {
      const googleSql = fs.readFileSync(googleMigrationPath, 'utf8');
      console.log('Aplicando migración 002_google_auth.sql...');
      await pool.query(googleSql);
      console.log('✅ Migración de acceso con Google aplicada correctamente.');
    }

    if (fs.existsSync(hentaiMigrationPath)) {
      const hentaiSql = fs.readFileSync(hentaiMigrationPath, 'utf8');
      console.log('Aplicando migración 003_categoria_hentai_demo.sql...');
      await pool.query(hentaiSql);
      console.log('✅ Categoría Hentai (18+) aplicada correctamente.');
    }

    if (fs.existsSync(demoBooksMigrationPath)) {
      const demoBooksSql = fs.readFileSync(demoBooksMigrationPath, 'utf8');
      console.log('Aplicando migración 004_inactivar_fichas_demo.sql...');
      await pool.query(demoBooksSql);
      console.log('✅ Fichas demo anteriores ocultadas correctamente.');
    }

    if (fs.existsSync(seedPath)) {
      const seedSql = fs.readFileSync(seedPath, 'utf8');
      console.log('Aplicando seed de datos de ejemplo...');
      await pool.query(seedSql);
      console.log('✅ Seed aplicado correctamente.');
    }

    // Verificación rápida: contar tablas
    const result = await pool.query(`
      SELECT table_name FROM information_schema.tables
      WHERE table_schema = 'public'
      ORDER BY table_name
    `);
    console.log(`\nTablas creadas (${result.rows.length}):`);
    result.rows.forEach(row => console.log(`  - ${row.table_name}`));
  } catch (err) {
    console.error('❌ Error aplicando la migración:', err.message);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

aplicar();
