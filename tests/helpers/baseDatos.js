import { readFile } from 'node:fs/promises';
import { pool } from '../../src/db/pool.js';

const TABLAS = [
  'historial_eventos',
  'prestamos',
  'reservas',
  'libros',
  'autores',
  'categorias',
  'usuarios',
];

const RUTA_SEED = new URL('../../db/seed/001_datos_ejemplo.sql', import.meta.url);

/**
 * Deja la base de pruebas en el estado del seed.
 * Solo se usa sobre la base local desechable configurada en tests/setup/env.cjs.
 */
export async function reiniciarBaseDeDatos() {
  await pool.query(`TRUNCATE ${TABLAS.join(', ')} RESTART IDENTITY CASCADE`);
  const seed = await readFile(RUTA_SEED, 'utf8');
  await pool.query(seed);
}
