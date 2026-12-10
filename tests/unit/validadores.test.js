import {
  validarISBN,
  validarFecha,
  validarRangoFechas,
  validarEmail,
  validarUUID,
  noVacio,
  enteroPositivo,
  enteroNoNegativo,
  validarURL,
  validarLibro,
} from '../../src/utils/validadores.js';

const AUTOR = 'ab2873c3-756f-4e7d-9bcc-d7358faddc39';
const CATEGORIA = 'd70c705e-707b-4017-86fc-55eea0daf829';
const LIBRO_VALIDO = {
  isbn: '9788499999999',
  titulo: 'Libro de prueba',
  autor_id: AUTOR,
  categoria_id: CATEGORIA,
  anio_publicacion: 2024,
  copias_totales: 3,
  copias_disponibles: 2,
  portada_url: 'https://example.com/portada.jpg',
};

describe('validadores síncronos', () => {
  describe('validarISBN', () => {
    test('acepta ISBN-13 con dígito de control correcto, con o sin guiones', () => {
      expect(validarISBN('9780306406157')).toBe(true);
      expect(validarISBN('978-0-306-40615-7')).toBe(true);
      expect(validarISBN('978 8499999999')).toBe(true);
    });

    test('rechaza dígito de control incorrecto, longitud o caracteres inválidos', () => {
      expect(validarISBN('9780306406158')).toBe(false);
      expect(validarISBN('123')).toBe(false);
      expect(validarISBN('978030640615X')).toBe(false);
      expect(validarISBN(null)).toBe(false);
      expect(validarISBN(1234567890123)).toBe(false);
    });
  });

  describe('fechas', () => {
    test('valida fechas reales y años bisiestos', () => {
      expect(validarFecha('2024-02-29')).toBe(true);
      expect(validarFecha('2023-02-28')).toBe(true);
      expect(validarFecha('2000-02-29')).toBe(true);
      expect(validarFecha('1900-02-28')).toBe(true);
    });

    test('rechaza fechas imposibles o con formato incorrecto', () => {
      expect(validarFecha('2023-02-29')).toBe(false);
      expect(validarFecha('1900-02-29')).toBe(false);
      expect(validarFecha('2024-04-31')).toBe(false);
      expect(validarFecha('2024-13-01')).toBe(false);
      expect(validarFecha('0999-01-01')).toBe(false);
      expect(validarFecha('01/01/2024')).toBe(false);
      expect(validarFecha('')).toBe(false);
      expect(validarFecha(undefined)).toBe(false);
    });

    test('compara rangos de fechas', () => {
      expect(validarRangoFechas('2024-01-01', '2024-01-01')).toBe(true);
      expect(validarRangoFechas('2024-01-01', '2024-01-02')).toBe(true);
      expect(validarRangoFechas('2024-02-01', '2024-01-31')).toBe(false);
      expect(validarRangoFechas('2024-01-01', 'no-es-fecha')).toBe(false);
    });
  });

  test('validarEmail acepta correos razonables y rechaza el resto', () => {
    expect(validarEmail('persona@biblioteca.com')).toBe(true);
    expect(validarEmail('a.b+c@sub.dominio.es')).toBe(true);
    expect(validarEmail('sin-arroba')).toBe(false);
    expect(validarEmail('a@b')).toBe(false);
    expect(validarEmail('')).toBe(false);
    expect(validarEmail(null)).toBe(false);
  });

  test('validarUUID acepta UUID válidos y rechaza otros textos', () => {
    expect(validarUUID(AUTOR)).toBe(true);
    expect(validarUUID('00000000-0000-4000-8000-000000000000')).toBe(true);
    expect(validarUUID('no-es-uuid')).toBe(false);
    expect(validarUUID('00000000-0000-0000-0000-000000000000')).toBe(false);
    expect(validarUUID(null)).toBe(false);
  });

  test('noVacio y enteros', () => {
    expect(noVacio('texto')).toBe(true);
    expect(noVacio('   ')).toBe(false);
    expect(noVacio(123)).toBe(false);
    expect(enteroPositivo(1)).toBe(true);
    expect(enteroPositivo(0)).toBe(false);
    expect(enteroPositivo(1.5)).toBe(false);
    expect(enteroNoNegativo(0)).toBe(true);
    expect(enteroNoNegativo(-1)).toBe(false);
  });

  test('validarURL solo admite http y https', () => {
    expect(validarURL('https://example.com/libro')).toBe(true);
    expect(validarURL('http://example.com')).toBe(true);
    expect(validarURL('ftp://example.com')).toBe(false);
    expect(validarURL('example.com')).toBe(false);
    expect(validarURL('')).toBe(false);
  });

  describe('validarLibro', () => {
    test('acepta un libro completo', () => {
      expect(validarLibro(LIBRO_VALIDO)).toEqual({ valido: true, errores: [] });
    });

    test('acumula todos los errores de una fila inválida', () => {
      const resultado = validarLibro({
        isbn: '9780306406158',
        titulo: '   ',
        autor_id: 'no-es-uuid',
        categoria_id: 'tampoco',
        anio_publicacion: 999,
        copias_totales: 0,
        copias_disponibles: 5,
        portada_url: 'ftp://example.com',
      });
      expect(resultado.valido).toBe(false);
      expect(resultado.errores).toEqual(
        expect.arrayContaining([
          'El título es obligatorio',
          expect.stringContaining('ISBN no es válido'),
          'El autor no es un UUID válido',
          'La categoría no es un UUID válido',
          expect.stringContaining('copias totales'),
          expect.stringContaining('año de publicación'),
          'La URL de portada no es válida',
        ])
      );
    });

    test('detecta copias disponibles mayores que las totales', () => {
      const resultado = validarLibro({
        ...LIBRO_VALIDO,
        copias_totales: 2,
        copias_disponibles: 3,
      });
      expect(resultado.errores).toContain(
        'Las copias disponibles no pueden superar a las copias totales'
      );
    });

    test('rechaza valores no objeto y año futuro', () => {
      expect(validarLibro(null)).toEqual({ valido: false, errores: ['La fila no contiene datos'] });
      const anioFuturo = new Date().getFullYear() + 2;
      expect(validarLibro({ ...LIBRO_VALIDO, anio_publicacion: anioFuturo }).valido).toBe(false);
    });

    test('acepta año y portada opcionales', () => {
      const { anio_publicacion, portada_url, ...resto } = LIBRO_VALIDO;
      expect(validarLibro(resto).valido).toBe(true);
    });
  });
});
