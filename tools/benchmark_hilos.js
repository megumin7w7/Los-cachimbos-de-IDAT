/**
 * Benchmark de la Fase 4.
 * Compara el procesamiento del CSV en el hilo principal frente al worker:
 * - tiempo total
 * - retraso máximo y medio del event loop (perf_hooks)
 *
 * Uso: node tools/benchmark_hilos.js
 * Genera docs/pruebas/benchmark_hilos.md
 */
import { writeFile, mkdir } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { procesarCsvLibros } from '../src/utils/importadorCsv.js';
import { crearPool } from '../src/workers/pool.js';

const FILAS = 5000;
const LOTE_SIZE = 100;
const RUTA_DOC = fileURLToPath(new URL('../docs/pruebas/benchmark_hilos.md', import.meta.url));
const RUTA_WORKER = new URL('../src/workers/importarLibros.worker.js', import.meta.url);

function calcularDigitoControl(primeros12) {
  let suma = 0;
  for (let i = 0; i < 12; i++) {
    const digito = Number(primeros12[i]);
    suma += i % 2 === 0 ? digito : digito * 3;
  }
  return (10 - (suma % 10)) % 10;
}

function generarIsbn(indice) {
  const primeros12 = `978${String(indice).padStart(9, '0')}`;
  return primeros12 + calcularDigitoControl(primeros12);
}

function generarCsv(filas) {
  const encabezado =
    'isbn,titulo,autor_id,categoria_id,anio_publicacion,editorial,descripcion,portada_url,copias_totales,copias_disponibles,activo';
  const lineas = [encabezado];
  for (let i = 1; i <= filas; i++) {
    lineas.push(
      [
        generarIsbn(i),
        `Libro de prueba ${i}`,
        '00000000-0000-4000-8000-000000000001',
        '00000000-0000-4000-8000-000000000002',
        2000 + (i % 25),
        `Editorial ${i % 50}`,
        `Descripción del libro ${i} para el benchmark de importación`,
        '',
        3 + (i % 5),
        3 + (i % 5),
        'true',
      ].join(',')
    );
  }
  return lineas.join('\n');
}

async function medir(nombre, ejecutar) {
  // Latido cada 10 ms: si el event loop se bloquea, el hueco real supera
  // los 10 ms y queda registrado como retraso.
  let retrasoMaximo = 0;
  let sumaRetrasos = 0;
  let muestras = 0;
  let ultimoLatido = performance.now();
  const intervalo = setInterval(() => {
    const ahora = performance.now();
    const retraso = Math.max(0, ahora - ultimoLatido - 10);
    retrasoMaximo = Math.max(retrasoMaximo, retraso);
    sumaRetrasos += retraso;
    muestras += 1;
    ultimoLatido = ahora;
  }, 10);

  const inicio = performance.now();
  try {
    const resultado = await ejecutar();
    const duracion = performance.now() - inicio;
    // Dejar que el latido registre el bloqueo aunque la promesa se resuelva
    // en una microtarea (caso síncrono).
    await new Promise((resolver) => setTimeout(resolver, 40));
    return {
      nombre,
      duracionMs: Number(duracion.toFixed(1)),
      retrasoMaximoMs: Number(retrasoMaximo.toFixed(1)),
      retrasoMedioMs: Number((muestras ? sumaRetrasos / muestras : 0).toFixed(1)),
      filasValidas: resultado.filasValidas,
      lotes: resultado.lotes.length,
    };
  } finally {
    clearInterval(intervalo);
  }
}

async function main() {
  console.log(`Generando ${FILAS} filas CSV…`);
  const csv = generarCsv(FILAS);
  console.log(`Tamaño del CSV: ${(Buffer.byteLength(csv, 'utf8') / 1024).toFixed(1)} KB`);

  const hiloPrincipal = await medir('Hilo principal (síncrono)', () =>
    Promise.resolve(procesarCsvLibros(csv, { loteSize: LOTE_SIZE }))
  );

  const pool = crearPool(RUTA_WORKER, { tamanio: 1, tiempoLimiteMs: 120000 });
  try {
    // Calentamiento para que el worker cargue sus módulos antes de medir.
    await pool.ejecutar(
      'procesarCsv',
      { texto: generarCsv(100), loteSize: LOTE_SIZE },
      { tiempoLimiteMs: 30000 }
    );

    const conWorker = await medir('Worker thread', () =>
      pool.ejecutar(
        'procesarCsv',
        { texto: csv, loteSize: LOTE_SIZE },
        { tiempoLimiteMs: 120000 }
      )
    );

    const reduccion = (
      ((hiloPrincipal.retrasoMaximoMs - conWorker.retrasoMaximoMs) /
        Math.max(hiloPrincipal.retrasoMaximoMs, 1)) *
      100
    ).toFixed(1);

    const lineas = [
      '# Benchmark de hilos — Fase 4',
      '',
      `- **Fecha:** ${new Date().toISOString().slice(0, 10)}`,
      `- **Node:** ${process.version}`,
      `- **Núcleos:** ${os.cpus().length}`,
      `- **Filas procesadas:** ${FILAS}`,
      `- **Tamaño del CSV:** ${(Buffer.byteLength(csv, 'utf8') / 1024).toFixed(1)} KB`,
      '',
      'El benchmark mide el parseo y la validación del CSV, que es la parte intensiva de CPU.',
      'La inserción en PostgreSQL es común a ambos modos y se excluye para aislar el bloqueo del event loop.',
      '',
      '| Modo | Duración total | Retraso máximo del event loop | Retraso medio | Filas válidas |',
      '| --- | ---: | ---: | ---: | ---: |',
      `| Hilo principal (síncrono) | ${hiloPrincipal.duracionMs} ms | ${hiloPrincipal.retrasoMaximoMs} ms | ${hiloPrincipal.retrasoMedioMs} ms | ${hiloPrincipal.filasValidas} |`,
      `| Worker thread | ${conWorker.duracionMs} ms | ${conWorker.retrasoMaximoMs} ms | ${conWorker.retrasoMedioMs} ms | ${conWorker.filasValidas} |`,
      '',
      `El worker reduce el retraso máximo del event loop en un **${reduccion} %**.`,
      '',
      'Con el hilo principal, el servidor no puede atender otras peticiones mientras procesa el CSV.',
      'Con el worker, el event loop sigue libre y la API responde durante la importación.',
      '',
      '> Medición generada por `tools/benchmark_hilos.js` con un latido de 10 ms basado en `perf_hooks.performance.now()`.',
      '',
    ];

    await mkdir(path.dirname(RUTA_DOC), { recursive: true });
    await writeFile(RUTA_DOC, lineas.join('\n'), 'utf8');

    console.log('');
    console.log('Modo                      Duración    Retraso máx.   Retraso medio');
    console.log('------------------------  ---------   ------------   -------------');
    for (const fila of [hiloPrincipal, conWorker]) {
      console.log(
        `${fila.nombre.padEnd(24)}  ${String(fila.duracionMs).padStart(7)} ms   ${String(
          fila.retrasoMaximoMs
        ).padStart(8)} ms   ${String(fila.retrasoMedioMs).padStart(9)} ms`
      );
    }
    console.log('');
    console.log(`Reducción del bloqueo máximo: ${reduccion} %`);
    console.log(`Documento escrito en ${RUTA_DOC}`);
  } finally {
    await pool.cerrar();
  }
}

main().catch((error) => {
  console.error('El benchmark falló:', error);
  process.exitCode = 1;
});
