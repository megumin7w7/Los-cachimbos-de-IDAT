import { api, ErrorApi, haySesion, obtenerUsuario } from './api.js';
import {
  claseDisponibilidad,
  confirmar,
  crear,
  mostrarAviso,
  mostrarError,
  textoDisponibilidad,
} from './ui.js';

const LIMITE = 9;
const ESPERA_BUSQUEDA_MS = 300;

let inicializado = false;
let librosActuales = [];
let libroDetalle = null;
let controladorActual = null;
let temporizadorBusqueda = null;
let categoriasCargadas = false;
let categoriasSinAdultos = null;
let reservando = false;

// El catálogo público muestra la categoría para adultos, salvo que la sesión
// activa sea la del administrador.
function excluirCategoriaAdultos() {
  return obtenerUsuario()?.rol === 'admin';
}

const estado = {
  q: '',
  categoria: '',
  disponible: false,
  pagina: 1,
};

function obtenerElementos() {
  return {
    formulario: document.getElementById('form-busqueda'),
    busqueda: document.getElementById('busqueda'),
    categoria: document.getElementById('filtro-categoria'),
    disponible: document.getElementById('solo-disponibles'),
    estado: document.getElementById('estado-catalogo'),
    lista: document.getElementById('lista-libros'),
    paginacion: document.getElementById('paginacion'),
    anterior: document.getElementById('pagina-anterior'),
    siguiente: document.getElementById('pagina-siguiente'),
    infoPagina: document.getElementById('pagina-info'),
    dialogo: document.getElementById('dialogo-detalle'),
    detalleTitulo: document.getElementById('detalle-titulo'),
    detalleAutor: document.getElementById('detalle-autor'),
    detalleCategoria: document.getElementById('detalle-categoria'),
    detalleAnio: document.getElementById('detalle-anio'),
    detalleEditorial: document.getElementById('detalle-editorial'),
    detalleIsbn: document.getElementById('detalle-isbn'),
    detalleDisponibilidad: document.getElementById('detalle-disponibilidad'),
    detalleDescripcion: document.getElementById('detalle-descripcion'),
    detalleReservar: document.getElementById('detalle-reservar'),
    detalleCerrar: document.getElementById('detalle-cerrar'),
    detalleCancelar: document.getElementById('detalle-cancelar'),
  };
}

function anunciarEstado(mensaje) {
  const { estado: elemento } = obtenerElementos();
  if (elemento) elemento.textContent = mensaje;
}

async function cargarCategorias() {
  const excluirAdultos = excluirCategoriaAdultos();
  if (categoriasCargadas && categoriasSinAdultos === excluirAdultos) return;
  if (categoriasCargadas && categoriasSinAdultos !== excluirAdultos) {
    estado.categoria = '';
    estado.pagina = 1;
  }
  const { categoria } = obtenerElementos();
  if (!categoria) return;
  try {
    const respuesta = await api.categorias(
      excluirAdultos ? { excluirAdultos: 'true' } : {}
    );
    const categorias = respuesta?.datos || [];
    const opcionTodas = crear('option', { texto: 'Todas las categorías', atributos: { value: '' } });
    categoria.replaceChildren(opcionTodas);
    for (const item of categorias) {
      categoria.append(crear('option', { texto: item.nombre, atributos: { value: item.id } }));
    }
    categoriasCargadas = true;
    categoriasSinAdultos = excluirAdultos;
  } catch {
    // El catálogo sigue funcionando aunque falle el filtro de categorías.
    mostrarError('No se pudieron cargar las categorías.');
  }
}

function obtenerUrlPortada(libro) {
  const portadaGuardada = String(libro.portada_url || '').trim();
  if (portadaGuardada) return portadaGuardada;

  const titulo = String(libro.titulo || '').trim();
  if (!titulo) return '';
  return '/img/Portada/' + encodeURIComponent(titulo) + '.png';
}

