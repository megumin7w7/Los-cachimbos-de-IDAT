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

const VISTAS = {
  catalogo: {
    seccion: 'vista-catalogo',
    titulo: 'Catálogo — La Gran Biblioteca de Alejandría',
    encabezado: 'titulo-catalogo',
  },
  acceso: {
    seccion: 'vista-acceso',
    titulo: 'Crear cuenta — La Gran Biblioteca de Alejandría',
    encabezado: 'titulo-acceso',
  },
  cuenta: {
    seccion: 'vista-cuenta',
    titulo: 'Mis reservas y préstamos — La Gran Biblioteca de Alejandría',
    encabezado: 'titulo-cuenta',
  },
  admin: {
    seccion: 'vista-admin',
    titulo: 'Administración — La Gran Biblioteca de Alejandría',
    encabezado: 'titulo-admin',
  },
};

function elementos() {
  return {
    enlaceCatalogo: document.getElementById('enlace-catalogo'),
    enlaceCuenta: document.getElementById('enlace-cuenta'),
    enlaceAdmin: document.getElementById('enlace-admin'),
    enlaceAcceso: document.getElementById('enlace-acceso'),
    sesionNombre: document.getElementById('sesion-nombre'),
    botonSalir: document.getElementById('boton-salir'),
    formLogin: document.getElementById('form-login'),
    errorLogin: document.getElementById('error-login'),
    formRegistro: document.getElementById('form-registro'),
    errorRegistro: document.getElementById('error-registro'),
    errorGoogle: document.getElementById('error-google'),
    avisoGoogle: document.getElementById('aviso-google'),
    googleButton: document.getElementById('google-button-container'),
    registroPassword: document.getElementById('registro-password'),
    registroPassword2: document.getElementById('registro-password2'),
    botonLogin: document.getElementById('login-submit'),
    botonRegistro: document.getElementById('registro-submit'),
  };
}

function actualizarInterfazSesion() {
  const el = elementos();
  const usuario = obtenerUsuario();
  const conectado = Boolean(usuario);

  if (el.enlaceCuenta) el.enlaceCuenta.hidden = !conectado;
  if (el.enlaceAdmin) {
    el.enlaceAdmin.hidden = !conectado || usuario?.rol !== 'admin';
  }
  if (el.enlaceAcceso) el.enlaceAcceso.hidden = conectado;
  if (el.sesionNombre) {
    el.sesionNombre.hidden = !conectado;
    el.sesionNombre.textContent = conectado ? `Hola, ${usuario.nombre}` : '';
  }
  if (el.botonSalir) el.botonSalir.hidden = !conectado;
}

function vistaDelHash() {
  const nombre = window.location.hash.replace(/^#/, '');
  return Object.prototype.hasOwnProperty.call(VISTAS, nombre)
    ? nombre
    : haySesion()
      ? 'catalogo'
      : 'acceso';
}

let googleSdkPromise;
let googleInicializado = false;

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
    actualizarInterfazSesion();
    mostrarAviso(`Bienvenido, ${datos.usuario.nombre}.`);
    window.location.hash = '#catalogo';
  } catch (error) {
    mostrarErrorFormulario(el.errorGoogle, error.message || 'No se pudo iniciar sesión con Google.');
  }
}

