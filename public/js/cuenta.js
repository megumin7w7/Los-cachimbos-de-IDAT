import { api, ErrorApi, haySesion } from './api.js';
import {
  confirmar,
  crear,
  diasHasta,
  formatearFecha,
  mostrarAviso,
  mostrarError,
} from './ui.js';

let inicializado = false;
let cargando = false;

function obtenerElementos() {
  return {
    vista: document.getElementById('vista-cuenta'),
    estado: document.getElementById('estado-cuenta'),
    reservas: document.getElementById('lista-reservas'),
    prestamos: document.getElementById('lista-prestamos'),
    historial: document.getElementById('lista-historial'),
    totalReservas: document.getElementById('cuenta-total-reservas'),
    totalPrestamos: document.getElementById('cuenta-total-prestamos'),
    totalHistorial: document.getElementById('cuenta-total-historial'),
  };
}

function actualizarResumen(reservas, prestamos, historial) {
  const el = obtenerElementos();
  const activas = reservas.filter((reserva) => reserva.estado === 'activa').length;
  if (el.totalReservas) el.totalReservas.textContent = String(activas);
  if (el.totalPrestamos) el.totalPrestamos.textContent = String(prestamos.length);
  if (el.totalHistorial) el.totalHistorial.textContent = String(historial.length);
}

function anunciar(mensaje) {
  const { estado } = obtenerElementos();
  if (estado) estado.textContent = mensaje;
}

function crearVacio(mensaje) {
  const item = crear('li', { clase: 'vacio' });
  item.append(crear('p', { texto: mensaje }));
  return item;
}

function crearFila(titulo, meta, acciones) {
  const item = crear('li', { clase: 'ficha' });
  const cuerpo = crear('div', { clase: 'ficha__cuerpo' });
  cuerpo.append(
    crear('h3', { clase: 'ficha__titulo', texto: titulo }),
    crear('p', { clase: 'ficha__meta', texto: meta })
  );
  if (acciones) {
    const contenedor = crear('div', { clase: 'ficha__acciones' });
    contenedor.append(...acciones);
    cuerpo.append(contenedor);
  }
  item.append(cuerpo);
  return item;
}

function renderizarReservas(reservas) {
  const { reservas: lista } = obtenerElementos();
  lista.replaceChildren();
  const activas = reservas.filter((reserva) => reserva.estado === 'activa');

  if (!activas.length) {
    lista.append(crearVacio('No tienes reservas activas.'));
    return;
  }

  for (const reserva of activas) {
    const vencida = new Date(reserva.fecha_expiracion).getTime() < Date.now();
    const meta = `Reservada el ${formatearFecha(reserva.fecha_reserva)} · ${
      vencida ? 'Venció el' : 'Vence el'
    } ${formatearFecha(reserva.fecha_expiracion)}`;
    const acciones = [
      crear('button', {
        clase: 'boton boton--secundario',
        texto: 'Cancelar reserva',
        atributos: {
          type: 'button',
          'data-accion': 'cancelar-reserva',
          'data-id': reserva.id,
          'data-titulo': reserva.libro_titulo,
        },
      }),
      crear('button', {
        clase: 'boton boton--primario',
        texto: 'Ya retiré el libro',
        atributos: {
          type: 'button',
          'data-accion': 'retirar-reserva',
          'data-id': reserva.id,
          'data-titulo': reserva.libro_titulo,
        },
      }),
    ];
    const fila = crearFila(reserva.libro_titulo, meta, acciones);
    if (vencida) fila.classList.add('ficha--aviso');
    lista.append(fila);
  }
}

function renderizarPrestamos(prestamos) {
  const { prestamos: lista } = obtenerElementos();
  lista.replaceChildren();

  if (!prestamos.length) {
    lista.append(crearVacio('No tienes préstamos activos.'));
    return;
  }

  for (const prestamo of prestamos) {
    const dias = diasHasta(prestamo.fecha_vencimiento);
    let textoVence = `Vence el ${formatearFecha(prestamo.fecha_vencimiento)}`;
    let claseVence = 'ficha__meta';
    if (dias !== null && dias < 0) {
      textoVence = `Vencido hace ${Math.abs(dias)} ${Math.abs(dias) === 1 ? 'día' : 'días'}`;
      claseVence = 'ficha__meta texto--peligro';
    } else if (dias === 0) {
      textoVence = 'Vence hoy';
      claseVence = 'ficha__meta texto--peligro';
    } else if (dias !== null && dias <= 3) {
      textoVence = `Vence en ${dias} ${dias === 1 ? 'día' : 'días'}`;
      claseVence = 'ficha__meta texto--aviso';
    }

    const acciones = [
      crear('button', {
        clase: 'boton boton--primario',
        texto: 'Devolver',
        atributos: {
          type: 'button',
          'data-accion': 'devolver-prestamo',
          'data-id': prestamo.id,
          'data-titulo': prestamo.libro_titulo,
        },
      }),
    ];

    const fila = crearFila(
      prestamo.libro_titulo,
      `Prestado el ${formatearFecha(prestamo.fecha_prestamo)} · ${textoVence}`,
      acciones
    );
    const meta = fila.querySelector('.ficha__meta');
    if (meta) meta.className = claseVence;
    lista.append(fila);
  }
}

