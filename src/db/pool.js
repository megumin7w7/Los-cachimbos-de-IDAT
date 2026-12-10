import { Pool } from 'pg';
import { env } from '../config/env.js';

// Las conexiones locales (incluida la base desechable de pruebas) no usan SSL.
// Las conexiones remotas, como Supabase, sí lo exigen.
const hostBaseDatos = new URL(env.DATABASE_URL).hostname;
const esBaseLocal = ['localhost', '127.0.0.1', '::1'].includes(hostBaseDatos);

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  ssl: esBaseLocal ? false : { rejectUnauthorized: false },
  max: 10, // Pool pequeño para evitar agotar conexiones en Vercel
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

pool.on('connect', () => {
  // Conexión establecida
});

pool.on('error', (err) => {
  console.error('❌ Error inesperado en el pool de pg:', err.message);
});

export default pool;
