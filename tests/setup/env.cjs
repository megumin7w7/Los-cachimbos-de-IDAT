// Entorno de pruebas: se ejecuta antes de cargar cualquier módulo de src/.
// Fuerza una base local y desechable; nunca la base de producción.
const URL_POR_DEFECTO = 'postgresql://postgres@127.0.0.1:55432/biblioteca_pruebas';
const url = process.env.TEST_DATABASE_URL || URL_POR_DEFECTO;

const host = new URL(url).hostname;
if (!['localhost', '127.0.0.1', '::1'].includes(host)) {
  throw new Error(
    `Las pruebas solo pueden ejecutarse contra PostgreSQL local. Host recibido: ${host}`
  );
}

process.env.DATABASE_URL = url;
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET_TEST || 'secreto-de-pruebas-no-produccion';
process.env.CORS_ORIGIN = '*';
process.env.PORT = '0';
process.env.WORKERS_IMPORTACION = '1';