async function inicializarAccesoGoogle() {
  const el = elementos();
  if (!el.googleButton || googleInicializado) return;
  googleInicializado = true;

  try {
    const respuesta = await api.googleConfig();
    const clientId = respuesta?.datos?.clientId;
    if (!respuesta?.datos?.configurada || !clientId) {
      el.avisoGoogle.textContent = 'El acceso con Google aún no está configurado.';
      el.avisoGoogle.hidden = false;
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
    google.accounts.id.renderButton(el.googleButton, {
      type: 'standard',
      theme: 'outline',
      size: 'large',
      text: 'continue_with',
      shape: 'rectangular',
      width: 320,
    });
  } catch (error) {
    mostrarErrorFormulario(
      el.errorGoogle,
      error.message || 'No se pudo preparar el acceso con Google.'
    );
  }
}

function mostrarVista(nombre, { enfocar = true } = {}) {
  for (const [clave, vista] of Object.entries(VISTAS)) {
    const seccion = document.getElementById(vista.seccion);
    if (seccion) seccion.hidden = clave !== nombre;
  }

  const el = elementos();
  const enlaces = {
    catalogo: el.enlaceCatalogo,
    cuenta: el.enlaceCuenta,
    admin: el.enlaceAdmin,
    acceso: el.enlaceAcceso,
  };
  for (const [clave, enlace] of Object.entries(enlaces)) {
    if (enlace) {
      if (clave === nombre) enlace.setAttribute('aria-current', 'page');
      else enlace.removeAttribute('aria-current');
    }
  }

  document.title = VISTAS[nombre].titulo;

  if (nombre === 'acceso') inicializarAccesoGoogle();
  if (nombre === 'cuenta') cargarCuenta();
  if (nombre === 'admin') cargarAdmin();

  if (enfocar) {
    const encabezado = document.getElementById(VISTAS[nombre].encabezado);
    encabezado?.focus({ preventScroll: true });
  }
}

function resolverVista() {
  const nombre = vistaDelHash();
  if (nombre === 'cuenta' && !haySesion()) {
    window.history.replaceState(null, '', '#acceso');
    mostrarError('Inicia sesión para ver tus reservas y préstamos.');
    return 'acceso';
  }
  if (nombre === 'admin') {
    if (!haySesion()) {
      window.history.replaceState(null, '', '#acceso');
      mostrarError('Inicia sesión como administrador para abrir el panel.');
      return 'acceso';
    }
    if (obtenerUsuario()?.rol !== 'admin') {
      window.history.replaceState(null, '', '#catalogo');
      mostrarError('No tienes permiso para abrir el panel de administración.');
      return 'catalogo';
    }
  }
  return nombre;
}

function navegar() {
  // El enlace «Saltar al contenido» usa #contenido. No es una vista:
  // mantenemos la pantalla actual, enfocamos el contenido y restauramos el hash.
  if (window.location.hash === '#contenido') {
    const seccionVisible = [...document.querySelectorAll('.vista')].find(
      (seccion) => !seccion.hidden
    );
    const vistaActual =
      Object.entries(VISTAS).find(([, vista]) => vista.seccion === seccionVisible?.id)?.[0] ||
      'catalogo';
    window.history.replaceState(null, '', `#${vistaActual}`);
    document.getElementById('contenido')?.focus();
    return;
  }
  mostrarVista(resolverVista());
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
    actualizarInterfazSesion();
    el.formLogin.reset();
    mostrarAviso(`Bienvenido, ${datos.usuario.nombre}.`);
    window.location.hash = '#catalogo';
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
    actualizarInterfazSesion();
    el.formRegistro.reset();
    mostrarAviso(`Cuenta creada. Bienvenido, ${datos.usuario.nombre}.`);
    window.location.hash = '#catalogo';
  } catch (error) {
    mostrarErrorFormulario(el.errorRegistro, error.message || 'No se pudo crear la cuenta.');
  } finally {
    el.botonRegistro.disabled = false;
    el.botonRegistro.textContent = 'Crear cuenta';
  }
}

function cerrarSesionActual() {
  cerrarSesion();
  actualizarInterfazSesion();
  mostrarAviso('Has cerrado sesión.');
  if (['cuenta', 'admin'].includes(vistaDelHash())) window.location.hash = '#catalogo';
}

async function validarSesionGuardada() {
  if (!haySesion()) return;
  try {
    const respuesta = await api.me();
    const usuario = respuesta?.datos;
    if (usuario) guardarSesion(usuario, obtenerToken());
    actualizarInterfazSesion();
    if (vistaDelHash() === 'admin' && usuario?.rol !== 'admin') {
      window.location.hash = '#catalogo';
    }
  } catch {
    cerrarSesion();
    actualizarInterfazSesion();
    if (['cuenta', 'admin'].includes(vistaDelHash())) window.location.hash = '#acceso';
  }
}

function conectarEventos() {
  const el = elementos();

  el.formLogin?.addEventListener('submit', manejarLogin);
  el.formRegistro?.addEventListener('submit', manejarRegistro);
  el.botonSalir?.addEventListener('click', cerrarSesionActual);

  window.addEventListener('hashchange', navegar);

  window.addEventListener('biblioteca:sesion-expirada', () => {
    actualizarInterfazSesion();
    mostrarError('Tu sesión expiró. Vuelve a iniciar sesión.');
    if (['cuenta', 'admin'].includes(vistaDelHash())) window.location.hash = '#acceso';
  });

  window.addEventListener('biblioteca:datos-actualizados', () => {
    refrescarCatalogo();
  });
}

function iniciar() {
  conectarEventos();
  actualizarInterfazSesion();
  inicializarCatalogo();
  inicializarCuenta();
  inicializarAdmin();

  // Validación silenciosa de la sesión guardada.
  validarSesionGuardada().then(() => {
    mostrarVista(resolverVista(), { enfocar: false });
  });

  verificarServicio().then((disponible) => {
    if (!disponible) {
      mostrarError('El servicio de la biblioteca no responde en este momento.');
    }
  });
}

iniciar();