function crearTarjeta(libro) {
  const articulo = crear('article', { clase: 'libro' });

  const portada = crear('div', {
    clase: 'libro__portada',
    atributos: { 'aria-hidden': 'true' },
  });
  portada.append(
    crear('span', {
      clase: 'libro__inicial',
      texto: (libro.titulo || '?').trim().charAt(0).toUpperCase(),
    })
  );

  const urlPortada = obtenerUrlPortada(libro);
  if (urlPortada) {
    const imagen = crear('img', {
      clase: 'libro__imagen',
      atributos: {
        src: urlPortada,
        alt: '',
        loading: 'lazy',
        decoding: 'async',
      },
    });
    imagen.addEventListener('error', () => imagen.remove());
    portada.append(imagen);
  }

  const cuerpo = crear('div', { clase: 'libro__cuerpo' });

  const titulo = crear('h2', { clase: 'libro__titulo' });
  titulo.append(
    crear('button', {
      clase: 'libro__titulo-boton',
      texto: libro.titulo,
      atributos: {
        type: 'button',
        'data-accion': 'detalle',
        'data-id': libro.id,
        'aria-label': `Ver detalle de ${libro.titulo}`,
      },
    })
  );

  const meta = crear('p', {
    clase: 'libro__meta',
    texto: `${libro.autor_nombre} · ${libro.categoria_nombre}`,
  });

  const anio = crear('p', {
    clase: 'libro__anio',
    texto: [libro.anio_publicacion, libro.editorial].filter(Boolean).join(' · ') || 'Sin datos de edición',
  });

  const disponibilidad = crear('p', {
    clase: `disponibilidad ${claseDisponibilidad(libro)}`,
  });
  disponibilidad.append(
    crear('span', {
      clase: 'disponibilidad__marca',
      texto: Number(libro.copias_disponibles) > 0 ? '●' : '○',
      atributos: { 'aria-hidden': 'true' },
    }),
    document.createTextNode(` ${textoDisponibilidad(libro)}`)
  );

  const acciones = crear('div', { clase: 'libro__acciones' });
  const reservar = crear('button', {
    clase: 'boton boton--primario boton--bloque',
    texto: Number(libro.copias_disponibles) > 0 ? 'Reservar' : 'Sin copias',
    atributos: {
      type: 'button',
      'data-accion': 'reservar',
      'data-id': libro.id,
      'aria-label':
        Number(libro.copias_disponibles) > 0
          ? `Reservar ${libro.titulo}`
          : `${libro.titulo} no tiene copias disponibles`,
    },
  });
  reservar.disabled = Number(libro.copias_disponibles) <= 0;
  acciones.append(reservar);

  cuerpo.append(titulo, meta, anio, disponibilidad, acciones);
  articulo.append(portada, cuerpo);
  return articulo;
}

function renderizarLibros(libros, paginacion) {
  const el = obtenerElementos();
  el.lista.replaceChildren();

  if (!libros.length) {
    const vacio = crear('li', { clase: 'vacio' });
    vacio.append(
      crear('p', { texto: 'No encontramos libros con esos filtros.' }),
      crear('p', {
        clase: 'vacio__ayuda',
        texto: 'Prueba con otra palabra o quita el filtro de disponibilidad.',
      })
    );
    el.lista.append(vacio);
  } else {
    for (const libro of libros) {
      const item = crear('li');
      item.append(crearTarjeta(libro));
      el.lista.append(item);
    }
  }

  const paginas = Math.max(1, Number(paginacion?.paginas) || 1);
  const total = Number(paginacion?.total) || 0;
  const pagina = Number(paginacion?.pagina) || 1;

  if (total === 0) {
    anunciarEstado('No hay resultados para esta búsqueda.');
  } else {
    anunciarEstado(
      `${total} ${total === 1 ? 'libro encontrado' : 'libros encontrados'}. Página ${pagina} de ${paginas}.`
    );
  }

  el.paginacion.hidden = paginas <= 1 && total === 0;
  el.anterior.disabled = pagina <= 1;
  el.siguiente.disabled = pagina >= paginas;
  el.infoPagina.textContent = `Página ${pagina} de ${paginas}`;
}

async function cargarLibros() {
  const el = obtenerElementos();
  if (!el.lista) return;

  if (controladorActual) controladorActual.abort();
  const controlador = new AbortController();
  controladorActual = controlador;

  el.lista.setAttribute('aria-busy', 'true');
  anunciarEstado('Cargando libros…');

  try {
    const respuesta = await api.libros(
      {
        q: estado.q,
        categoria: estado.categoria,
        disponible: estado.disponible ? 'true' : '',
        pagina: estado.pagina,
        limite: LIMITE,
        orden: 'titulo',
        ...(excluirCategoriaAdultos() ? { excluirAdultos: 'true' } : {}),
      },
      controlador.signal
    );

    librosActuales = respuesta?.datos || [];
    renderizarLibros(librosActuales, respuesta?.paginacion);
  } catch (error) {
    if (error instanceof ErrorApi && error.codigo === 'ABORTADO') return;
    anunciarEstado('No se pudo cargar el catálogo.');
    mostrarError(error.message || 'No se pudo cargar el catálogo.');
  } finally {
    if (controladorActual === controlador) {
      controladorActual = null;
      el.lista.removeAttribute('aria-busy');
    }
  }
}

