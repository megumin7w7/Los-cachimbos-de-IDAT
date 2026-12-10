import { createApp } from './app.js';
import { env } from './config/env.js';
import { pool } from './db/pool.js';
import { cerrarPoolImportacion } from './workers/pool.js';

const app = createApp();

const servidor = app.listen(env.PORT, () => {
  console.log(`🚀 Servidor escuchando en http://localhost:${env.PORT}`);
  console.log(`   Entorno: ${env.NODE_ENV}`);
  console.log(`   Health: http://localhost:${env.PORT}/api/health`);
});

// Cierre graceful
async function cerrarAplicacion() {
  await cerrarPoolImportacion();
  await pool.end();
  console.log('Servidor, workers y pool de BD cerrados.');
}

process.on('SIGTERM', async () => {
  console.log('SIGTERM recibido. Cerrando servidor...');
  servidor.close(async () => {
    await cerrarAplicacion();
  });
});

process.on('SIGINT', async () => {
  console.log('SIGINT recibido. Cerrando servidor...');
  servidor.close(async () => {
    await cerrarAplicacion();
  });
});
