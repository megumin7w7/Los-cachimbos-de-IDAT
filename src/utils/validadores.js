/**
 * Validadores síncronos para ISBN, fechas, formatos, UUID y datos de libros.
 * Se usan tanto en el hilo principal como dentro de worker_threads.
 * No acceden a red ni a base de datos: son funciones puras y rápidas.
 */

/**
 * Validar ISBN-13 (formato estándar).
 * Acepta guiones y espacios, pero valida el dígito de control.
 * @param {string} isbn
 * @returns {boolean}
 */
export function validarISBN(isbn) {
  if (typeof isbn !== 'string') return false;

  const limpio = isbn.replace(/[-\s]/g, '');
  if (limpio.length !== 13 || !/^\d+$/.test(limpio)) return false;

  let suma = 0;
  for (let i = 0; i < 12; i++) {
    const digito = Number.parseInt(limpio.charAt(i), 10);
    suma += i % 2 === 0 ? digito : digito * 3;
  }

  const digitoControl = (10 - (suma % 10)) % 10;
  return digitoControl === Number.parseInt(limpio.charAt(12), 10);
}

/**
 * Validar formato de fecha (YYYY-MM-DD) y que exista en el calendario.
 * @param {string} fecha
 * @returns {boolean}
 */
export function validarFecha(fecha) {
  if (!fecha || typeof fecha !== 'string') return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;

  const [anio, mes, dia] = fecha.split('-').map(Number);
  if (anio < 1000 || anio > 2999 || mes < 1 || mes > 12 || dia < 1 || dia > 31) {
    return false;
  }

  const diasPorMes = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (mes === 2) {
    const esBisiesto = anio % 4 === 0 && (anio % 100 !== 0 || anio % 400 === 0);
    return dia <= (esBisiesto ? 29 : 28);
  }

  return dia <= diasPorMes[mes - 1];
}

/**
 * Validar que una fecha no sea posterior a otra.
 * @param {string} fechaInicial
 * @param {string} fechaFinal
 * @returns {boolean}
 */
export function validarRangoFechas(fechaInicial, fechaFinal) {
  if (!validarFecha(fechaInicial) || !validarFecha(fechaFinal)) return false;
  const [a1, m1, d1] = fechaInicial.split('-').map(Number);
  const [a2, m2, d2] = fechaFinal.split('-').map(Number);
  return new Date(a1, m1 - 1, d1).getTime() <= new Date(a2, m2 - 1, d2).getTime();
}

/**
 * Validar formato básico de correo electrónico.
 * @param {string} email
 * @returns {boolean}
 */
export function validarEmail(email) {
  if (!email || typeof email !== 'string') return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/**
 * Validar UUID versión 4 o variantes aceptadas por PostgreSQL.
 * @param {string} uuid
 * @returns {boolean}
 */
export function validarUUID(uuid) {
  if (typeof uuid !== 'string') return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    uuid
  );
}

/**
 * Validar que un string no esté vacío.
 * @param {string} str
 * @returns {boolean}
 */
export function noVacio(str) {
  return typeof str === 'string' && str.trim().length > 0;
}

/**
 * Validar número entero positivo.
 * @param {unknown} n
 * @returns {boolean}
 */
export function enteroPositivo(n) {
  return Number.isInteger(n) && n > 0;
}

/**
 * Validar número entero no negativo.
 * @param {unknown} n
 * @returns {boolean}
 */
export function enteroNoNegativo(n) {
  return Number.isInteger(n) && n >= 0;
}

/**
 * Validar URL http/https.
 * @param {string} valor
 * @returns {boolean}
 */
export function validarURL(valor) {
  if (typeof valor !== 'string' || !valor.trim()) return false;
  try {
    const url = new URL(valor);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Validar los datos mínimos de un libro (usado por la importación CSV).
 * @param {object} libro
 * @returns {{ valido: boolean, errores: string[] }}
 */
export function validarLibro(libro) {
  const errores = [];
  if (!libro || typeof libro !== 'object') {
    return { valido: false, errores: ['La fila no contiene datos'] };
  }

  if (!noVacio(libro.titulo)) errores.push('El título es obligatorio');
  if (!noVacio(libro.isbn)) {
    errores.push('El ISBN es obligatorio');
  } else if (!validarISBN(libro.isbn)) {
    errores.push('El ISBN no es válido (debe ser ISBN-13 con dígito de control correcto)');
  }

  if (!validarUUID(libro.autor_id)) errores.push('El autor no es un UUID válido');
  if (!validarUUID(libro.categoria_id)) errores.push('La categoría no es un UUID válido');

  if (!enteroPositivo(libro.copias_totales)) {
    errores.push('Las copias totales deben ser un entero mayor que cero');
  }
  if (!enteroNoNegativo(libro.copias_disponibles)) {
    errores.push('Las copias disponibles deben ser un entero no negativo');
  } else if (
    enteroPositivo(libro.copias_totales) &&
    libro.copias_disponibles > libro.copias_totales
  ) {
    errores.push('Las copias disponibles no pueden superar a las copias totales');
  }

  if (libro.anio_publicacion !== null && libro.anio_publicacion !== undefined) {
    const anioMaximo = new Date().getFullYear() + 1;
    if (!Number.isInteger(libro.anio_publicacion) || libro.anio_publicacion < 1000 || libro.anio_publicacion > anioMaximo) {
      errores.push(`El año de publicación debe estar entre 1000 y ${anioMaximo}`);
    }
  }

  if (libro.portada_url && !validarURL(libro.portada_url)) {
    errores.push('La URL de portada no es válida');
  }

  return { valido: errores.length === 0, errores };
}
