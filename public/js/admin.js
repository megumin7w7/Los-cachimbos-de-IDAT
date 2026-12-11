import { api, ErrorApi, obtenerUsuario } from './api.js';
import {
  confirmar,
  crear,
  formatearFecha,
  formatearFechaHora,
  mostrarAviso,
  mostrarError,
} from './ui.js';

const ESPERA_BUSQUEDA_MS = 300;
const LIMITE_LIBROS = 10;
// La consola administrativa no muestra la categoría para adultos ni sus libros.
const FILTRO_SIN_ADULTOS = { excluirAdultos: 'true' };

let inicializado = false;
let cargando = false;
let catalogosCargados = false;
let controladorLibros = null;
let temporizadorBusqueda = null;
let librosActuales = [];
let usuariosActuales = [];
let pagina = 1;
let q = '';

function esAdmin() {
  return obtenerUsuario()?.rol === 'admin';
}

function elementos() {
  return {
    vista: document.getElementById('vista-admin'),
    estado: document.getElementById('estado-admin'),
    generadoEn: document.getElementById('admin-generado-en'),
    totales: document.getElementById('admin-totales'),
    vencidos: document.getElementById('admin-vencidos'),
    refrescar: document.getElementById('admin-refrescar'),
    nuevoLibro: document.getElementById('admin-nuevo-libro'),
    formBusqueda: document.getElementById('admin-form-busqueda'),
    busqueda: document.getElementById('admin-q'),
    listaLibros: document.getElementById('admin-lista-libros'),
    paginacion: document.getElementById('admin-paginacion'),
    paginaAnterior: document.getElementById('admin-pagina-anterior'),
    paginaSiguiente: document.getElementById('admin-pagina-siguiente'),
    paginaInfo: document.getElementById('admin-pagina-info'),
    nuevoUsuario: document.getElementById('admin-nuevo-usuario'),
    listaUsuarios: document.getElementById('admin-lista-usuarios'),
    formImportar: document.getElementById('form-importar'),
    archivoCsv: document.getElementById('archivo-csv'),
    botonImportar: document.getElementById('importar-enviar'),
    resultadoImportacion: document.getElementById('admin-resultado-importacion'),
    dialogoLibro: document.getElementById('dialogo-libro'),
    formLibro: document.getElementById('form-libro'),
    libroId: document.getElementById('libro-id'),
    libroIsbn: document.getElementById('libro-isbn'),
    libroTitulo: document.getElementById('libro-titulo'),
    libroAutor: document.getElementById('libro-autor'),
    libroCategoria: document.getElementById('libro-categoria'),
    libroAnio: document.getElementById('libro-anio'),
    libroEditorial: document.getElementById('libro-editorial'),
    libroCopiasTotales: document.getElementById('libro-copias-totales'),
    libroCopiasDisponibles: document.getElementById('libro-copias-disponibles'),
    libroPortada: document.getElementById('libro-portada'),
    libroDescripcion: document.getElementById('libro-descripcion'),
    libroActivo: document.getElementById('libro-activo'),
    campoLibroActivo: document.getElementById('campo-libro-activo'),
    errorLibro: document.getElementById('error-libro'),
    tituloDialogoLibro: document.getElementById('titulo-dialogo-libro'),
    guardarLibroBoton: document.getElementById('libro-guardar'),
    libroCerrar: document.getElementById('libro-cerrar'),
    libroCancelar: document.getElementById('libro-cancelar'),
    dialogoUsuario: document.getElementById('dialogo-usuario'),
    formUsuario: document.getElementById('form-usuario'),
    usuarioId: document.getElementById('usuario-id'),
    usuarioNombre: document.getElementById('usuario-nombre'),
    usuarioEmail: document.getElementById('usuario-email'),
    usuarioPassword: document.getElementById('usuario-password'),
    usuarioPasswordAyuda: document.getElementById('usuario-password-ayuda'),
    usuarioRol: document.getElementById('usuario-rol'),
    usuarioActivo: document.getElementById('usuario-activo'),
    campoUsuarioActivo: document.getElementById('campo-usuario-activo'),
    errorUsuario: document.getElementById('error-usuario'),
    tituloDialogoUsuario: document.getElementById('titulo-dialogo-usuario'),
    guardarUsuarioBoton: document.getElementById('usuario-guardar'),
    usuarioCerrar: document.getElementById('usuario-cerrar'),
    usuarioCancelar: document.getElementById('usuario-cancelar'),
  };
}