function abrirDetalle(libro) {
  const el = obtenerElementos();
  if (!el.dialogo || !libro) return;

  libroDetalle = libro;
  el.detalleTitulo.textContent = libro.titulo;
  el.detalleAutor.textContent = libro.autor_nombre || '—';
  el.detalleCategoria.textContent = libro.categoria_nombre || '—';
  el.detalleAnio.textContent = libro.anio_publicacion ? String(libro.anio_publicacion) : '—';
  el.detalleEditorial.textContent = libro.editorial || '—';
  el.detalleIsbn.textContent = libro.isbn || '—';
  el.detalleDescripcion.textContent = libro.descripcion || 'Sin descripción disponible.';

  el.detalleDisponibilidad.textContent = textoDisponibilidad(libro);
  el.detalleDisponibilidad.className = `disponibilidad ${claseDisponibilidad(libro)}`;

  const disponible = Number(libro.copias_disponibles) > 0;
  el.detalleReservar.disabled = !disponible || reservando;
  el.detalleReservar.textContent = disponible ? 'Reservar este libro' : 'Sin copias disponibles';

  if (!el.dialogo.open) el.dialogo.showModal();
  el.detalleCerrar.focus();
}

async function solicitarReserva(libro) {
  if (!libro || reservando) return;

  if (!haySesion()) {
    mostrarError('Inicia sesión para reservar un libro.');
    if (document.getElementById('dialogo-detalle')?.open) {
      document.getElementById('dialogo-detalle').close();
    }
    window.location.hash = '#acceso';
    return;
  }

  const confirmado = await confirmar({
    titulo: 'Confirmar reserva',
    mensaje: `¿Quieres reservar «${libro.titulo}»? La reserva vence en 48 horas y la copia quedará apartada para ti.`,
    textoConfirmar: 'Sí, reservar',
    peligro: false,
  });
  if (!confirmado) return;

  reservando = true;
  const el = obtenerElementos();
  el.detalleReservar.disabled = true;
  try {
    await api.reservar(libro.id);
    mostrarAviso(`Reserva creada: «${libro.titulo}». Tienes 48 horas para retirarla.`);
    if (el.dialogo?.open) el.dialogo.close();
    window.dispatchEvent(new CustomEvent('biblioteca:datos-actualizados'));
    await cargarLibros();
  } catch (error) {
    if (error instanceof ErrorApi && error.estado === 401) return;
    mostrarError(error.message || 'No se pudo crear la reserva.');
  } finally {
    reservando = false;
    el.detalleReservar.disabled = Number(libro.copias_disponibles) <= 0;
  }
}

function conectarEventos() {
  const el = obtenerElementos();
  if (!el.formulario) return;

  el.formulario.addEventListener('submit', (evento) => {
    evento.preventDefault();
    clearTimeout(temporizadorBusqueda);
    estado.q = el.busqueda.value.trim();
    estado.pagina = 1;
    cargarLibros();
  });

  el.busqueda.addEventListener('input', () => {
    clearTimeout(temporizadorBusqueda);
    temporizadorBusqueda = setTimeout(() => {
      estado.q = el.busqueda.value.trim();
      estado.pagina = 1;
      cargarLibros();
    }, ESPERA_BUSQUEDA_MS);
  });

  el.categoria.addEventListener('change', () => {
    clearTimeout(temporizadorBusqueda);
    estado.categoria = el.categoria.value;
    estado.pagina = 1;
    cargarLibros();
  });

  el.disponible.addEventListener('change', () => {
    clearTimeout(temporizadorBusqueda);
    estado.disponible = el.disponible.checked;
    estado.pagina = 1;
    cargarLibros();
  });

  el.anterior.addEventListener('click', () => {
    if (estado.pagina <= 1) return;
    estado.pagina -= 1;
    cargarLibros();
    el.estado.focus?.();
  });

  el.siguiente.addEventListener('click', () => {
    estado.pagina += 1;
    cargarLibros();
    el.estado.focus?.();
  });

  el.lista.addEventListener('click', (evento) => {
    const boton = evento.target.closest('button[data-accion]');
    if (!boton) return;
    const libro = librosActuales.find((item) => item.id === boton.dataset.id);
    if (!libro) return;

    if (boton.dataset.accion === 'detalle') abrirDetalle(libro);
    if (boton.dataset.accion === 'reservar') solicitarReserva(libro);
  });

  el.detalleReservar.addEventListener('click', () => {
    if (libroDetalle) solicitarReserva(libroDetalle);
  });

  const cerrarDetalle = () => {
    if (el.dialogo?.open) el.dialogo.close();
  };
  el.detalleCerrar.addEventListener('click', cerrarDetalle);
  el.detalleCancelar.addEventListener('click', cerrarDetalle);

  el.dialogo.addEventListener('close', () => {
    libroDetalle = null;
  });
}

export function inicializarCatalogo() {
  if (inicializado) return;
  inicializado = true;
  conectarEventos();
  cargarCategorias();
  cargarLibros();
}

export function refrescarCatalogo() {
  if (!inicializado) return;
  cargarCategorias();
  cargarLibros();
}
