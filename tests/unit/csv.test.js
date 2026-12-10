import { parsearCsv, aBooleano, aEntero } from '../../src/utils/csv.js';

describe('parser CSV síncrono', () => {
  test('parsea filas y columnas simples', () => {
    expect(parsearCsv('a,b,c\n1,2,3')).toEqual([
      ['a', 'b', 'c'],
      ['1', '2', '3'],
    ]);
  });

  test('admite comas y saltos de línea dentro de comillas', () => {
    const texto = 'titulo,descripcion\n"Uno, dos","Línea 1\nLínea 2"';
    expect(parsearCsv(texto)).toEqual([
      ['titulo', 'descripcion'],
      ['Uno, dos', 'Línea 1\nLínea 2'],
    ]);
  });

  test('interpreta comillas escapadas', () => {
    expect(parsearCsv('a,b\n"dice ""hola""",fin')).toEqual([
      ['a', 'b'],
      ['dice "hola"', 'fin'],
    ]);
  });

  test('soporta CRLF, BOM y líneas en blanco', () => {
    const texto = '\uFEFFa,b\r\n1,2\r\n\r\n3,4\r\n';
    expect(parsearCsv(texto)).toEqual([
      ['a', 'b'],
      ['1', '2'],
      ['3', '4'],
    ]);
  });

  test('conserva campos vacíos al final de una fila', () => {
    expect(parsearCsv('a,b,c\n1,,3')).toEqual([
      ['a', 'b', 'c'],
      ['1', '', '3'],
    ]);
  });

  test('rechaza valores que no son texto', () => {
    expect(() => parsearCsv(null)).toThrow(TypeError);
    expect(() => parsearCsv(Buffer.from('a,b'))).toThrow(TypeError);
  });

  test('aBooleano normaliza valores habituales y respeta el valor por defecto', () => {
    expect(aBooleano('true')).toBe(true);
    expect(aBooleano('1')).toBe(true);
    expect(aBooleano('Sí')).toBe(true);
    expect(aBooleano('s')).toBe(true);
    expect(aBooleano('false')).toBe(false);
    expect(aBooleano('0')).toBe(false);
    expect(aBooleano('no')).toBe(false);
    expect(aBooleano('')).toBe(true);
    expect(aBooleano(undefined)).toBe(true);
    expect(aBooleano('desconocido', false)).toBe(false);
  });

  test('aEntero convierte enteros y devuelve null para el resto', () => {
    expect(aEntero('42')).toBe(42);
    expect(aEntero(' -7 ')).toBe(-7);
    expect(aEntero('')).toBeNull();
    expect(aEntero(null)).toBeNull();
    expect(aEntero('3.5')).toBeNull();
    expect(aEntero('abc')).toBeNull();
  });
});