function anunciar(mensaje) {
  const { estado } = elementos();
  if (estado) estado.textContent = mensaje;
}

function limpiarErrorFormulario(elemento) {
  if (!elemento) return;
  elemento.textContent = '';
  elemento.hidden = true;
}

function mostrarErrorFormulario(elemento, mensaje) {
  if (!elemento) return;
  elemento.textContent = mensaje;
  elemento.hidden = false;
}

function crearBotonAccion(texto, accion, id, titulo, peligro = false) {
  return crear('button', {
    clase: `boton ${peligro ? 'boton--peligro' : 'boton--secundario'} boton--pequeno`,
    texto,
    atributos: {
      type: 'button',
      'data-accion': accion,
      'data-id': id,
      'data-titulo': titulo,
      'aria-label': `${texto}: ${titulo}`,
    },
  });
}

function crearCeldaVacia(texto, columnas) {
  const fila = crear('tr');
  fila.append(
    crear('td', {
      clase: 'tabla__vacia',
      texto,
      atributos: { colspan: String(columnas) },
    })
  );
  return fila;
}

async function cargarCatalogos() {
  if (catalogosCargados) return true;
  const el = elementos();
  if (!el.libroAutor || !el.libroCategoria) return false;

  try {
    const [respuestaAutores, respuestaCategorias] = await Promise.all([
      api.autores(),
      api.categorias(FILTRO_SIN_ADULTOS),
    ]);

    el.libroAutor.replaceChildren(
      crear('option', { texto: 'Selecciona un autor', atributos: { value: '' } })
    );
    for (const autor of respuestaAutores?.datos || []) {
      el.libroAutor.append(crear('option', { texto: autor.nombre, atributos: { value: autor.id } }));
    }

    el.libroCategoria.replaceChildren(
      crear('option', { texto: 'Selecciona una categoría', atributos: { value: '' } })
    );
    for (const categoria of respuestaCategorias?.datos || []) {
      el.libroCategoria.append(
        crear('option', { texto: categoria.nombre, atributos: { value: categoria.id } })
      );
    }

    catalogosCargados = true;
    return true;
  } catch (error) {
    if (error instanceof ErrorApi && error.estado === 401) return false;
    mostrarError(error.message || 'No se pudieron cargar autores y categorías.');
    return false;
  }
}

async function cargarResumen() {
  const el = elementos();
  try {
    const respuesta = await api.reporteResumen();
    const datos = respuesta?.datos;
    if (!datos) throw new Error('El servidor no devolvió el resumen.');

    const totales = datos.totales || {};
    const metricas = [
      ['Libros activos', totales.libros_activos],
      ['Copias disponibles', `${totales.copias_disponibles} de ${totales.copias_totales}`],
      ['Usuarios activos', totales.usuarios_activos],
      ['Reservas activas', totales.reservas_activas],
      ['Préstamos activos', totales.prestamos_activos],
      ['Préstamos vencidos', totales.prestamos_vencidos],
      ['Usuarios con actividad (30 días)', datos.usuarios_con_actividad_30_dias],
    ];

    el.totales.replaceChildren();
    for (const [etiqueta, valor] of metricas) {
      const metrica = crear('div', { clase: 'metrica' });
      metrica.append(
        crear('dt', { texto: etiqueta }),
        crear('dd', { texto: valor === undefined || valor === null ? '—' : String(valor) })
      );
      el.totales.append(metrica);
    }

    if (el.generadoEn) {
      el.generadoEn.textContent = `Actualizado: ${formatearFechaHora(new Date())}`;
    }

    el.vencidos.replaceChildren();
    const vencidos = datos.vencidos?.prestamos || [];
    if (!vencidos.length) {
      el.vencidos.append(crear('p', { clase: 'ayuda', texto: 'No hay préstamos vencidos.' }));
    } else {
      el.vencidos.append(
        crear('h3', { texto: `Préstamos vencidos (${datos.vencidos.total})` })
      );
      const lista = crear('ul', { clase: 'lista-vencidos' });
      for (const prestamo of vencidos) {
        lista.append(
          crear('li', {
            texto: `«${prestamo.libro_titulo}» · ${prestamo.usuario_nombre} · venció el ${formatearFecha(
              prestamo.fecha_vencimiento
            )} (${prestamo.dias_vencido} ${prestamo.dias_vencido === 1 ? 'día' : 'días'})`,
          })
        );
      }
      el.vencidos.append(lista);
    }
    return true;
  } catch (error) {
    if (error instanceof ErrorApi && error.estado === 401) return false;
    mostrarError(error.message || 'No se pudo cargar el resumen.');
    return false;
  }
}

