import { pool } from '../db/pool.js';
import { AppError } from '../utils/AppError.js';
import { procesarCsvLibros } from '../utils/importadorCsv.js';
import { obtenerPoolImportacion } from '../workers/pool.js';

const LIMITE_BYTES = 5 * 1024 * 1024;
const COLUMNAS_INSERT = [
  'isbn',
  'titulo',
  'autor_id',
  'categoria_id',
  'anio_publicacion',
  'editorial',
  'descripcion',
  'portada_url',
  'copias_totales',
  'copias_disponibles',
  'activo',
];

/**
 * Inserta un lote de libros en una única transacción.
 * Antes de insertar descarta los ISBN que ya existen en la base.
 */
async function insertarLote(filas) {
  const cliente = await pool.connect();
  try {
    await cliente.query('BEGIN');

    const isbns = filas.map((fila) => fila.isbn);
    const existentes = await cliente.query(
      'SELECT isbn FROM libros WHERE isbn = ANY($1::text[])',
      [isbns]
    );
    const conjuntoExistentes = new Set(existentes.rows.map((fila) => fila.isbn));
    const nuevas = filas.filter((fila) => !conjuntoExistentes.has(fila.isbn));
    const duplicadas = filas.length - nuevas.length;

    if (nuevas.length > 0) {
      const valores = [];
      const marcadores = nuevas.map((fila, indiceFila) => {
        const base = indiceFila * COLUMNAS_INSERT.length;
        valores.push(
          fila.isbn,
          fila.titulo,
          fila.autor_id,
          fila.categoria_id,
          fila.anio_publicacion,
          fila.editorial,
          fila.descripcion,
          fila.portada_url,
          fila.copias_totales,
          fila.copias_disponibles,
          fila.activo
        );
        return `(${COLUMNAS_INSERT.map((_, indiceColumna) => `$${base + indiceColumna + 1}`).join(', ')})`;
      });

      await cliente.query(
        `INSERT INTO libros (${COLUMNAS_INSERT.join(', ')}) VALUES ${marcadores.join(', ')}`,
        valores
      );
    }

    await cliente.query('COMMIT');
    return { insertados: nuevas.length, duplicados: duplicadas };
  } catch (error) {
    await cliente.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    cliente.release();
  }
}

/**
 * Procesa el CSV en el hilo principal.
 * Se usa en entornos serverless donde el archivo del worker no está disponible.
 */
function procesarCsvLocal(texto) {
  try {
    return procesarCsvLibros(texto, { loteSize: 100 });
  } catch (error) {
    throw new AppError(`No se pudo procesar el CSV: ${error.message}`, 500);
  }
}

/**
 * Procesa el CSV en un worker o en el hilo principal según el entorno.
 * - IMPORTACION_EN_WORKER=false: siempre en el hilo principal.
 * - IMPORTACION_EN_WORKER=true: exige el worker; si falla, responde 500.
 * - Sin variable: intenta el worker y, si no está disponible, usa el hilo principal.
 */
async function procesarTexto(texto) {
  const modo = process.env.IMPORTACION_EN_WORKER;

  if (modo === 'false') {
    return { procesado: procesarCsvLocal(texto), modoProcesamiento: 'hilo-principal' };
  }

  try {
    const procesado = await obtenerPoolImportacion().ejecutar(
      'procesarCsv',
      { texto, loteSize: 100 },
      { tiempoLimiteMs: 120000 }
    );
    return { procesado, modoProcesamiento: 'worker' };
  } catch (errorWorker) {
    if (modo === 'true') {
      throw new AppError(`No se pudo procesar el CSV: ${errorWorker.message}`, 500);
    }

    // Respaldo para Vercel y otros entornos donde el worker no se empaqueta.
    const procesado = procesarCsvLocal(texto);
    console.warn(
      `⚠️ Worker de importación no disponible (${errorWorker.message}); ` +
        'se procesó el CSV en el hilo principal.'
    );
    return { procesado, modoProcesamiento: 'hilo-principal (respaldo)' };
  }
}

export const importacionService = {
  /**
   * Procesa el CSV en un worker y luego inserta los lotes con Promise.allSettled.
   * @param {string} texto
   */
  async importarCsv(texto) {
    if (typeof texto !== 'string' || texto.trim() === '') {
      throw new AppError('El archivo CSV está vacío', 400);
    }

    const bytes = Buffer.byteLength(texto, 'utf8');
    if (bytes > LIMITE_BYTES) {
      throw new AppError('El archivo CSV supera el límite de 5 MB', 413);
    }

    const { procesado, modoProcesamiento } = await procesarTexto(texto);

    const asentamientos = await Promise.allSettled(
      procesado.lotes.map((lote) => insertarLote(lote.filas))
    );

    let insertados = 0;
    let duplicados = 0;
    let lotesFallidos = 0;
    const lotes = asentamientos.map((asentamiento, indice) => {
      if (asentamiento.status === 'fulfilled') {
        insertados += asentamiento.value.insertados;
        duplicados += asentamiento.value.duplicados;
        return {
          lote: indice + 1,
          estado: 'ok',
          insertados: asentamiento.value.insertados,
          duplicados: asentamiento.value.duplicados,
        };
      }

      lotesFallidos += 1;
      return {
        lote: indice + 1,
        estado: 'error',
        insertados: 0,
        error: asentamiento.reason?.message || 'Error al insertar el lote',
        codigo: asentamiento.reason?.code || null,
      };
    });

    return {
      totalFilas: procesado.totalFilas,
      filasValidas: procesado.filasValidas,
      filasInvalidas: procesado.filasInvalidas,
      insertados,
      duplicados,
      lotesFallidos,
      modoProcesamiento,
      lotes,
      erroresValidacion: procesado.errores.slice(0, 50),
      erroresValidacionTotal: procesado.errores.length,
    };
  },
};
