import { parentPort } from 'node:worker_threads';

// Worker de prueba: responde a sumas y a un tipo desconocido.
parentPort.on('message', ({ id, tipo, datos } = {}) => {
  if (tipo === 'sumar') {
    parentPort.postMessage({ id, ok: true, resultado: datos.a + datos.b });
    return;
  }
  parentPort.postMessage({ id, ok: false, error: `Tipo no soportado: ${tipo}` });
});