function renderizarLibros(respuesta) {
  const el = elementos();
  librosActuales = respuesta?.datos || [];
  el.listaLibros.replaceChildren();

  if (!librosActuales.length) {
    el.listaLibros.append(crearCeldaVacia('No hay libros que coincidan con la búsqueda.', 5));
  } else {
    for (const libro of librosActuales) {
      const fila = crear('tr');
      fila.append(
        crear('th', { texto: libro.titulo, atributos: { scope: 'row' } }),
        crear('td', { texto: libro.autor_nombre || '—' }),
        crear('td', { texto: libro.categoria_nombre || '—' }),
        crear('td', {
          clase: 'tabla__numero',
          texto: `${libro.copias_disponibles} / ${libro.copias_totales}`,
        })
      );

      const acciones = crear('td', { clase: 'tabla__acciones' });
      acciones.append(
        crearBotonAccion('Editar', 'editar-libro', libro.id, libro.titulo),
        crearBotonAccion('Eliminar', 'eliminar-libro', libro.id, libro.titulo, true)
      );
      fila.append(acciones);
      el.listaLibros.append(fila);
    }
  }

  const paginas = Math.max(1, Number(respuesta?.paginacion?.paginas) || 1);
  const total = Number(respuesta?.paginacion?.total) || 0;
  const paginaActual = Number(respuesta?.paginacion?.pagina) || 1;

  el.paginacion.hidden = paginas <= 1;
  el.paginaAnterior.disabled = paginaActual <= 1;
  el.paginaSiguiente.disabled = paginaActual >= paginas;
  el.paginaInfo.textContent = `Página ${paginaActual} de ${paginas} · ${total} ${
    total === 1 ? 'libro' : 'libros'
  }`;
}

async function cargarLibros() {
  const el = elementos();
  if (!el.listaLibros) return false;

  if (controladorLibros) controladorLibros.abort();
  const controlador = new AbortController();
  controladorLibros = controlador;
  el.listaLibros.setAttribute('aria-busy', 'true');

  try {
    const respuesta = await api.libros(
      {
        q,
        pagina,
        limite: LIMITE_LIBROS,
        orden: 'titulo',
        ...FILTRO_SIN_ADULTOS,
      },
      controlador.signal
    );
    renderizarLibros(respuesta);
    return true;
  } catch (error) {
    if (error instanceof ErrorApi && error.codigo === 'ABORTADO') return true;
    if (error instanceof ErrorApi && error.estado === 401) return false;
    mostrarError(error.message || 'No se pudieron cargar los libros.');
    return false;
  } finally {
    if (controladorLibros === controlador) {
      controladorLibros = null;
      el.listaLibros.removeAttribute('aria-busy');
    }
  }
}

function renderizarUsuarios(usuarios) {
  const el = elementos();
  usuariosActuales = usuarios;
  const usuarioActual = obtenerUsuario();
  el.listaUsuarios.replaceChildren();

  if (!usuarios.length) {
    el.listaUsuarios.append(crearCeldaVacia('No hay usuarios registrados.', 5));
    return;
  }

  for (const usuario of usuarios) {
    const esUsuarioActual = usuario.id === usuarioActual?.id;
    const fila = crear('tr');
    fila.append(
      crear('th', { texto: usuario.nombre, atributos: { scope: 'row' } }),
      crear('td', { texto: usuario.email }),
      crear('td', { texto: usuario.rol === 'admin' ? 'Administrador' : 'Usuario' }),
      crear('td', {
        clase: usuario.activo ? 'texto--exito' : 'texto--peligro',
        texto: usuario.activo ? 'Activa' : 'Inactiva',
      })
    );

    const acciones = crear('td', { clase: 'tabla__acciones' });
    acciones.append(
      crearBotonAccion('Editar', 'editar-usuario', usuario.id, usuario.nombre)
    );
    if (!esUsuarioActual) {
      acciones.append(
        crearBotonAccion('Eliminar', 'eliminar-usuario', usuario.id, usuario.nombre, true)
      );
    }
    fila.append(acciones);
    el.listaUsuarios.append(fila);
  }
}

