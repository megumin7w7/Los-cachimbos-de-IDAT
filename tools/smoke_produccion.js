#!/usr/bin/env node
/**
 * Smoke de producción para la Biblioteca Digital.
 *
 * Comprueba contra una URL ya desplegada:
 *   1. GET /api/health y tiempo del primer request (arranque en frío aproximado).
 *   2. Login de un usuario normal.
 *   3. Reservar -> retirar -> devolver un libro disponible.
 *   4. Login de administrador e importación de un CSV de una fila.
 *   5. Limpieza de la reserva, el préstamo y el libro creados.
 *
 * Uso (PowerShell):
 *   $env:SMOKE_URL = "https://mi-proyecto.vercel.app"
 *   $env:SMOKE_EMAIL = "usuario1@biblioteca.com"
 *   $env:SMOKE_PASSWORD = "..."
 *   $env:SMOKE_ADMIN_EMAIL = "admin@biblioteca.com"
 *   $env:SMOKE_ADMIN_PASSWORD = "..."
 *   node tools/smoke_produccion.js
 *
 * También acepta --url, --timeout y --sin-importacion.
 * No contiene credenciales: todas se leen del entorno.
 */

const argumentos = process.argv.slice(2);

function valorArgumento(nombre) {
  const indice = argumentos.indexOf(nombre);
  return indice >= 0 ? argumentos[indice + 1] : undefined;
}

const URL_BASE = (valorArgumento('--url') || process.env.SMOKE_URL || '').replace(/\/+$/, '');
const TIMEOUT_MS = Number.parseInt(
  valorArgumento('--timeout') || process.env.SMOKE_TIMEOUT_MS || '30000',
  10
);
const CON_IMPORTACION = !argumentos.includes('--sin-importacion');
const CREDENCIALES = {
  usuario: {
    email: process.env.SMOKE_EMAIL,
    password: process.env.SMOKE_PASSWORD,
  },
  admin: {
    email: process.env.SMOKE_ADMIN_EMAIL,
    password: process.env.SMOKE_ADMIN_PASSWORD,
  },
};

let total = 0;
let fallos = 0;

function chequear(nombre, condicion, detalle = '') {
  total += 1;
  if (condicion) {
    console.log(`[PASS] ${nombre}${detalle ? ` — ${detalle}` : ''}`);
    return true;
  }
  fallos += 1;
  console.log(`[FAIL] ${nombre}${detalle ? ` — ${detalle}` : ''}`);
  return false;
}

function informar(mensaje) {
  console.log(`[INFO] ${mensaje}`);
}

