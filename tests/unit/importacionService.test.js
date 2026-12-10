import { jest } from '@jest/globals';
import { procesarCsvLibros } from '../../src/utils/importadorCsv.js';

const AUTOR_ID = '11111111-1111-4111-8111-111111111111';
const CATEGORIA_ID = '22222222-2222-4222-8222-222222222222';
const CSV_UN_LIBRO = [
  'isbn,titulo,autor_id,categoria_id,copias_totales',
  `9780000000002,Libro de humo,${AUTOR_ID},${CATEGORIA_ID},1`,
].join('\n');

const consultas = [];
const cliente = {
  query: jest.fn(async (sql, valores) => {
    consultas.push({ sql, valores });
    return { rows: [] };
  }),
  release: jest.fn(),
};
const poolMock = { connect: jest.fn(async () => cliente) };
const ejecutarWorker = jest.fn();

await jest.unstable_mockModule('../../src/db/pool.js', () => ({ pool: poolMock }));
await jest.unstable_mockModule('../../src/workers/pool.js', () => ({
  obtenerPoolImportacion: () => ({ ejecutar: ejecutarWorker }),
}));

const { importacionService } = await import('../../src/services/importacionService.js');

const modoOriginal = process.env.IMPORTACION_EN_WORKER;

beforeEach(() => {
  consultas.length = 0;
});

afterEach(() => {
  jest.clearAllMocks();
  if (modoOriginal === undefined) {
    delete process.env.IMPORTACION_EN_WORKER;
  } else {
    process.env.IMPORTACION_EN_WORKER = modoOriginal;
  }
});

describe('importacionService: procesamiento del CSV', () => {
  test('con IMPORTACION_EN_WORKER=false procesa en el hilo principal sin tocar el worker', async () => {
    process.env.IMPORTACION_EN_WORKER = 'false';

    const resultado = await importacionService.importarCsv(CSV_UN_LIBRO);

    expect(resultado).toMatchObject({
      totalFilas: 1,
      filasValidas: 1,
      insertados: 1,
      lotesFallidos: 0,
      modoProcesamiento: 'hilo-principal',
    });
    expect(ejecutarWorker).not.toHaveBeenCalled();
    expect(consultas.map((consulta) => consulta.sql)).toContain('BEGIN');
    expect(consultas.map((consulta) => consulta.sql)).toContain('COMMIT');
  });

  test('sin variable, si el worker falla usa el hilo principal como respaldo', async () => {
    delete process.env.IMPORTACION_EN_WORKER;
    ejecutarWorker.mockRejectedValue(new Error('worker no disponible'));
    const aviso = jest.spyOn(console, 'warn').mockImplementation(() => {});

    try {
      const resultado = await importacionService.importarCsv(CSV_UN_LIBRO);

      expect(resultado).toMatchObject({
        insertados: 1,
        modoProcesamiento: 'hilo-principal (respaldo)',
      });
      expect(ejecutarWorker).toHaveBeenCalledTimes(1);
      expect(aviso).toHaveBeenCalledWith(expect.stringContaining('worker no disponible'));
    } finally {
      aviso.mockRestore();
    }
  });

  test('con IMPORTACION_EN_WORKER=true un fallo del worker responde 500', async () => {
    process.env.IMPORTACION_EN_WORKER = 'true';
    ejecutarWorker.mockRejectedValue(new Error('worker roto'));

    await expect(importacionService.importarCsv(CSV_UN_LIBRO)).rejects.toMatchObject({
      codigoEstado: 500,
      message: 'No se pudo procesar el CSV: worker roto',
    });
    expect(poolMock.connect).not.toHaveBeenCalled();
  });

  test('si el worker responde, informa el modo worker', async () => {
    delete process.env.IMPORTACION_EN_WORKER;
    ejecutarWorker.mockImplementation(async (_tipo, datos) => procesarCsvLibros(datos.texto));

    const resultado = await importacionService.importarCsv(CSV_UN_LIBRO);

    expect(resultado).toMatchObject({ insertados: 1, modoProcesamiento: 'worker' });
    expect(ejecutarWorker).toHaveBeenCalledWith(
      'procesarCsv',
      expect.objectContaining({ texto: CSV_UN_LIBRO }),
      expect.objectContaining({ tiempoLimiteMs: 120000 })
    );
  });

  test('un CSV mal formado se convierte en AppError 500', async () => {
    process.env.IMPORTACION_EN_WORKER = 'false';

    await expect(importacionService.importarCsv('solo,columnas\n1,2')).rejects.toMatchObject({
      codigoEstado: 500,
      message: expect.stringContaining('No se pudo procesar el CSV'),
    });
  });

  test('rechaza el CSV vacío y el que supera los 5 MB', async () => {
    await expect(importacionService.importarCsv('   ')).rejects.toMatchObject({
      codigoEstado: 400,
      message: 'El archivo CSV está vacío',
    });

    await expect(importacionService.importarCsv('x'.repeat(5 * 1024 * 1024 + 1))).rejects.toMatchObject(
      { codigoEstado: 413 }
    );
  });
});
