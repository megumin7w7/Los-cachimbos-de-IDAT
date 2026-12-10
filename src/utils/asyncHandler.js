/**
 * Wrapper para rutas async de Express. Captura errores y los pasa a next().
 * Evita repetir try/catch en cada controlador.
 */
export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
