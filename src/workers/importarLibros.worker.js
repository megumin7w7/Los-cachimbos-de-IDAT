import { parentPort } from 'node:worker_threads';
import { procesarCsvLibros } from '../utils/importadorCsv.js';

/**
 * Worker de importación: recibe el texto CSV, lo parsea y valida,
 * y devuelve los lotes listos para insertar. No accede a PostgreSQL:
 * la inserción transaccional la hace el hilo principal.
 */
parentPort.on('message', ({ id, tipo, datos } = {}) => {
  try {
    if (tipo !== 'procesarCsv') {
      throw new Error(`Tipo de tarea no soportado: ${tipo}`);
    }
    if (!datos || typeof datos.texto !== 'string') {
      throw new Error('La tarea no incluye el texto del CSV');
    }

    const resultado = procesarCsvLibros(datos.texto, {
      loteSize: datos.loteSize || 100,
    });
    parentPort.postMessage({ id, ok: true, resultado });
  } catch (error) {
    parentPort.postMessage({ id, ok: false, error: error.message });
  }
});