async function cargarUsuarios() {
  const el = elementos();
  try {
    const respuesta = await api.usuarios();
    renderizarUsuarios(respuesta?.datos || []);
    return true;
  } catch (error) {
    if (error instanceof ErrorApi && error.estado === 401) return false;
    mostrarError(error.message || 'No se pudieron cargar los usuarios.');
    return false;
  }
}

async function abrirLibro(libro = null) {
  const el = elementos();
  if (!el.dialogoLibro) return;
  const catalogosListos = await cargarCatalogos();
  if (!catalogosListos) return;

  el.formLibro.reset();
  limpiarErrorFormulario(el.errorLibro);
  el.libroId.value = libro?.id || '';

  if (libro) {
    el.tituloDialogoLibro.textContent = 'Editar libro';
    el.guardarLibroBoton.textContent = 'Guardar cambios';
    el.libroIsbn.value = libro.isbn || '';
    el.libroTitulo.value = libro.titulo || '';
    el.libroAutor.value = libro.autor_id || '';
    el.libroCategoria.value = libro.categoria_id || '';
    el.libroAnio.value = libro.anio_publicacion ?? '';
    el.libroEditorial.value = libro.editorial || '';
    el.libroCopiasTotales.value = libro.copias_totales ?? 1;
    el.libroCopiasDisponibles.value = libro.copias_disponibles ?? 0;
    el.libroPortada.value = libro.portada_url || '';
    el.libroDescripcion.value = libro.descripcion || '';
    el.campoLibroActivo.hidden = false;
    el.libroActivo.checked = Boolean(libro.activo);
  } else {
    el.tituloDialogoLibro.textContent = 'Nuevo libro';
    el.guardarLibroBoton.textContent = 'Crear libro';
    el.libroCopiasTotales.value = '1';
    el.libroCopiasDisponibles.value = '1';
    el.campoLibroActivo.hidden = true;
    el.libroActivo.checked = true;
  }

  if (!el.dialogoLibro.open) el.dialogoLibro.showModal();
  el.libroIsbn.focus();
}

async function abrirUsuario(usuario = null) {
  const el = elementos();
  if (!el.dialogoUsuario) return;
  const usuarioActual = obtenerUsuario();

  el.formUsuario.reset();
  limpiarErrorFormulario(el.errorUsuario);
  el.usuarioId.value = usuario?.id || '';

  if (usuario) {
    const esUsuarioActual = usuario.id === usuarioActual?.id;
    el.tituloDialogoUsuario.textContent = 'Editar usuario';
    el.guardarUsuarioBoton.textContent = 'Guardar cambios';
    el.usuarioNombre.value = usuario.nombre || '';
    el.usuarioEmail.value = usuario.email || '';
    el.usuarioPassword.value = '';
    el.usuarioPassword.required = false;
    el.usuarioPasswordAyuda.textContent =
      'Déjala vacía para conservar la contraseña actual. Mínimo 6 caracteres si la cambias.';
    el.usuarioRol.value = usuario.rol || 'usuario';
    el.usuarioActivo.checked = Boolean(usuario.activo);
    el.campoUsuarioActivo.hidden = false;
    el.usuarioRol.disabled = esUsuarioActual;
    el.usuarioActivo.disabled = esUsuarioActual;
  } else {
    el.tituloDialogoUsuario.textContent = 'Nuevo usuario';
    el.guardarUsuarioBoton.textContent = 'Crear usuario';
    el.usuarioPassword.required = true;
    el.usuarioPasswordAyuda.textContent = 'Mínimo 6 caracteres.';
    el.usuarioRol.value = 'usuario';
    el.usuarioRol.disabled = false;
    el.usuarioActivo.disabled = false;
    el.campoUsuarioActivo.hidden = true;
    el.usuarioActivo.checked = true;
  }

  if (!el.dialogoUsuario.open) el.dialogoUsuario.showModal();
  el.usuarioNombre.focus();
}

function cerrarDialogo(dialogo) {
  if (dialogo?.open) dialogo.close();
}

function numeroDeCampo(elemento) {
  const valor = elemento.value.trim();
  if (valor === '') return undefined;
  return Number(valor);
}