function renderizarHistorial(historial) {
  const { historial: lista } = obtenerElementos();
  lista.replaceChildren();

  if (!historial.length) {
    lista.append(crearVacio('Todavía no tienes préstamos devueltos.'));
    return;
  }

  for (const prestamo of historial) {
    lista.append(
      crearFila(
        prestamo.libro_titulo,
        `Prestado el ${formatearFecha(prestamo.fecha_prestamo)} · Devuelto el ${formatearFecha(
          prestamo.fecha_devolucion
        )}`,
        null
      )
    );
  }
}

async function ejecutarAccion(boton) {
  const accion = boton.dataset.accion;
  const id = boton.dataset.id;
  const titulo = boton.dataset.titulo || 'este libro';
  if (!accion || !id) return;

  let confirmado = false;
  if (accion === 'cancelar-reserva') {
    confirmado = await confirmar({
      titulo: 'Cancelar reserva',
      mensaje: `¿Cancelar la reserva de «${titulo}»? La copia volverá a quedar disponible.`,
      textoConfirmar: 'Sí, cancelar',
    });
  } else if (accion === 'retirar-reserva') {
    confirmado = await confirmar({
      titulo: 'Confirmar retiro',
      mensaje: `Confirma solo si ya recogiste «${titulo}». Se convertirá en un préstamo de 14 días.`,
      textoConfirmar: 'Sí, ya lo retiré',
      peligro: false,
    });
  } else if (accion === 'devolver-prestamo') {
    confirmado = await confirmar({
      titulo: 'Devolver préstamo',
      mensaje: `¿Confirmas la devolución de «${titulo}»? La copia volverá a estar disponible.`,
      textoConfirmar: 'Sí, devolver',
      peligro: false,
    });
  }

  if (!confirmado) return;

  boton.disabled = true;
  try {
    if (accion === 'cancelar-reserva') {
      await api.cancelarReserva(id);
      mostrarAviso(`Reserva cancelada: «${titulo}».`);
    } else if (accion === 'retirar-reserva') {
      await api.retirarReserva(id);
      mostrarAviso(`Préstamo registrado: «${titulo}». Tienes 14 días para devolverlo.`);
    } else if (accion === 'devolver-prestamo') {
      await api.devolver(id);
      mostrarAviso(`Devolución registrada: «${titulo}».`);
    }
    window.dispatchEvent(new CustomEvent('biblioteca:datos-actualizados'));
    await cargarCuenta();
  } catch (error) {
    if (error instanceof ErrorApi && error.estado === 401) return;
    mostrarError(error.message || 'No se pudo completar la operación.');
  } finally {
    boton.disabled = false;
  }
}

export async function cargarCuenta() {
  if (!haySesion() || cargando) return;
  const el = obtenerElementos();
  if (!el.vista) return;

  cargando = true;
  el.vista.setAttribute('aria-busy', 'true');
  anunciar('Cargando tus reservas y préstamos…');

  try {
    const [reservas, prestamos, historial] = await Promise.all([
      api.reservas(),
      api.prestamos(),
      api.historial(),
    ]);

    const listaReservas = reservas?.datos || [];
    const listaPrestamos = prestamos?.datos || [];
    const listaHistorial = historial?.datos || [];

    actualizarResumen(listaReservas, listaPrestamos, listaHistorial);
    renderizarReservas(listaReservas);
    renderizarPrestamos(listaPrestamos);
    renderizarHistorial(listaHistorial);
    anunciar('Información actualizada.');
  } catch (error) {
    if (error instanceof ErrorApi && error.estado === 401) return;
    anunciar('No se pudo cargar tu información.');
    mostrarError(error.message || 'No se pudo cargar tu información.');
  } finally {
    cargando = false;
    el.vista.removeAttribute('aria-busy');
  }
}

export function inicializarCuenta() {
  if (inicializado) return;
  const el = obtenerElementos();
  if (!el.vista) return;
  inicializado = true;

  el.vista.addEventListener('click', (evento) => {
    const boton = evento.target.closest('button[data-accion]');
    if (boton) ejecutarAccion(boton);
  });
}
