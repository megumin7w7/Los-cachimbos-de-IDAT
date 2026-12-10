export class AppError extends Error {
  constructor(mensaje, codigoEstado, detalles = null, esOperativo = true) {
    super(mensaje);
    this.codigoEstado = codigoEstado;
    this.detalles = detalles;
    this.esOperativo = esOperativo;
    Error.captureStackTrace(this, this.constructor);
  }
}
