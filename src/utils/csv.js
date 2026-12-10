/**
 * Parser CSV síncrono y sin dependencias.
 * Soporta campos entre comillas, comas y saltos de línea dentro de comillas,
 * comillas escapadas ("") y finales de línea CRLF o LF.
 */

/**
 * Convierte el texto CSV en una matriz de filas y columnas.
 * @param {string} texto
 * @returns {string[][]}
 */
export function parsearCsv(texto) {
  if (typeof texto !== 'string') {
    throw new TypeError('El CSV debe ser una cadena de texto');
  }

  // Quitar BOM si el archivo se guardó desde Excel.
  const contenido = texto.replace(/^\uFEFF/, '');
  const filas = [];
  let fila = [];
  let campo = '';
  let entreComillas = false;

  for (let i = 0; i < contenido.length; i++) {
    const caracter = contenido[i];

    if (entreComillas) {
      if (caracter === '"') {
        if (contenido[i + 1] === '"') {
          campo += '"';
          i++;
        } else {
          entreComillas = false;
        }
      } else {
        campo += caracter;
      }
      continue;
    }

    if (caracter === '"' && campo.length === 0) {
      entreComillas = true;
    } else if (caracter === ',') {
      fila.push(campo);
      campo = '';
    } else if (caracter === '\n') {
      fila.push(campo);
      filas.push(fila);
      fila = [];
      campo = '';
    } else if (caracter === '\r') {
      // Se ignora: el salto se procesa con \n.
    } else {
      campo += caracter;
    }
  }

  if (campo.length > 0 || fila.length > 0) {
    fila.push(campo);
    filas.push(fila);
  }

  // Descartar filas totalmente vacías (líneas en blanco).
  return filas.filter((f) => f.some((valor) => valor.trim() !== ''));
}

/**
 * Convierte un valor de celda en booleano.
 * @param {string} valor
 * @param {boolean} porDefecto
 * @returns {boolean}
 */
export function aBooleano(valor, porDefecto = true) {
  if (valor === undefined || valor === null || valor === '') return porDefecto;
  const normalizado = String(valor).trim().toLowerCase();
  if (['true', '1', 'si', 'sí', 's', 'yes', 'y'].includes(normalizado)) return true;
  if (['false', '0', 'no', 'n'].includes(normalizado)) return false;
  return porDefecto;
}

/**
 * Convierte una celda en entero o null.
 * @param {string} valor
 * @returns {number|null}
 */
export function aEntero(valor) {
  if (valor === undefined || valor === null || String(valor).trim() === '') return null;
  const numero = Number(String(valor).trim());
  return Number.isInteger(numero) ? numero : null;
}
