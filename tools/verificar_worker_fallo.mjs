/**
 * Verificación de la Fase 4: un worker que falla debe rechazar la promesa,
 * no bloquear el proceso y no entrar en un bucle de recreaciones.
 *
 * Uso: node tools/verificar_worker_fallo.mjs
 */
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { crearPool } from '../src/workers/pool.js';

const URL_SALUD = process.env.URL_SALUD || 'http://127.0.0.1:3100/api/health';
const carpeta = await mkdtemp(path.join(tmpdir(), 'biblioteca-worker-fallo-'));
const rutaWorker = path.join(carpeta, 'worker_que_falla.mjs');
await writeFile(
  rutaWorker,
  "throw new Error('fallo simulado al arrancar el worker');\n",
  'utf8'
);

const pool = crearPool(pathToFileURL(rutaWorker), { tamanio: 2, tiempoLimiteMs: 5000 });
let fallos = 0;

try {
  for (let intento = 1; intento <= 2; intento++) {
    try {
      await pool.ejecutar('procesarCsv', { texto: 'isbn,titulo\n' });
      console.log(`FALLO | el intento ${intento} se resolvió y debía rechazarse`);
    } catch (error) {
      fallos += 1;
      console.log(`PASS | intento ${intento} rechazado: ${error.message}`);
    }
  }

  await new Promise((resolver) => setTimeout(resolver, 300));
  const estado = pool.estado();
  console.log('Estado del pool tras los fallos:', JSON.stringify(estado));

  if (estado.pendientes !== 0 || estado.ocupados !== 0) {
    console.log('FALLO | quedaron tareas colgadas en el pool');
  } else {
    console.log('PASS | no quedaron tareas colgadas');
  }
  if (estado.activos > 2) {
    console.log(`FALLO | se recrearon ${estado.activos} workers (posible bucle)`);
  } else {
    console.log(`PASS | no hubo bucle de recreación (workers activos: ${estado.activos})`);
  }

  const respuesta = await fetch(URL_SALUD);
  const cuerpo = await respuesta.text();
  console.log(`PASS | el servidor sigue vivo tras los fallos: ${respuesta.status} ${cuerpo}`);

  process.exitCode = fallos === 2 ? 0 : 1;
} finally {
  await pool.cerrar();
  await rm(carpeta, { recursive: true, force: true });
}