async function peticion(ruta, { metodo = 'GET', token, cuerpo, tipo } = {}) {
  const inicio = performance.now();
  const respuesta = await fetch(`${URL_BASE}${ruta}`, {
    method: metodo,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(tipo ? { 'Content-Type': tipo } : {}),
    },
    body: cuerpo,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const texto = await respuesta.text();
  let datos = null;
  try {
    datos = texto ? JSON.parse(texto) : null;
  } catch {
    datos = texto;
  }
  return {
    estado: respuesta.status,
    datos,
    ms: Math.round(performance.now() - inicio),
  };
}

async function login(rol) {
  const { email, password } = CREDENCIALES[rol];
  const respuesta = await peticion('/api/auth/login', {
    metodo: 'POST',
    tipo: 'application/json',
    cuerpo: JSON.stringify({ email, password }),
  });
  const token = respuesta.datos?.datos?.token;
  const ok = chequear(
    `Login ${rol}`,
    respuesta.estado === 200 && Boolean(token),
    `HTTP ${respuesta.estado} en ${respuesta.ms} ms`
  );
  if (!ok) {
    throw new Error(`No se pudo iniciar sesión como ${rol}: ${JSON.stringify(respuesta.datos)}`);
  }
  return token;
}

function generarIsbn() {
  // ISBN-13 válido: prefijo 978 + 9 dígitos del reloj + dígito de control.
  const base = `978${String(Date.now()).slice(-9)}`;
  let suma = 0;
  for (let i = 0; i < 12; i += 1) {
    suma += Number(base[i]) * (i % 2 === 0 ? 1 : 3);
  }
  return `${base}${(10 - (suma % 10)) % 10}`;
}

function validarEntorno() {
  if (!URL_BASE) {
    console.error('ERROR: falta la URL. Usa --url https://... o la variable SMOKE_URL.');
    return false;
  }
  const faltantes = [];
  if (!CREDENCIALES.usuario.email) faltantes.push('SMOKE_EMAIL');
  if (!CREDENCIALES.usuario.password) faltantes.push('SMOKE_PASSWORD');
  if (CON_IMPORTACION) {
    if (!CREDENCIALES.admin.email) faltantes.push('SMOKE_ADMIN_EMAIL');
    if (!CREDENCIALES.admin.password) faltantes.push('SMOKE_ADMIN_PASSWORD');
  }
  if (faltantes.length > 0) {
    console.error(`ERROR: faltan variables de entorno: ${faltantes.join(', ')}`);
    return false;
  }
  if (!Number.isInteger(TIMEOUT_MS) || TIMEOUT_MS <= 0) {
    console.error('ERROR: el tiempo límite debe ser un entero positivo en milisegundos.');
    return false;
  }
  return true;
}

async function principal() {
  console.log(`Smoke de producción contra ${URL_BASE}`);
  console.log(`Tiempo límite por petición: ${TIMEOUT_MS} ms\n`);

  const saludFria = await peticion('/api/health');
  chequear(
    'Health',
    saludFria.estado === 200 && saludFria.datos?.estado === 'ok',
    `HTTP ${saludFria.estado} en ${saludFria.ms} ms`
  );
  informar(
    `Primer request (arranque en frío aproximado): ${saludFria.ms} ms. ` +
      'Para medir en frío de verdad, espera 10-15 min sin tráfico y repite.'
  );

  const saludCaliente = await peticion('/api/health');
  informar(`Segundo request (caliente): ${saludCaliente.ms} ms`);

  const tokenUsuario = await login('usuario');

  let reservaId = null;
  let prestamoId = null;
  let tokenAdmin = null;
  let tituloImportado = null;

  try {
    const reservas = (await peticion('/api/reservas/mis', { token: tokenUsuario })).datos?.datos ?? [];
    const prestamos = (await peticion('/api/prestamos', { token: tokenUsuario })).datos?.datos ?? [];
    const excluidos = new Set([
      ...reservas.map((reserva) => reserva.libro_id),
      ...prestamos.map((prestamo) => prestamo.libro_id),
    ]);

    const catalogo = await peticion('/api/libros?disponible=true&limite=100');
    const disponibles = catalogo.datos?.datos ?? [];
    const libro = disponibles.find((candidato) => !excluidos.has(candidato.id));

    if (
      chequear(
        'Libro disponible para la prueba',
        Boolean(libro),
        libro ? `«${libro.titulo}»` : 'no se encontró un libro libre de reservas y préstamos'
      )
    ) {
      const reserva = await peticion('/api/reservas', {
        metodo: 'POST',
        token: tokenUsuario,
        tipo: 'application/json',
        cuerpo: JSON.stringify({ libro_id: libro.id }),
      });
      reservaId = reserva.datos?.datos?.id ?? null;
      chequear(
        'Reservar',
        reserva.estado === 201 && Boolean(reservaId),
        `HTTP ${reserva.estado} en ${reserva.ms} ms`
      );

      if (reservaId) {
        const retiro = await peticion(`/api/reservas/${reservaId}/retirar`, {
          metodo: 'POST',
          token: tokenUsuario,
        });
        prestamoId = retiro.datos?.datos?.id ?? null;
        if (retiro.estado === 200 && prestamoId) {
          reservaId = null;
        }
        chequear(
          'Retirar reserva',
          retiro.estado === 200 && Boolean(prestamoId),
          `HTTP ${retiro.estado} en ${retiro.ms} ms`
        );

        if (prestamoId) {
          const devolucion = await peticion(`/api/prestamos/${prestamoId}/devolver`, {
            metodo: 'POST',
            token: tokenUsuario,
          });
          chequear(
            'Devolver préstamo',
            devolucion.estado === 200,
            `HTTP ${devolucion.estado} en ${devolucion.ms} ms`
          );
          if (devolucion.estado === 200) {
            prestamoId = null;
          }
        }
      }
    }

    if (CON_IMPORTACION) {
      tokenAdmin = await login('admin');

      const autores = (await peticion('/api/autores')).datos?.datos ?? [];
      const categorias = (await peticion('/api/categorias')).datos?.datos ?? [];
      const autor = autores[0];
      const categoria = categorias[0];

      if (
        chequear(
          'Catálogos para la importación',
          Boolean(autor && categoria),
          autor && categoria ? `${autores.length} autores, ${categorias.length} categorías` : ''
        )
      ) {
        const isbn = generarIsbn();
        tituloImportado = `Prueba de humo ${new Date().toISOString()}`;
        const csv = [
          'isbn,titulo,autor_id,categoria_id,copias_totales',
          `${isbn},"${tituloImportado}",${autor.id},${categoria.id},1`,
        ].join('\n');

        const importacion = await peticion('/api/libros/importar', {
          metodo: 'POST',
          token: tokenAdmin,
          tipo: 'text/csv',
          cuerpo: csv,
        });
        const resultado = importacion.datos?.datos;
        const modo = resultado?.modoProcesamiento;
        chequear(
          'Importar CSV',
          importacion.estado === 200 && (resultado?.insertados ?? 0) >= 1,
          `HTTP ${importacion.estado} en ${importacion.ms} ms; ` +
            `insertados: ${resultado?.insertados ?? 0}, errores: ${resultado?.filasInvalidas ?? '?'}`
        );
        chequear('Modo de procesamiento informado', Boolean(modo), String(modo ?? 'sin dato'));

        if (modo === 'worker') {
          informar('worker_threads funciona en producción.');
        } else {
          informar(
            `worker_threads no se usó («${modo ?? 'sin dato'}»). ` +
              'Es el plan B documentado para Vercel si se configuró IMPORTACION_EN_WORKER=false.'
          );
        }
      }
    } else {
      informar('Importación omitida por --sin-importacion.');
    }
  } finally {
    // Limpieza: no dejar reservas, préstamos ni libros de prueba.
    if (prestamoId) {
      const limpieza = await peticion(`/api/prestamos/${prestamoId}/devolver`, {
        metodo: 'POST',
        token: tokenUsuario,
      }).catch(() => null);
      informar(
        limpieza?.estado === 200
          ? 'Limpieza: préstamo devuelto.'
          : 'Limpieza: no se pudo devolver el préstamo de prueba.'
      );
    } else if (reservaId) {
      const limpieza = await peticion(`/api/reservas/${reservaId}`, {
        metodo: 'DELETE',
        token: tokenUsuario,
      }).catch(() => null);
      informar(
        limpieza?.estado === 200
          ? 'Limpieza: reserva cancelada.'
          : 'Limpieza: no se pudo cancelar la reserva de prueba.'
      );
    }

    if (tokenAdmin && tituloImportado) {
      const busqueda = await peticion(
        `/api/libros?q=${encodeURIComponent(tituloImportado)}&limite=10`,
        { token: tokenAdmin }
      ).catch(() => null);
      const creados = (busqueda?.datos?.datos ?? []).filter(
        (libro) => libro.titulo === tituloImportado
      );
      for (const libro of creados) {
        await peticion(`/api/libros/${libro.id}`, {
          metodo: 'DELETE',
          token: tokenAdmin,
        }).catch(() => null);
      }
      informar(`Limpieza: ${creados.length} libro(s) de importación eliminado(s) lógicamente.`);
    }
  }

  console.log(`\nResumen: ${total - fallos}/${total} chequeos PASS, ${fallos} FAIL.`);
  process.exitCode = fallos === 0 ? 0 : 1;
}

if (!validarEntorno()) {
  process.exit(1);
}

principal().catch((error) => {
  console.error(`\nERROR: ${error.message}`);
  process.exitCode = 1;
});
