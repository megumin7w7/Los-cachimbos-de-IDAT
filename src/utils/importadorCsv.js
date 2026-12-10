import { aBooleano, aEntero, parsearCsv } from './csv.js';
import { validarLibro } from './validadores.js';

// Columnas que debe traer el encabezado del CSV.
const COLUMNAS_OBLIGATORIAS = ['isbn', 'titulo', 'autor_id', 'categoria_id', 'copias_totales'];

// Límite defensivo para no aceptar archivos con millones de filas.
const MAX_FILAS = 10000;

/**
 * Procesa y valida un CSV de libros de forma totalmente síncrona.
 * Está pensado para ejecutarse dentro de un worker_thread.
 *
 * @param {string} texto - Contenido del archivo CSV.
 * @param {{ loteSize?: number, maxFilas?: number }} opciones
 * @returns {{
 *   totalFilas: number,
 *   filasValidas: number,
 *   filasInvalidas: number,
 *   lotes: Array<{ indice: number, filas: object[] }>,
 *   errores: Array<{ linea: number, isbn: string, motivos: string[] }>
 * }}
 */
export function procesarCsvLibros(texto, { loteSize = 100, maxFilas = MAX_FILAS } = {}) {
  if (typeof texto !== 'string' || texto.trim() === '') {
    throw new Error('El archivo CSV está vacío');
  }

  const filas = parsearCsv(texto);
  if (filas.length < 2) {
    throw new Error('El CSV debe incluir un encabezado y al menos una fila de datos');
  }

  const encabezado = filas[0].map((columna) => columna.trim().toLowerCase());
  if (new Set(encabezado).size !== encabezado.length) {
    throw new Error('El encabezado del CSV tiene columnas duplicadas');
  }

  const faltantes = COLUMNAS_OBLIGATORIAS.filter((columna) => !encabezado.includes(columna));
  if (faltantes.length > 0) {
    throw new Error(`Faltan columnas obligatorias en el CSV: ${faltantes.join(', ')}`);
  }

  const datos = filas.slice(1);
  if (datos.length > maxFilas) {
    throw new Error(`El CSV supera el máximo de ${maxFilas} filas`);
  }

  const indice = Object.fromEntries(encabezado.map((columna, posicion) => [columna, posicion]));
  const isbnsVistos = new Set();
  const validas = [];
  const errores = [];

  datos.forEach((fila, posicion) => {
    const linea = posicion + 2; // +1 por el encabezado, +1 porque las líneas empiezan en 1
    const valor = (columna) => {
      const posicionColumna = indice[columna];
      return posicionColumna === undefined ? '' : String(fila[posicionColumna] ?? '').trim();
    };

    const isbn = valor('isbn').replace(/[-\s]/g, '');
    const copiasTotales = aEntero(valor('copias_totales'));
    const copiasDisponiblesTexto = valor('copias_disponibles');
    const copiasDisponibles =
      copiasDisponiblesTexto === '' ? copiasTotales : aEntero(copiasDisponiblesTexto);

    const libro = {
      isbn,
      titulo: valor('titulo'),
      autor_id: valor('autor_id').toLowerCase(),
      categoria_id: valor('categoria_id').toLowerCase(),
      anio_publicacion: aEntero(valor('anio_publicacion')),
      editorial: valor('editorial') || null,
      descripcion: valor('descripcion') || null,
      portada_url: valor('portada_url') || null,
      copias_totales: copiasTotales,
      copias_disponibles: copiasDisponibles,
      activo: aBooleano(valor('activo'), true),
    };

    const validacion = validarLibro(libro);
    const motivos = [...validacion.errores];

    if (validacion.valido && isbnsVistos.has(isbn)) {
      motivos.push('El ISBN está duplicado dentro del archivo');
    }

    if (motivos.length > 0) {
      errores.push({ linea, isbn: libro.isbn, motivos });
      return;
    }

    isbnsVistos.add(isbn);
    validas.push(libro);
  });

  const lotes = [];
  for (let i = 0; i < validas.length; i += loteSize) {
    lotes.push({
      indice: lotes.length + 1,
      filas: validas.slice(i, i + loteSize),
    });
  }

  return {
    totalFilas: datos.length,
    filasValidas: validas.length,
    filasInvalidas: errores.length,
    lotes,
    errores,
  };
}
