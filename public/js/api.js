// Cliente único de la API.
// - fetch con AbortController y tiempo máximo
// - token en sessionStorage
// - manejo central de 401: cierra sesión y avisa a la aplicación

const BASE = '/api';
const CLAVE_TOKEN = 'biblioteca_token';
const CLAVE_USUARIO = 'biblioteca_usuario';
const TIEMPO_MAXIMO_MS = 12000;

// Varias peticiones simultáneas pueden recibir 401 a la vez.
// Avisamos una sola vez por sesión para no duplicar el mensaje.
let sesionExpiradaNotificada = false;

export class ErrorApi extends Error {
  constructor(mensaje, estado = 0, codigo = 'ERROR', detalles = null) {
    super(mensaje);
    this.name = 'ErrorApi';
    this.estado = estado;
    this.codigo = codigo;
    this.detalles = detalles;
  }
}

export function obtenerToken() {
  return sessionStorage.getItem(CLAVE_TOKEN) || '';
}

export function obtenerUsuario() {
  const crudo = sessionStorage.getItem(CLAVE_USUARIO);
  if (!crudo) return null;
  try {
    return JSON.parse(crudo);
  } catch {
    return null;
  }
}

export function haySesion() {
  return Boolean(obtenerToken() && obtenerUsuario());
}

export function guardarSesion(usuario, token) {
  sessionStorage.setItem(CLAVE_TOKEN, token);
  sessionStorage.setItem(CLAVE_USUARIO, JSON.stringify(usuario));
  sesionExpiradaNotificada = false;
}

export function cerrarSesion() {
  sessionStorage.removeItem(CLAVE_TOKEN);
  sessionStorage.removeItem(CLAVE_USUARIO);
}

async function peticion(
  ruta,
  {
    metodo = 'GET',
    cuerpo,
    cuerpoCrudo,
    tipoContenido,
    autenticada = false,
    senal,
    tiempoMaximo = TIEMPO_MAXIMO_MS,
  } = {}
) {
  const controlador = new AbortController();
  let motivo = '';

  const temporizador = setTimeout(() => {
    motivo = 'tiempo';
    controlador.abort();
  }, tiempoMaximo);

  const alAbortarExterno = () => {
    motivo = 'externo';
    controlador.abort();
  };
  if (senal) {
    if (senal.aborted) alAbortarExterno();
    else senal.addEventListener('abort', alAbortarExterno, { once: true });
  }

  const cabeceras = { Accept: 'application/json' };
  if (cuerpo !== undefined) cabeceras['Content-Type'] = 'application/json';
  if (cuerpoCrudo !== undefined) cabeceras['Content-Type'] = tipoContenido || 'text/plain';

  const token = obtenerToken();
  if (autenticada && token) cabeceras.Authorization = `Bearer ${token}`;

  try {
    const respuesta = await fetch(BASE + ruta, {
      method: metodo,
      headers: cabeceras,
      body:
        cuerpoCrudo !== undefined
          ? cuerpoCrudo
          : cuerpo !== undefined
            ? JSON.stringify(cuerpo)
            : undefined,
      signal: controlador.signal,
    });

    const texto = await respuesta.text();
    let datos = null;
    if (texto) {
      try {
        datos = JSON.parse(texto);
      } catch {
        datos = null;
      }
    }

    if (!respuesta.ok) {
      if (respuesta.status === 401 && autenticada) {
        cerrarSesion();
        if (!sesionExpiradaNotificada) {
          sesionExpiradaNotificada = true;
          window.dispatchEvent(new CustomEvent('biblioteca:sesion-expirada'));
        }
      }
      const error = datos?.error;
      throw new ErrorApi(
        error?.mensaje || `No se pudo completar la operación (HTTP ${respuesta.status})`,
        respuesta.status,
        error?.codigo || `HTTP_${respuesta.status}`,
        error?.detalles || null
      );
    }

    return datos;
  } catch (error) {
    if (error.name === 'AbortError') {
      if (motivo === 'externo') {
        throw new ErrorApi('Solicitud cancelada', 0, 'ABORTADO');
      }
      throw new ErrorApi(
        'La operación tardó demasiado. Revisa tu conexión e inténtalo de nuevo.',
        0,
        'TIEMPO_AGOTADO'
      );
    }
    if (error instanceof ErrorApi) throw error;
    throw new ErrorApi(
      'No se pudo conectar con el servidor. Comprueba que la aplicación esté en marcha.',
      0,
      'RED'
    );
  } finally {
    clearTimeout(temporizador);
    if (senal) senal.removeEventListener('abort', alAbortarExterno);
  }
}