async function guardarLibro(evento) {
  evento.preventDefault();
  const el = elementos();
  limpiarErrorFormulario(el.errorLibro);

  const total = numeroDeCampo(el.libroCopiasTotales);
  const disponibles = numeroDeCampo(el.libroCopiasDisponibles);
  if (!Number.isInteger(total) || total < 1) {
    mostrarErrorFormulario(el.errorLibro, 'Las copias totales deben ser un entero mayor que cero.');
    el.libroCopiasTotales.focus();
    return;
  }
  if (!Number.isInteger(disponibles) || disponibles < 0) {
    mostrarErrorFormulario(el.errorLibro, 'Las copias disponibles deben ser un entero no negativo.');
    el.libroCopiasDisponibles.focus();
    return;
  }
  if (disponibles > total) {
    mostrarErrorFormulario(
      el.errorLibro,
      'Las copias disponibles no pueden superar a las copias totales.'
    );
    el.libroCopiasDisponibles.focus();
    return;
  }

  const id = el.libroId.value;
  const anio = numeroDeCampo(el.libroAnio);
  const datos = {
    isbn: el.libroIsbn.value.trim(),
    titulo: el.libroTitulo.value.trim(),
    autor_id: el.libroAutor.value,
    categoria_id: el.libroCategoria.value,
    anio_publicacion: anio,
    editorial: el.libroEditorial.value.trim() || undefined,
    descripcion: el.libroDescripcion.value.trim() || undefined,
    portada_url: el.libroPortada.value.trim() || undefined,
    copias_totales: total,
    copias_disponibles: disponibles,
  };
  if (id) datos.activo = el.libroActivo.checked;

  el.guardarLibroBoton.disabled = true;
  el.guardarLibroBoton.textContent = 'Guardando…';
  try {
    if (id) await api.actualizarLibro(id, datos);
    else await api.crearLibro(datos);

    cerrarDialogo(el.dialogoLibro);
    mostrarAviso(id ? 'Libro actualizado.' : 'Libro creado.');
    window.dispatchEvent(new CustomEvent('biblioteca:datos-actualizados'));
    await Promise.all([cargarLibros(), cargarResumen()]);
  } catch (error) {
    if (error instanceof ErrorApi && error.estado === 401) return;
    mostrarErrorFormulario(el.errorLibro, error.message || 'No se pudo guardar el libro.');
  } finally {
    el.guardarLibroBoton.disabled = false;
    el.guardarLibroBoton.textContent = id ? 'Guardar cambios' : 'Crear libro';
  }
}

async function guardarUsuario(evento) {
  evento.preventDefault();
  const el = elementos();
  limpiarErrorFormulario(el.errorUsuario);

  const id = el.usuarioId.value;
  const password = el.usuarioPassword.value;
  if (!id && password.length < 6) {
    mostrarErrorFormulario(el.errorUsuario, 'La contraseña debe tener al menos 6 caracteres.');
    el.usuarioPassword.focus();
    return;
  }
  if (password && password.length < 6) {
    mostrarErrorFormulario(el.errorUsuario, 'La contraseña debe tener al menos 6 caracteres.');
    el.usuarioPassword.focus();
    return;
  }

  const datos = {
    nombre: el.usuarioNombre.value.trim(),
    email: el.usuarioEmail.value.trim(),
    rol: el.usuarioRol.value,
  };
  if (password) datos.password = password;
  if (id) datos.activo = el.usuarioActivo.checked;

  el.guardarUsuarioBoton.disabled = true;
  el.guardarUsuarioBoton.textContent = 'Guardando…';
  try {
    if (id) await api.actualizarUsuario(id, datos);
    else await api.crearUsuario(datos);

    cerrarDialogo(el.dialogoUsuario);
    mostrarAviso(id ? 'Usuario actualizado.' : 'Usuario creado.');
    await Promise.all([cargarUsuarios(), cargarResumen()]);
  } catch (error) {
    if (error instanceof ErrorApi && error.estado === 401) return;
    mostrarErrorFormulario(el.errorUsuario, error.message || 'No se pudo guardar el usuario.');
  } finally {
    el.guardarUsuarioBoton.disabled = false;
    el.guardarUsuarioBoton.textContent = id ? 'Guardar cambios' : 'Crear usuario';
  }
}

