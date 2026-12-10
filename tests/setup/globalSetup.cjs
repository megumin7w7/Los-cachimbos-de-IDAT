// Prepara el esquema de la base desechable una sola vez por ejecución de Jest.
// Si las tablas no existen, aplica la migración; el seed se reinicia en cada suite.
const fs = require('node:fs');
const path = require('node:path');
const { Client } = require('pg');

const URL_POR_DEFECTO = 'postgresql://postgres@127.0.0.1:55432/biblioteca_pruebas';

module.exports = async function globalSetup() {
  const url = process.env.TEST_DATABASE_URL || URL_POR_DEFECTO;
  const host = new URL(url).hostname;
  if (!['localhost', '127.0.0.1', '::1'].includes(host)) {
    throw new Error(`Base de pruebas no local rechazada: ${host}`);
  }

  const cliente = new Client({ connectionString: url });
  await cliente.connect();
  try {
    const existente = await cliente.query("SELECT to_regclass('public.usuarios') AS tabla");
    if (!existente.rows[0].tabla) {
      const ruta = path.join(process.cwd(), 'db', 'migrations', '001_esquema.sql');
      const sql = fs.readFileSync(ruta, 'utf8');
      await cliente.query(sql);
      console.log('Esquema de pruebas creado desde db/migrations/001_esquema.sql');
    }

    const rutaGoogle = path.join(process.cwd(), 'db', 'migrations', '002_google_auth.sql');
    const sqlGoogle = fs.readFileSync(rutaGoogle, 'utf8');
    await cliente.query(sqlGoogle);
  } finally {
    await cliente.end();
  }
};
