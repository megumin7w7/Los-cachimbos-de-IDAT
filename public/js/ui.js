// Utilidades de interfaz compartidas.
// Todo el texto dinámico se inserta con textContent (nunca innerHTML).

const contenedorAvisos = document.getElementById('avisos');
const contenedorAlertas = document.getElementById('alertas');

export function crear(etiqueta, { clase, texto, atributos } = {}) {
  const elemento = document.createElement(etiqueta);
  if (clase) elemento.className = clase;
  if (texto !== undefined) elemento.textContent = texto;
  if (atributos) {
    for (const [nombre, valor] of Object.entries(atributos)) {
      if (valor === true) elemento.setAttribute(nombre, '');
      else if (valor !== false && valor !== null && valor !== undefined) {
        elemento.setAttribute(nombre, String(valor));
      }
    }
  }
  return elemento;
}

export function mostrarAviso(mensaje, tipo = 'exito') {
  const contenedor = tipo === 'error' ? contenedorAlertas : contenedorAvisos;
  if (!contenedor) return;
  const aviso = crear('p', { clase: `aviso aviso--${tipo}`, texto: mensaje });
  contenedor.append(aviso);
  setTimeout(() => aviso.remove(), 6500);
}

export function mostrarError(mensaje) {
  mostrarAviso(mensaje, 'error');
}

export function formatearFecha(valor) {
  if (!valor) return '—';
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return '—';
  return new Intl.DateTimeFormat('es', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(fecha);
}

export function formatearFechaHora(valor) {
  if (!valor) return '—';
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return '—';
  return new Intl.DateTimeFormat('es', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(fecha);
}

export function diasHasta(valor) {
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return null;
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  fecha.setHours(0, 0, 0, 0);
  return Math.round((fecha.getTime() - hoy.getTime()) / 86400000);
}

export function textoDisponibilidad(libro) {
  const copias = Number(libro.copias_disponibles) || 0;
  if (copias <= 0) return 'Sin copias disponibles';
  if (copias === 1) return 'Disponible: 1 copia';
  return `Disponible: ${copias} copias`;
}

export function claseDisponibilidad(libro) {
  return Number(libro.copias_disponibles) > 0 ? 'disponibilidad--si' : 'disponibilidad--no';
}

/**
 * Diálogo de confirmación accesible basado en <dialog>.
 * Devuelve true solo si la persona pulsa el botón de confirmar.
 */
export function confirmar({
  titulo,
  mensaje,
  textoConfirmar = 'Confirmar',
  peligro = true,
}) {
  const dialogo = document.getElementById('dialogo-confirmar');
  const tituloEl = document.getElementById('confirmar-titulo');
  const textoEl = document.getElementById('confirmar-texto');
  const boton = document.getElementById('confirmar-accion');

  if (!dialogo || !tituloEl || !textoEl || !boton) return Promise.resolve(false);

  tituloEl.textContent = titulo;
  textoEl.textContent = mensaje;
  boton.textContent = textoConfirmar;
  boton.className = `boton ${peligro ? 'boton--peligro' : 'boton--primario'}`;
  dialogo.returnValue = '';

  return new Promise((resolver) => {
    const alCerrar = () => {
      dialogo.removeEventListener('close', alCerrar);
      resolver(dialogo.returnValue === 'confirmar');
    };
    dialogo.addEventListener('close', alCerrar);
    dialogo.showModal();
  });
}