async function eliminarLibro(libro) {
  const confirmado = await confirmar({
    titulo: 'Eliminar libro',
    mensaje: `¿Eliminar «${libro.titulo}» del catálogo? Se ocultará de las búsquedas, pero no se borrará físicamente.`,
    textoConfirmar: 'Sí, eliminar',
  });
  if (!confirmado) return;

  try {
    await api.eliminarLibro(libro.id);
    mostrarAviso(`Libro eliminado: «${libro.titulo}».`);
    window.dispatchEvent(new CustomEvent('biblioteca:datos-actualizados'));
    await Promise.all([cargarLibros(), cargarResumen()]);
  } catch (error) {
    if (error instanceof ErrorApi && error.estado === 401) return;
    mostrarError(error.message || 'No se pudo eliminar el libro.');
  }
}

async function eliminarUsuario(usuario) {
  const confirmado = await confirmar({
    titulo: 'Desactivar usuario',
    mensaje: `¿Desactivar la cuenta de «${usuario.nombre}»? No se borrará físicamente, pero no podrá iniciar sesión.`,
    textoConfirmar: 'Sí, desactivar',
  });
  if (!confirmado) return;

  try {
    await api.eliminarUsuario(usuario.id);
    mostrarAviso(`Cuenta desactivada: «${usuario.nombre}».`);
    await Promise.all([cargarUsuarios(), cargarResumen()]);
  } catch (error) {
    if (error instanceof ErrorApi && error.estado === 401) return;
    mostrarError(error.message || 'No se pudo desactivar el usuario.');
  }
}

function renderizarResultadoImportacion(datos) {
  const el = elementos();
  el.resultadoImportacion.replaceChildren();
  if (!datos) return;

  const resumen = crear('p', {
    clase: datos.insertados > 0 ? 'resultado-importacion__exito' : 'resultado-importacion__aviso',
    texto: `Importación terminada: ${datos.insertados} insertados, ${datos.filasInvalidas} con errores de validación, ${datos.duplicados} duplicados y ${datos.lotesFallidos} lotes fallidos de ${datos.lotes.length}.`,
  });
  el.resultadoImportacion.append(resumen);

  const errores = datos.erroresValidacion || [];
  if (errores.length > 0) {
    el.resultadoImportacion.append(crear('h3', { texto: 'Filas con errores de validación' }));
    const lista = crear('ul', { clase: 'lista-errores' });
    for (const error of errores.slice(0, 10)) {
      lista.append(
        crear('li', {
          texto: `Línea ${error.linea}${error.isbn ? ` (${error.isbn})` : ''}: ${error.motivos.join(
            '; '
          )}`,
        })
      );
    }
    el.resultadoImportacion.append(lista);
    if (datos.erroresValidacionTotal > errores.length) {
      el.resultadoImportacion.append(
        crear('p', {
          clase: 'ayuda',
          texto: `Se muestran los primeros ${errores.length} de ${datos.erroresValidacionTotal} errores.`,
        })
      );
    }
  }

  const lotesFallidos = (datos.lotes || []).filter((lote) => lote.estado === 'error');
  if (lotesFallidos.length > 0) {
    el.resultadoImportacion.append(crear('h3', { texto: 'Lotes con error de inserción' }));
    const lista = crear('ul', { clase: 'lista-errores' });
    for (const lote of lotesFallidos.slice(0, 10)) {
      lista.append(
        crear('li', { texto: `Lote ${lote.lote}: ${lote.error}${lote.codigo ? ` (${lote.codigo})` : ''}` })
      );
    }
    el.resultadoImportacion.append(lista);
  }
}

async function importarCsv(evento) {
  evento.preventDefault();
  const el = elementos();
  const archivo = el.archivoCsv.files?.[0];
  el.resultadoImportacion.replaceChildren();

  if (!archivo) {
    mostrarErrorFormulario(el.resultadoImportacion, 'Selecciona un archivo CSV.');
    return;
  }
  if (archivo.size > 5 * 1024 * 1024) {
    mostrarErrorFormulario(el.resultadoImportacion, 'El archivo supera el límite de 5 MB.');
    return;
  }

  el.botonImportar.disabled = true;
  el.botonImportar.textContent = 'Importando…';
  try {
    const texto = await archivo.text();
    const respuesta = await api.importarLibros(texto);
    renderizarResultadoImportacion(respuesta?.datos);
    if (respuesta?.datos?.insertados > 0) {
      mostrarAviso(`Importación completada: ${respuesta.datos.insertados} libros insertados.`);
      window.dispatchEvent(new CustomEvent('biblioteca:datos-actualizados'));
      await Promise.all([cargarLibros(), cargarResumen()]);
    }
  } catch (error) {
    if (error instanceof ErrorApi && error.estado === 401) return;
    mostrarErrorFormulario(
      el.resultadoImportacion,
      error.message || 'No se pudo importar el archivo CSV.'
    );
  } finally {
    el.botonImportar.disabled = false;
    el.botonImportar.textContent = 'Importar CSV';
  }
}

