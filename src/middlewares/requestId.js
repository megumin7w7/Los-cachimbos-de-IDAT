/**
 * Middleware que genera un requestId único para cada petición.
 * Se usa para rastrear errores y logs.
 */
export function requestId(req, res, next) {
  req.requestId =
    req.headers['x-request-id'] ||
    `req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}`;
  res.setHeader('X-Request-Id', req.requestId);
  next();
}
