import { Worker } from 'node:worker_threads';
import os from 'node:os';

/**
 * Crea un pool de worker_threads con cola FIFO, tiempo límite por tarea
 * y recuperación ante fallos.
 *
 * Los workers se crean de forma perezosa: un worker que falla solo se
 * reemplaza cuando hay una tarea nueva en la cola. Así un worker que
 * revienta al arrancar no genera un bucle infinito de recreaciones.
 *
 * @param {string|URL} rutaWorker
 * @param {{ tamanio?: number, tiempoLimiteMs?: number }} opciones
 */
export function crearPool(rutaWorker, { tamanio, tiempoLimiteMs = 15000 } = {}) {
  const tamanoFinal = Math.max(
    1,
    Math.min(8, tamanio ?? Math.min(4, Math.max(1, os.cpus().length - 1)))
  );

  const cola = [];
  const ranuras = Array.from({ length: tamanoFinal }, (_, indice) => ({
    indice,
    worker: null,
    tarea: null,
    cerrando: false,
  }));
  let cerrado = false;
  let siguienteId = 1;

  function asegurarWorker(ranura) {
    if (ranura.worker || cerrado) return;
    const worker = new Worker(rutaWorker);
    ranura.worker = worker;
    ranura.cerrando = false;

    worker.on('message', (mensaje) => alRecibir(ranura, worker, mensaje));
    worker.on('error', (error) => alCaer(ranura, worker, error));
    worker.on('exit', (codigo) => {
      if (ranura.worker !== worker) return;
      alCaer(ranura, worker, new Error(`El worker ${ranura.indice} terminó con código ${codigo}`));
      // Si la salida fue ordenada desde cerrar(), el pool ya está cerrado.
    });
  }

  function despachar() {
    if (cerrado) return;
    for (const ranura of ranuras) {
      if (ranura.tarea || cola.length === 0) continue;

      asegurarWorker(ranura);
      if (!ranura.worker) continue;

      const tarea = cola.shift();
      asignarTarea(ranura, tarea);
    }
  }

  function asignarTarea(ranura, tarea) {
    ranura.tarea = tarea;
    tarea.temporizador = setTimeout(() => {
      if (ranura.tarea !== tarea) return;
      const worker = ranura.worker;
      ranura.tarea = null;
      ranura.worker = null;
      ranura.cerrando = true;
      worker?.terminate().catch(() => {});
      tarea.rechazar(
        new Error(`La tarea superó el tiempo límite de ${tarea.tiempoLimiteMs} ms`)
      );
      despachar();
    }, tarea.tiempoLimiteMs);

    ranura.worker.postMessage({ id: tarea.id, tipo: tarea.tipo, datos: tarea.datos });
  }

  function alRecibir(ranura, worker, mensaje) {
    if (ranura.worker !== worker || ranura.cerrando) return;
    const tarea = ranura.tarea;
    if (!tarea || !mensaje || mensaje.id !== tarea.id) return;

    ranura.tarea = null;
    clearTimeout(tarea.temporizador);

    if (mensaje.ok) {
      tarea.resolver(mensaje.resultado);
    } else {
      tarea.rechazar(new Error(mensaje.error || 'El worker no pudo completar la tarea'));
    }
    despachar();
  }

  function alCaer(ranura, worker, error) {
    if (ranura.worker !== worker) return;
    ranura.worker = null;

    const tarea = ranura.tarea;
    ranura.tarea = null;
    if (tarea) {
      clearTimeout(tarea.temporizador);
      tarea.rechazar(error);
    }

    // No se recrea aquí: la próxima tarea encolada crea un worker nuevo.
    despachar();
  }

  return {
    tamanio: tamanoFinal,

    /**
     * Encola una tarea y devuelve una promesa con su resultado.
     * @param {string} tipo
     * @param {unknown} datos
     * @param {{ tiempoLimiteMs?: number }} opciones
     */
    ejecutar(tipo, datos, { tiempoLimiteMs: limiteTarea = tiempoLimiteMs } = {}) {
      if (cerrado) {
        return Promise.reject(new Error('El pool de workers está cerrado'));
      }
      const id = siguienteId++;
      return new Promise((resolver, rechazar) => {
        cola.push({ id, tipo, datos, resolver, rechazar, tiempoLimiteMs: limiteTarea });
        despachar();
      });
    },

    /**
     * Estado interno útil para diagnósticos y pruebas.
     */
    estado() {
      return {
        cerrado,
        tamanio: tamanoFinal,
        pendientes: cola.length,
        ocupados: ranuras.filter((ranura) => ranura.tarea).length,
        activos: ranuras.filter((ranura) => ranura.worker).length,
      };
    },

    /**
     * Termina todos los workers y rechaza las tareas pendientes.
     */
    async cerrar() {
      if (cerrado) return;
      cerrado = true;

      for (const tarea of cola.splice(0)) {
        clearTimeout(tarea.temporizador);
        tarea.rechazar(new Error('El pool de workers se cerró antes de ejecutar la tarea'));
      }

      await Promise.all(
        ranuras.map(async (ranura) => {
          const worker = ranura.worker;
          if (!worker) return;
          ranura.cerrando = true;
          ranura.worker = null;
          if (ranura.tarea) {
            clearTimeout(ranura.tarea.temporizador);
            ranura.tarea.rechazar(new Error('El pool de workers se cerró'));
            ranura.tarea = null;
          }
          await worker.terminate().catch(() => {});
        })
      );
    },
  };
}

// Pool compartido por la API. Se crea de forma perezosa para no arrancar
// hilos en procesos que solo importan el módulo (por ejemplo, las pruebas).
const RUTA_WORKER_IMPORTACION = new URL('./importarLibros.worker.js', import.meta.url);
let poolImportacion = null;

export function obtenerPoolImportacion() {
  if (!poolImportacion) {
    const configurado = Number.parseInt(process.env.WORKERS_IMPORTACION || '', 10);
    poolImportacion = crearPool(RUTA_WORKER_IMPORTACION, {
      tamanio: Number.isInteger(configurado) && configurado > 0 ? configurado : undefined,
      tiempoLimiteMs: 120000,
    });
  }
  return poolImportacion;
}

export async function cerrarPoolImportacion() {
  if (!poolImportacion) return;
  await poolImportacion.cerrar();
  poolImportacion = null;
}
