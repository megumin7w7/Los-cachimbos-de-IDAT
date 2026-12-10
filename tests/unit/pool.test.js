import { crearPool } from '../../src/workers/pool.js';

const WORKER_OK = new URL('./fixtures/worker_ok.mjs', import.meta.url);
const WORKER_FALLA = new URL('./fixtures/worker_falla.mjs', import.meta.url);
const WORKER_LENTO = new URL('./fixtures/worker_lento.mjs', import.meta.url);

const esperar = (ms) => new Promise((resolver) => setTimeout(resolver, ms));

describe('pool de worker_threads', () => {
  test('ejecuta tareas en paralelo y devuelve sus resultados', async () => {
    const pool = crearPool(WORKER_OK, { tamanio: 2, tiempoLimiteMs: 2000 });
    try {
      const resultados = await Promise.all([
        pool.ejecutar('sumar', { a: 1, b: 2 }),
        pool.ejecutar('sumar', { a: 20, b: 22 }),
        pool.ejecutar('sumar', { a: -1, b: 1 }),
      ]);
      expect(resultados).toEqual([3, 42, 0]);
      expect(pool.tamanio).toBe(2);
      expect(pool.estado()).toMatchObject({ cerrado: false, pendientes: 0, ocupados: 0 });
    } finally {
      await pool.cerrar();
    }
  });

  test('un error de la tarea rechaza solo esa promesa y el worker sigue vivo', async () => {
    const pool = crearPool(WORKER_OK, { tamanio: 1, tiempoLimiteMs: 2000 });
    try {
      await expect(pool.ejecutar('tipo-desconocido', {})).rejects.toThrow('Tipo no soportado');
      await expect(pool.ejecutar('sumar', { a: 2, b: 3 })).resolves.toBe(5);
      expect(pool.estado().activos).toBe(1);
    } finally {
      await pool.cerrar();
    }
  });

  test('un worker que falla al arrancar rechaza la tarea y no entra en bucle', async () => {
    const pool = crearPool(WORKER_FALLA, { tamanio: 2, tiempoLimiteMs: 2000 });
    try {
      await expect(pool.ejecutar('sumar', { a: 1, b: 1 })).rejects.toThrow('fallo simulado');
      await expect(pool.ejecutar('sumar', { a: 1, b: 1 })).rejects.toThrow('fallo simulado');
      await esperar(100);
      expect(pool.estado()).toMatchObject({ pendientes: 0, ocupados: 0, activos: 0 });
    } finally {
      await pool.cerrar();
    }
  });

  test('una tarea que supera el tiempo límite se rechaza y libera la ranura', async () => {
    const pool = crearPool(WORKER_LENTO, { tamanio: 1, tiempoLimiteMs: 100 });
    try {
      await expect(pool.ejecutar('sumar', { a: 1, b: 1 })).rejects.toThrow(
        'superó el tiempo límite de 100 ms'
      );
      expect(pool.estado()).toMatchObject({ pendientes: 0, ocupados: 0, activos: 0 });
    } finally {
      await pool.cerrar();
    }
  });

  test('cerrar rechaza las tareas pendientes y las ejecuciones posteriores', async () => {
    const pool = crearPool(WORKER_LENTO, { tamanio: 1, tiempoLimiteMs: 5000 });
    const primera = pool.ejecutar('sumar', { a: 1, b: 1 });
    const segunda = pool.ejecutar('sumar', { a: 2, b: 2 });
    primera.catch(() => {});
    segunda.catch(() => {});
    await esperar(50);

    await pool.cerrar();
    const resultados = await Promise.allSettled([primera, segunda]);
    expect(resultados.map((resultado) => resultado.status)).toEqual(['rejected', 'rejected']);
    await expect(pool.ejecutar('sumar', { a: 1, b: 1 })).rejects.toThrow('cerrado');
    expect(pool.estado().cerrado).toBe(true);
  });
});
