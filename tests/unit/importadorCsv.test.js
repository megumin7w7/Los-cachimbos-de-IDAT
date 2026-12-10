import { procesarCsvLibros } from '../../src/utils/importadorCsv.js';

const AUTOR = 'ab2873c3-756f-4e7d-9bcc-d7358faddc39';
const CATEGORIA = 'd70c705e-707b-4017-86fc-55eea0daf829';
const ENCABEZADO =
  'isbn,titulo,autor_id,categoria_id,anio_publicacion,editorial,descripcion,portada_url,copias_totales,copias_disponibles,activo';

function fila({ isbn = '9788499999999', titulo = 'Libro', copias = 2 } = {}) {
  return `${isbn},${titulo},${AUTOR},${CATEGORIA},2024,Editorial,Descripción,,${copias},${copias},true`;
}

describe('procesamiento del CSV de libros', () => {
  test('valida filas y agrupa las válidas en lotes', () => {
    const csv = [
      ENCABEZADO,
      fila(),
      fila({ isbn: '9788499999982', titulo: 'Segundo' }),
      '9780000000000,Inválido,no-es-uuid,no-es-uuid,2020,,,,1,1,true',
    ].join('\n');

    const resultado = procesarCsvLibros(csv, { loteSize: 1 });
    expect(resultado.totalFilas).toBe(3);
    expect(resultado.filasValidas).toBe(2);
    expect(resultado.filasInvalidas).toBe(1);
    expect(resultado.lotes).toHaveLength(2);
    expect(resultado.lotes[0].indice).toBe(1);
    expect(resultado.errores[0].linea).toBe(4);
    expect(resultado.errores[0].motivos.length).toBeGreaterThan(0);
  });

  test('normaliza ISBN con guiones y detecta duplicados dentro del archivo', () => {
    const csv = [
      ENCABEZADO,
      fila({ isbn: '978-84-9999-99-9-9' }),
      fila({ isbn: '9788499999999', titulo: 'Duplicado' }),
    ].join('\n');

    const resultado = procesarCsvLibros(csv);
    expect(resultado.filasValidas).toBe(1);
    expect(resultado.errores[0].motivos).toContain('El ISBN está duplicado dentro del archivo');
  });

  test('exige encabezado y columnas obligatorias', () => {
    expect(() => procesarCsvLibros('')).toThrow('vacío');
    expect(() => procesarCsvLibros(ENCABEZADO)).toThrow('al menos una fila');
    expect(() => procesarCsvLibros('isbn,titulo\n9788499999999,Libro')).toThrow(
      'Faltan columnas obligatorias'
    );
    expect(() => procesarCsvLibros(`${ENCABEZADO},titulo\n${fila()}`)).toThrow(
      'columnas duplicadas'
    );
  });

  test('respeta el máximo de filas permitido', () => {
    const csv = [ENCABEZADO, fila(), fila({ isbn: '9788499999982' })].join('\n');
    expect(() => procesarCsvLibros(csv, { maxFilas: 1 })).toThrow('máximo de 1 filas');
  });
});