export async function cargarAdmin() {
  if (!esAdmin() || cargando) return;
  const el = elementos();
  if (!el.vista) return;

  cargando = true;
  el.vista.setAttribute('aria-busy', 'true');
  anunciar('Cargando información del panel…');

  try {
    const resultados = await Promise.all([
      cargarCatalogos(),
      cargarResumen(),
      cargarLibros(),
      cargarUsuarios(),
    ]);
    anunciar(
      resultados.every(Boolean)
        ? 'Información del panel actualizada.'
        : 'Algunas secciones no se pudieron cargar. Revisa los avisos.'
    );
  } finally {
    cargando = false;
    el.vista.removeAttribute('aria-busy');
  }
}

export async function refrescarAdmin() {
  if (!esAdmin()) return;
  await cargarAdmin();
}

function conectarEventos() {
  const el = elementos();
  if (!el.vista) return;

  el.refrescar?.addEventListener('click', () => cargarAdmin());
  el.nuevoLibro?.addEventListener('click', () => abrirLibro(null));
  el.nuevoUsuario?.addEventListener('click', () => abrirUsuario(null));

  el.formBusqueda?.addEventListener('submit', (evento) => {
    evento.preventDefault();
    clearTimeout(temporizadorBusqueda);
    q = el.busqueda.value.trim();
    pagina = 1;
    cargarLibros();
  });

  el.busqueda?.addEventListener('input', () => {
    clearTimeout(temporizadorBusqueda);
    temporizadorBusqueda = setTimeout(() => {
      q = el.busqueda.value.trim();
      pagina = 1;
      cargarLibros();
    }, ESPERA_BUSQUEDA_MS);
  });

  el.paginaAnterior?.addEventListener('click', () => {
    if (pagina <= 1) return;
    pagina -= 1;
    cargarLibros();
  });

  el.paginaSiguiente?.addEventListener('click', () => {
    pagina += 1;
    cargarLibros();
  });

  el.listaLibros?.addEventListener('click', (evento) => {
    const boton = evento.target.closest('button[data-accion]');
    if (!boton) return;
    const libro = librosActuales.find((item) => item.id === boton.dataset.id);
    if (!libro) return;
    if (boton.dataset.accion === 'editar-libro') abrirLibro(libro);
    if (boton.dataset.accion === 'eliminar-libro') eliminarLibro(libro);
  });

  el.listaUsuarios?.addEventListener('click', (evento) => {
    const boton = evento.target.closest('button[data-accion]');
    if (!boton) return;
    const usuario = usuariosActuales.find((item) => item.id === boton.dataset.id);
    if (!usuario) return;
    if (boton.dataset.accion === 'editar-usuario') abrirUsuario(usuario);
    if (boton.dataset.accion === 'eliminar-usuario') eliminarUsuario(usuario);
  });

  el.formLibro?.addEventListener('submit', guardarLibro);
  el.formUsuario?.addEventListener('submit', guardarUsuario);
  el.formImportar?.addEventListener('submit', importarCsv);

  el.libroCerrar?.addEventListener('click', () => cerrarDialogo(el.dialogoLibro));
  el.libroCancelar?.addEventListener('click', () => cerrarDialogo(el.dialogoLibro));
  el.usuarioCerrar?.addEventListener('click', () => cerrarDialogo(el.dialogoUsuario));
  el.usuarioCancelar?.addEventListener('click', () => cerrarDialogo(el.dialogoUsuario));

  el.dialogoLibro?.addEventListener('close', () => limpiarErrorFormulario(el.errorLibro));
  el.dialogoUsuario?.addEventListener('close', () => limpiarErrorFormulario(el.errorUsuario));
}

export function inicializarAdmin() {
  if (inicializado) return;
  inicializado = true;
  conectarEventos();
}
