import { reporteRepository } from '../repositories/reporteRepository.js';
import { AppError } from '../utils/AppError.js';

const TIEMPO_MAXIMO_MS = 5000;

/**
 * Ejecuta una promesa con un límite de tiempo usando Promise.race.
 * @template T
 * @param {Promise<T>} promesa
 * @param {number} ms
 * @returns {Promise<T>}
 */
function conTiempoLimite(promesa, ms = TIEMPO_MAXIMO_MS) {
  let temporizador;
  const limite = new Promise((_, rechazar) => {
    temporizador = setTimeout(() => {
      rechazar(new AppError('El reporte tardó más de 5 segundos en generarse', 503));
    }, ms);
  });

  return Promise.race([promesa, limite]).finally(() => clearTimeout(temporizador));
}

export const reporteService = {
  async resumen() {
    const consultas = Promise.all([
      reporteRepository.totales(),
      reporteRepository.vencidos(),
      reporteRepository.masPrestados(5),
      reporteRepository.usuariosConActividad(30),
    ]);

    const [totales, vencidos, masPrestados, usuariosConActividad] = await conTiempoLimite(
      consultas
    );

    return {
      generado_en: new Date().toISOString(),
      totales,
      vencidos: { total: vencidos.length, prestamos: vencidos },
      mas_prestados: masPrestados,
      usuarios_con_actividad_30_dias: usuariosConActividad,
    };
  },

  async vencidos() {
    const prestamos = await conTiempoLimite(reporteRepository.vencidos());
    return {
      generado_en: new Date().toISOString(),
      total: prestamos.length,
      prestamos,
    };
  },
};