function consultaConParametros(ruta, parametros = {}) {
  const busqueda = new URLSearchParams();
  for (const [clave, valor] of Object.entries(parametros)) {
    if (valor === undefined || valor === null || valor === '') continue;
    busqueda.set(clave, String(valor));
  }
  const cadena = busqueda.toString();
  return cadena ? `${ruta}?${cadena}` : ruta;
}

export const api = {
  googleConfig: () => peticion('/auth/google/config'),

  iniciarSesionGoogle: (credential) =>
    peticion('/auth/google', { metodo: 'POST', cuerpo: { credential } }),

  login: (email, password) =>
    peticion('/auth/login', { metodo: 'POST', cuerpo: { email, password } }),

  registro: (datos) =>
    peticion('/auth/registro', { metodo: 'POST', cuerpo: datos }),

  me: () => peticion('/auth/me', { autenticada: true }),

  libros: (filtros = {}, senal) =>
    peticion(consultaConParametros('/libros', filtros), { senal }),

  categorias: (filtros = {}) =>
    peticion(consultaConParametros('/categorias', filtros)),

  autores: () => peticion('/autores'),

  reservas: () => peticion('/reservas/mis', { autenticada: true }),

  reservar: (libroId) =>
    peticion('/reservas', {
      metodo: 'POST',
      autenticada: true,
      cuerpo: { libro_id: libroId },
    }),

  cancelarReserva: (id) =>
    peticion(`/reservas/${encodeURIComponent(id)}`, {
      metodo: 'DELETE',
      autenticada: true,
    }),

  retirarReserva: (id) =>
    peticion(`/reservas/${encodeURIComponent(id)}/retirar`, {
      metodo: 'POST',
      autenticada: true,
    }),

  prestamos: () => peticion('/prestamos', { autenticada: true }),

  historial: () => peticion('/prestamos/historial', { autenticada: true }),

  devolver: (id) =>
    peticion(`/prestamos/${encodeURIComponent(id)}/devolver`, {
      metodo: 'POST',
      autenticada: true,
    }),

  // --- Administración -----------------------------------------------------
  crearLibro: (datos) =>
    peticion('/libros', { metodo: 'POST', autenticada: true, cuerpo: datos }),

  actualizarLibro: (id, datos) =>
    peticion(`/libros/${encodeURIComponent(id)}`, {
      metodo: 'PUT',
      autenticada: true,
      cuerpo: datos,
    }),

  eliminarLibro: (id) =>
    peticion(`/libros/${encodeURIComponent(id)}`, {
      metodo: 'DELETE',
      autenticada: true,
    }),

  usuarios: () => peticion('/usuarios', { autenticada: true }),

  crearUsuario: (datos) =>
    peticion('/usuarios', { metodo: 'POST', autenticada: true, cuerpo: datos }),

  actualizarUsuario: (id, datos) =>
    peticion(`/usuarios/${encodeURIComponent(id)}`, {
      metodo: 'PUT',
      autenticada: true,
      cuerpo: datos,
    }),

  eliminarUsuario: (id) =>
    peticion(`/usuarios/${encodeURIComponent(id)}`, {
      metodo: 'DELETE',
      autenticada: true,
    }),

  importarLibros: (textoCsv) =>
    peticion('/libros/importar', {
      metodo: 'POST',
      autenticada: true,
      cuerpoCrudo: textoCsv,
      tipoContenido: 'text/csv',
      tiempoMaximo: 120000,
    }),

  reporteResumen: () => peticion('/reportes/resumen', { autenticada: true }),

  reporteVencidos: () => peticion('/reportes/vencidos', { autenticada: true }),
};

/**
 * Comprobación de servicio con cadena .then/.catch/.finally.
 * El plan de la asignatura pide al menos una función con esta cadena.
 */
export function verificarServicio() {
  return fetch('/api/health')
    .then((respuesta) => (respuesta.ok ? respuesta.json() : Promise.reject(new Error('Health'))))
    .then((datos) => datos?.estado === 'ok')
    .catch(() => false)
    .finally(() => {});
}
