import {
  api,
  cerrarSesion,
  guardarSesion,
  haySesion,
  obtenerToken,
  obtenerUsuario,
  verificarServicio,
} from './api.js';
import { inicializarCatalogo, refrescarCatalogo } from './catalogo.js';
import { cargarCuenta, inicializarCuenta } from './cuenta.js';
import { cargarAdmin, inicializarAdmin } from './admin.js';
import { mostrarAviso, mostrarError } from './ui.js';

// ---------------------------------------------------------------------------
// Rutas y metadatos de cada vista.
// ---------------------------------------------------------------------------

const VISTAS = {
  catalogo: {
    seccion: 'vista-catalogo',
    encabezado: 'titulo-catalogo',
    titulo: 'Catálogo — Biblioteca Digital',
    etiqueta: 'Portal',
    seccionTopbar: 'Catálogo',
  },
  acceso: {
    seccion: 'vista-acceso',
    encabezado: 'titulo-acceso',
    titulo: 'Acceso — Biblioteca Digital',
  },
  cuenta: {
    seccion: 'vista-cuenta',
    encabezado: 'titulo-cuenta',
    titulo: 'Mis préstamos — Biblioteca Digital',
    etiqueta: 'Portal',
    seccionTopbar: 'Mis préstamos',
  },
  admin: {
    seccion: 'vista-admin',
    encabezado: 'titulo-admin',
  },
};

const PANELES_ADMIN = {
  resumen: {
    seccion: 'admin-panel-resumen',
    enlace: 'admin-enlace-resumen',
    titulo: 'Resumen general',
    etiqueta: 'Resumen',
    subtitulo: 'Indicadores generales de la biblioteca y accesos rápidos.',
  },
  libros: {
    seccion: 'admin-panel-libros',
    enlace: 'admin-enlace-libros',
    titulo: 'Gestión de libros',
    etiqueta: 'Libros',
    subtitulo: 'Crea, edita o da de baja lógica títulos del catálogo.',
  },
  usuarios: {
    seccion: 'admin-panel-usuarios',
    enlace: 'admin-enlace-usuarios',
    titulo: 'Gestión de usuarios',
    etiqueta: 'Usuarios',
    subtitulo: 'Consulta y administra las cuentas registradas en la biblioteca.',
  },
  importar: {
    seccion: 'admin-panel-importar',
    enlace: 'admin-enlace-importar',
    titulo: 'Importación de catálogo',
    etiqueta: 'Importar CSV',
    subtitulo: 'Carga masiva de libros desde un archivo CSV validado.',
  },
  reportes: {
    seccion: 'admin-panel-reportes',
    enlace: 'admin-enlace-reportes',
    titulo: 'Reportes',
    etiqueta: 'Reportes',
    subtitulo: 'Préstamos vencidos y estado general del sistema.',
  },
};

const PANEL_POR_DEFECTO = 'resumen';

// ---------------------------------------------------------------------------
// Estado local de la interfaz.
// ---------------------------------------------------------------------------

let pestanaAcceso = 'login';
let googleSdkPromise;
let googleInicializado = false;
let googleInicializando = false;
let adminVisitado = false;

// ---------------------------------------------------------------------------
// Elementos y utilidades.
// ---------------------------------------------------------------------------

function elementos() {
  return {
    cabeceraPublica: document.getElementById('cabecera-publica'),
    catalogoAcciones: document.getElementById('catalogo-acciones'),
    sidebar: document.getElementById('sidebar'),
    sidebarFondo: document.getElementById('sidebar-fondo'),
    navUsuario: document.getElementById('nav-usuario'),
    navAdmin: document.getElementById('nav-admin'),
    enlaceCatalogo: document.getElementById('enlace-catalogo'),
    enlaceCuenta: document.getElementById('enlace-cuenta'),
    enlaceAdmin: document.getElementById('enlace-admin'),
    topbar: document.getElementById('topbar'),
    topbarEtiqueta: document.getElementById('topbar-etiqueta'),
    topbarSeccion: document.getElementById('topbar-seccion'),
    topbarRol: document.getElementById('topbar-rol'),
    topbarFecha: document.getElementById('topbar-fecha'),
    topbarVerSitio: document.getElementById('topbar-ver-sitio'),
    menuMovil: document.getElementById('menu-movil'),
    sesionInicial: document.getElementById('sesion-inicial'),
    sesionNombre: document.getElementById('sesion-nombre'),
    sesionRol: document.getElementById('sesion-rol'),
    botonSalir: document.getElementById('boton-salir'),
    formLogin: document.getElementById('form-login'),
    errorLogin: document.getElementById('error-login'),
    formRegistro: document.getElementById('form-registro'),
    errorRegistro: document.getElementById('error-registro'),
    errorGoogle: document.getElementById('error-google'),
    avisoGoogle: document.getElementById('aviso-google'),
    googleButton: document.getElementById('google-button-container'),
    panelLogin: document.getElementById('panel-login'),
    panelRegistro: document.getElementById('panel-registro'),
    tabLogin: document.getElementById('tab-login'),
    tabRegistro: document.getElementById('tab-registro'),
    registroPassword: document.getElementById('registro-password'),
    registroPassword2: document.getElementById('registro-password2'),
    botonLogin: document.getElementById('login-submit'),
    botonRegistro: document.getElementById('registro-submit'),
    tituloAdmin: document.getElementById('titulo-admin'),
    adminSubtitulo: document.getElementById('admin-subtitulo'),
    tituloAcceso: document.getElementById('titulo-acceso'),
  };
}

