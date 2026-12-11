// La categoría para adultos se identifica por nombre para no depender de un
// UUID distinto en cada base (local, pruebas y producción).
// Solo se usa para ocultarla en las consultas del panel administrativo.
export const CONDICION_CATEGORIA_ADULTA =
  "nombre ILIKE '%hentai%' OR nombre LIKE '%18+%'";

/**
 * Indica si la petición pidió ocultar la categoría para adultos.
 * El frontend administrativo envía excluirAdultos=true.
 * @param {unknown} valor
 */
export function solicitaExcluirAdultos(valor) {
  return valor === true || valor === 'true';
}