function iniciales(nombre) {
  const partes = String(nombre || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!partes.length) return '?';
  const primera = partes[0].charAt(0);
  const segunda = partes.length > 1 ? partes[1].charAt(0) : '';
  return (primera + segunda).toUpperCase();
}

function etiquetaRol(usuario) {
  return usuario?.rol === 'admin' ? 'Administrador' : 'Usuario';
}

function formatearFechaLarga(fecha = new Date()) {
  const texto = new Intl.DateTimeFormat('es', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(fecha);
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function mostrarErrorFormulario(elemento, mensaje) {
  if (!elemento) return;
  elemento.textContent = mensaje;
  elemento.hidden = false;
}

function limpiarErrorFormulario(elemento) {
  if (!elemento) return;
  elemento.textContent = '';
  elemento.hidden = true;
}

function cerrarMenuMovil() {
  document.body.classList.remove('sidebar-abierta');
  const el = elementos();
  if (el.menuMovil) el.menuMovil.setAttribute('aria-expanded', 'false');
  if (el.sidebarFondo) el.sidebarFondo.hidden = true;
}

// ---------------------------------------------------------------------------
// Lectura de la ruta.
// ---------------------------------------------------------------------------

function leerHash() {
  return decodeURIComponent(window.location.hash.replace(/^#/, '')).trim();
}

function rutaDelHash() {
  const hash = leerHash();

  if (!hash) {
    if (obtenerUsuario()?.rol === 'admin') {
      return { vista: 'admin', panel: PANEL_POR_DEFECTO, porDefecto: true };
    }
    return { vista: 'catalogo', porDefecto: true };
  }

  if (hash === 'contenido') return { vista: null, ancla: true };
  if (hash === 'catalogo' || hash === 'cuenta' || hash === 'acceso') {
    return { vista: hash };
  }

  if (hash === 'admin') {
    return { vista: 'admin', panel: PANEL_POR_DEFECTO };
  }

  if (hash.startsWith('admin/')) {
    const panel = hash.slice('admin/'.length).split('/')[0];
    return {
      vista: 'admin',
      panel: Object.prototype.hasOwnProperty.call(PANELES_ADMIN, panel)
        ? panel
        : PANEL_POR_DEFECTO,
    };
  }

  return { vista: 'catalogo', desconocida: true };
}

function reemplazarHash(hash) {
  window.history.replaceState(null, '', hash);
}

function adaptarRutaSegunSesion(ruta) {
  const usuario = obtenerUsuario();
  const conectado = Boolean(usuario);

  if (!conectado) {
    if (ruta.vista === 'cuenta' || ruta.vista === 'admin') {
      reemplazarHash('#acceso');
      mostrarError('Inicia sesión para acceder a esa sección.');
      return { vista: 'acceso' };
    }
    return ruta;
  }

  const esAdmin = usuario.rol === 'admin';

  if (ruta.vista === 'acceso') {
    const destino = esAdmin ? '#admin/resumen' : '#catalogo';
    if (leerHash() !== destino.slice(1)) reemplazarHash(destino);
    return esAdmin ? { vista: 'admin', panel: PANEL_POR_DEFECTO } : { vista: 'catalogo' };
  }

  if (ruta.vista === 'cuenta' && esAdmin) {
    reemplazarHash('#admin/resumen');
    return { vista: 'admin', panel: PANEL_POR_DEFECTO };
  }

  if (ruta.vista === 'admin' && !esAdmin) {
    reemplazarHash('#catalogo');
    mostrarError('No tienes permiso para abrir el panel de administración.');
    return { vista: 'catalogo' };
  }

  if (ruta.porDefecto) {
    if (esAdmin) {
      reemplazarHash('#admin/resumen');
      return { vista: 'admin', panel: PANEL_POR_DEFECTO };
    }
    if (leerHash() === '') reemplazarHash('#catalogo');
    return { vista: 'catalogo' };
  }

  return ruta;
}

// ---------------------------------------------------------------------------
// Estado visual de la sesión y del layout.
// ---------------------------------------------------------------------------

function actualizarDatosSesion() {
  const el = elementos();
  const usuario = obtenerUsuario();
  const conectado = Boolean(usuario);
  const esAdmin = usuario?.rol === 'admin';

  if (el.sidebar) el.sidebar.hidden = !conectado;
  if (el.topbar) el.topbar.hidden = !conectado;
  if (el.cabeceraPublica) el.cabeceraPublica.hidden = conectado;
  if (el.catalogoAcciones) el.catalogoAcciones.hidden = conectado;

  if (el.navUsuario) el.navUsuario.hidden = !conectado || esAdmin;
  if (el.navAdmin) el.navAdmin.hidden = !esAdmin;

  if (el.enlaceCatalogo) el.enlaceCatalogo.hidden = !conectado || esAdmin;
  if (el.enlaceCuenta) el.enlaceCuenta.hidden = !conectado || esAdmin;
  if (el.enlaceAdmin) el.enlaceAdmin.hidden = !esAdmin;

  if (el.botonSalir) el.botonSalir.hidden = !conectado;

  if (el.sesionNombre) el.sesionNombre.textContent = conectado ? usuario.nombre : '';
  if (el.sesionInicial) el.sesionInicial.textContent = conectado ? iniciales(usuario.nombre) : '?';
  if (el.sesionRol) el.sesionRol.textContent = conectado ? etiquetaRol(usuario) : '';

  if (el.topbarRol) {
    el.topbarRol.hidden = !conectado;
    el.topbarRol.textContent = conectado ? etiquetaRol(usuario) : '';
    el.topbarRol.className = `badge ${esAdmin ? 'badge--claro' : 'badge--azul'}`;
  }

  if (el.topbarFecha) el.topbarFecha.textContent = conectado ? formatearFechaLarga() : '';

  if (el.topbarVerSitio) {
    el.topbarVerSitio.hidden = !esAdmin;
    el.topbarVerSitio.onclick = esAdmin
      ? (evento) => {
          evento.preventDefault();
          irA('#catalogo');
        }
      : null;
  }

  document.body.classList.remove('layout-invitado', 'layout-usuario', 'layout-admin');
  document.body.classList.add(
    !conectado ? 'layout-invitado' : esAdmin ? 'layout-admin' : 'layout-usuario'
  );
  document.body.dataset.layout = !conectado
    ? 'invitado'
    : esAdmin
      ? 'admin'
      : 'usuario';

  if (!conectado) cerrarMenuMovil();
}

function marcarNavegacion(ruta) {
  const el = elementos();
  const enlacesUsuario = {
    catalogo: el.enlaceCatalogo,
    cuenta: el.enlaceCuenta,
  };

  for (const [clave, enlace] of Object.entries(enlacesUsuario)) {
    if (!enlace) continue;
    if (ruta.vista === clave) enlace.setAttribute('aria-current', 'page');
    else enlace.removeAttribute('aria-current');
  }

  for (const [clave, panel] of Object.entries(PANELES_ADMIN)) {
    const enlace = document.getElementById(panel.enlace);
    if (!enlace) continue;
    if (ruta.vista === 'admin' && ruta.panel === clave) {
      enlace.setAttribute('aria-current', 'page');
    } else {
      enlace.removeAttribute('aria-current');
    }
  }

  const enlaceSitio = document.getElementById('admin-enlace-sitio');
  if (enlaceSitio) {
    if (ruta.vista === 'catalogo' && obtenerUsuario()?.rol === 'admin') {
      enlaceSitio.setAttribute('aria-current', 'page');
    } else {
      enlaceSitio.removeAttribute('aria-current');
    }
  }
}

// ---------------------------------------------------------------------------
// Pestañas del acceso.
// ---------------------------------------------------------------------------

function mostrarPestanaAcceso(nombre) {
  const el = elementos();
  if (!el.panelLogin || !el.panelRegistro) return;

  const esRegistro = nombre === 'registro';
  el.panelLogin.hidden = esRegistro;
  el.panelRegistro.hidden = !esRegistro;

  if (el.tabLogin) {
    el.tabLogin.classList.toggle('tab--activo', !esRegistro);
    el.tabLogin.setAttribute('aria-selected', String(!esRegistro));
  }
  if (el.tabRegistro) {
    el.tabRegistro.classList.toggle('tab--activo', esRegistro);
    el.tabRegistro.setAttribute('aria-selected', String(esRegistro));
  }

  if (esRegistro) inicializarAccesoGoogle();
}

function abrirAcceso(pestana) {
  pestanaAcceso = pestana === 'registro' ? 'registro' : 'login';
  if (leerHash() === 'acceso') {
    mostrarPestanaAcceso(pestanaAcceso);
    document.getElementById('titulo-acceso')?.focus({ preventScroll: true });
    return;
  }
  window.location.hash = '#acceso';
}

// ---------------------------------------------------------------------------
// Google Identity Services.
// ---------------------------------------------------------------------------

function cargarGoogleSdk() {
  if (window.google?.accounts?.id) return Promise.resolve(window.google);
  if (googleSdkPromise) return googleSdkPromise;

  googleSdkPromise = new Promise((resolve, reject) => {
    let script = document.querySelector('script[data-google-identity]');
    if (!script) {
      script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.dataset.googleIdentity = 'true';
      document.head.append(script);
    }

    script.addEventListener(
      'load',
      () => {
        if (window.google?.accounts?.id) resolve(window.google);
        else reject(new Error('Google no pudo cargar su servicio de acceso.'));
      },
      { once: true }
    );
    script.addEventListener(
      'error',
      () => reject(new Error('No se pudo cargar el servicio de acceso de Google.')),
      { once: true }
    );
  });

  return googleSdkPromise;
}

async function finalizarAccesoGoogle(credencial) {
  const el = elementos();
  limpiarErrorFormulario(el.errorGoogle);
  try {
    const respuesta = await api.iniciarSesionGoogle(credencial);
    const datos = respuesta?.datos;
    if (!datos?.token || !datos?.usuario) {
      throw new Error('La respuesta del servidor no incluyó la sesión.');
    }
    guardarSesion(datos.usuario, datos.token);
    adminVisitado = false;
    actualizarDatosSesion();
    mostrarAviso(`Bienvenido, ${datos.usuario.nombre}.`);
    irA(datos.usuario.rol === 'admin' ? '#admin/resumen' : '#catalogo');
  } catch (error) {
    mostrarErrorFormulario(
      el.errorGoogle,
      error.message || 'No se pudo iniciar sesión con Google.'
    );
  }
}

async function inicializarAccesoGoogle() {
  const el = elementos();
  if (!el.googleButton || googleInicializado || googleInicializando) return;
  if (el.panelRegistro?.hidden) return;

  googleInicializando = true;
  try {
    const respuesta = await api.googleConfig();
    const clientId = respuesta?.datos?.clientId;
    if (!respuesta?.datos?.configurada || !clientId) {
      if (el.avisoGoogle) {
        el.avisoGoogle.textContent = 'El acceso con Google aún no está configurado.';
        el.avisoGoogle.hidden = false;
      }
      return;
    }

    const google = await cargarGoogleSdk();
    google.accounts.id.initialize({
      client_id: clientId,
      ux_mode: 'popup',
      callback: ({ credential }) => {
        if (!credential) {
          mostrarErrorFormulario(el.errorGoogle, 'Google no devolvió una credencial válida.');
          return;
        }
        finalizarAccesoGoogle(credential);
      },
    });

    const ancho = Math.max(200, Math.min(320, el.googleButton.clientWidth || 320));
    google.accounts.id.renderButton(el.googleButton, {
      type: 'standard',
      theme: 'outline',
      size: 'large',
      text: 'continue_with',
      shape: 'rectangular',
      width: ancho,
    });
    googleInicializado = true;
    if (el.avisoGoogle) el.avisoGoogle.hidden = true;
  } catch (error) {
    mostrarErrorFormulario(
      el.errorGoogle,
      error.message || 'No se pudo preparar el acceso con Google.'
    );
  } finally {
    googleInicializando = false;
  }
}

// ---------------------------------------------------------------------------
// Render de vistas y paneles.
// ---------------------------------------------------------------------------

function mostrarVista(ruta) {
  for (const vista of Object.values(VISTAS)) {
    const seccion = document.getElementById(vista.seccion);
    if (seccion) seccion.hidden = true;
  }

  const vista = VISTAS[ruta.vista];
  if (!vista) return;
  const seccion = document.getElementById(vista.seccion);
  if (seccion) seccion.hidden = false;

  const el = elementos();
  document.body.dataset.vista =
    ruta.vista === 'admin' ? `admin/${ruta.panel}` : ruta.vista;

  if (ruta.vista === 'admin') {
    const panel = PANELES_ADMIN[ruta.panel] || PANELES_ADMIN[PANEL_POR_DEFECTO];
    for (const datos of Object.values(PANELES_ADMIN)) {
      const seccionPanel = document.getElementById(datos.seccion);
      if (seccionPanel) seccionPanel.hidden = datos.seccion !== panel.seccion;
    }
    if (el.tituloAdmin) el.tituloAdmin.textContent = panel.titulo;
    if (el.adminSubtitulo) el.adminSubtitulo.textContent = panel.subtitulo;
    document.title = `${panel.etiqueta} — Administración — Biblioteca Digital`;
    if (el.topbarEtiqueta) el.topbarEtiqueta.textContent = 'Administración';
    if (el.topbarSeccion) el.topbarSeccion.textContent = panel.etiqueta;
  } else {
    document.title = vista.titulo;
    if (el.topbarEtiqueta) el.topbarEtiqueta.textContent = vista.etiqueta || 'Portal';
    if (el.topbarSeccion) el.topbarSeccion.textContent = vista.seccionTopbar || '';
  }

  marcarNavegacion(ruta);
  cerrarMenuMovil();

  if (ruta.vista === 'acceso') {
    mostrarPestanaAcceso(pestanaAcceso);
    if (el.tituloAcceso) el.tituloAcceso.focus({ preventScroll: true });
  } else if (ruta.vista === 'cuenta') {
    cargarCuenta();
    document.getElementById('titulo-cuenta')?.focus({ preventScroll: true });
  } else if (ruta.vista === 'admin') {
    if (!adminVisitado) {
      adminVisitado = true;
      cargarAdmin();
    }
    document.getElementById('titulo-admin')?.focus({ preventScroll: true });
  } else {
    // Al volver al catálogo se recalcula el filtro según la sesión actual;
    // así el administrador tampoco ve la categoría para adultos en «Ver sitio».
    refrescarCatalogo();
    document.getElementById('titulo-catalogo')?.focus({ preventScroll: true });
  }
}

function navegar() {
  const ruta = rutaDelHash();

  if (ruta.ancla) {
    const visible = [...document.querySelectorAll('.vista')].find((s) => !s.hidden);
    const nombre = Object.entries(VISTAS).find(([, v]) => v.seccion === visible?.id)?.[0];
    reemplazarHash(
      nombre === 'admin'
        ? `#admin/${document.body.dataset.vista.split('/')[1] || PANEL_POR_DEFECTO}`
        : `#${nombre || 'catalogo'}`
    );
    document.getElementById('contenido')?.focus();
    return;
  }

  mostrarVista(adaptarRutaSegunSesion(ruta));
}

function irA(hash) {
  const destino = hash.startsWith('#') ? hash : `#${hash}`;
  if (window.location.hash === destino) {
    navegar();
    return;
  }
  window.location.hash = destino;
}

// ---------------------------------------------------------------------------
// Inicio y cierre de sesión.
// ---------------------------------------------------------------------------

async function manejarLogin(evento) {
  evento.preventDefault();
  const el = elementos();
  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;

  limpiarErrorFormulario(el.errorLogin);
  el.botonLogin.disabled = true;
  el.botonLogin.textContent = 'Entrando…';

  try {
    const respuesta = await api.login(email, password);
    const datos = respuesta?.datos;
    if (!datos?.token || !datos?.usuario) {
      throw new Error('La respuesta del servidor no incluyó la sesión.');
    }
    guardarSesion(datos.usuario, datos.token);
    adminVisitado = false;
    actualizarDatosSesion();
    el.formLogin.reset();
    mostrarAviso(`Bienvenido, ${datos.usuario.nombre}.`);
    irA(datos.usuario.rol === 'admin' ? '#admin/resumen' : '#catalogo');
  } catch (error) {
    mostrarErrorFormulario(el.errorLogin, error.message || 'No se pudo iniciar sesión.');
  } finally {
    el.botonLogin.disabled = false;
    el.botonLogin.textContent = 'Entrar';
  }
}

async function manejarRegistro(evento) {
  evento.preventDefault();
  const el = elementos();
  const nombre = document.getElementById('registro-nombre').value.trim();
  const email = document.getElementById('registro-email').value.trim();
  const password = el.registroPassword.value;
  const password2 = el.registroPassword2.value;

  limpiarErrorFormulario(el.errorRegistro);

  if (password !== password2) {
    mostrarErrorFormulario(el.errorRegistro, 'Las contraseñas no coinciden.');
    el.registroPassword2.focus();
    return;
  }

  el.botonRegistro.disabled = true;
  el.botonRegistro.textContent = 'Creando cuenta…';

  try {
    const respuesta = await api.registro({ nombre, email, password });
    const datos = respuesta?.datos;
    if (!datos?.token || !datos?.usuario) {
      throw new Error('La respuesta del servidor no incluyó la sesión.');
    }
    guardarSesion(datos.usuario, datos.token);
    adminVisitado = false;
    actualizarDatosSesion();
    el.formRegistro.reset();
    mostrarAviso(`Cuenta creada. Bienvenido, ${datos.usuario.nombre}.`);
    irA('#catalogo');
  } catch (error) {
    mostrarErrorFormulario(el.errorRegistro, error.message || 'No se pudo crear la cuenta.');
  } finally {
    el.botonRegistro.disabled = false;
    el.botonRegistro.textContent = 'Crear cuenta';
  }
}

function cerrarSesionActual() {
  cerrarSesion();
  adminVisitado = false;
  actualizarDatosSesion();
  mostrarAviso('Has cerrado sesión.');
  irA('#catalogo');
}

async function validarSesionGuardada() {
  if (!haySesion()) return;
  try {
    const respuesta = await api.me();
    const usuario = respuesta?.datos;
    if (usuario) guardarSesion(usuario, obtenerToken());
    actualizarDatosSesion();
  } catch {
    cerrarSesion();
    actualizarDatosSesion();
  }
}

// ---------------------------------------------------------------------------
// Eventos.
// ---------------------------------------------------------------------------

function conectarEventos() {
  const el = elementos();

  el.formLogin?.addEventListener('submit', manejarLogin);
  el.formRegistro?.addEventListener('submit', manejarRegistro);
  el.botonSalir?.addEventListener('click', cerrarSesionActual);

  el.tabLogin?.addEventListener('click', () => {
    pestanaAcceso = 'login';
    mostrarPestanaAcceso('login');
  });
  el.tabRegistro?.addEventListener('click', () => {
    pestanaAcceso = 'registro';
    mostrarPestanaAcceso('registro');
  });

  document.addEventListener('click', (evento) => {
    const abrir = evento.target.closest('[data-abrir-acceso]');
    if (abrir) {
      evento.preventDefault();
      abrirAcceso(abrir.dataset.abrirAcceso);
      return;
    }

    const pestana = evento.target.closest('[data-pestana]');
    if (pestana) {
      evento.preventDefault();
      pestanaAcceso = pestana.dataset.pestana === 'registro' ? 'registro' : 'login';
      mostrarPestanaAcceso(pestanaAcceso);
    }
  });

  el.menuMovil?.addEventListener('click', () => {
    const abierto = !document.body.classList.contains('sidebar-abierta');
    document.body.classList.toggle('sidebar-abierta', abierto);
    el.menuMovil.setAttribute('aria-expanded', String(abierto));
    if (el.sidebarFondo) el.sidebarFondo.hidden = !abierto;
  });

  el.sidebarFondo?.addEventListener('click', cerrarMenuMovil);

  document.addEventListener('keydown', (evento) => {
    if (evento.key === 'Escape') cerrarMenuMovil();
  });

  window.addEventListener('hashchange', navegar);

  window.addEventListener('biblioteca:sesion-expirada', () => {
    adminVisitado = false;
    actualizarDatosSesion();
    mostrarError('Tu sesión expiró. Vuelve a iniciar sesión.');
    if (['cuenta', 'admin'].includes(rutaDelHash().vista)) {
      irA('#acceso');
    } else {
      navegar();
    }
  });

  window.addEventListener('biblioteca:datos-actualizados', () => {
    refrescarCatalogo();
  });
}

function iniciar() {
  conectarEventos();
  actualizarDatosSesion();
  inicializarCatalogo();
  inicializarCuenta();
  inicializarAdmin();

  validarSesionGuardada().then(() => {
    navegar();
    verificarServicio().then((disponible) => {
      if (!disponible) {
        mostrarError('El servicio de la biblioteca no responde en este momento.');
      }
    });
  });
}

iniciar();
