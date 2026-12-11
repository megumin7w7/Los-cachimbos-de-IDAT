# Reporte — Fases 4, 5, 6 y preparación de la Fase 7

- **Fecha:** 2026-12-09
- **Alcance Fase 4:** validadores síncronos, parser CSV, pool de `worker_threads`, `POST /api/libros/importar` con inserción por lotes, `GET /api/reportes/resumen` y `GET /api/reportes/vencidos` con `Promise.all` + `Promise.race`, benchmark del event loop y verificación de fallo de worker.
- **Alcance Fase 5 (completado en este cierre):** panel de administración con resumen, CRUD de libros, CRUD de usuarios, importación CSV desde el navegador y control de acceso por rol. El catálogo, acceso, detalle, reservas y préstamos ya se entregaron en el commit `5cd3fbd`.
- **Alcance Fase 6:** pruebas unitarias de middlewares, servicios con repositorios simulados, utilidades síncronas y pool; pruebas de integración de autenticación, CRUD, reglas de negocio, concurrencia, importación y reportes; cobertura mínima forzada con Jest.
- **Alcance Fase 7 (preparación):** `vercel.json` moderno, entrada serverless, modo de importación para serverless, smoke de producción y guía de despliegue. **La publicación real sigue pendiente de las credenciales del usuario.**
- **Base de datos usada:** clúster PostgreSQL local desechable en `127.0.0.1:55432/biblioteca_pruebas`, creado y sembrado para estas pruebas. Nunca se usó la base de Supabase.

## Resultado

**Todos los chequeos locales ejecutados: PASS.** Los chequeos en la nube (Supabase y Vercel) figuran como PENDIENTES en la sección de la Fase 7 y no se declaran cerrados.

## Fase 4 — evidencia real

| # | Chequeo | Evidencia | Resultado |
| --- | --- | --- | --- |
| 1 | Sintaxis del backend | `node --check` sobre todos los archivos de `src/`: `Sintaxis backend OK` | PASS |
| 2 | Benchmark con y sin worker | `node tools/benchmark_hilos.js`: hilo principal 75.7 ms con retraso máximo de 66.1 ms; worker 85.5 ms con retraso máximo de 9.8 ms; **85.2 % menos bloqueo** | PASS |
| 3 | Fallo de worker rechaza la promesa | `node tools/verificar_worker_fallo.mjs`: 2 intentos rechazados, 0 tareas colgadas, 0 workers en bucle y `GET /api/health` responde 200 tras los fallos | PASS |
| 4 | Importación pequeña, duplicados y validación | `node tools/verificar_fase4.mjs`: 3 filas → 2 insertadas, 1 inválida; usuario normal recibe 403 | PASS |
| 5 | Importación de 5 000 filas | Misma ejecución: 5 000 filas válidas, 50 lotes, 0 lotes fallidos, 631 ms; 5 002 libros con prefijo de prueba en la base | PASS |
| 6 | Inserción por lotes con `Promise.allSettled` | `src/services/importacionService.js`: cada lote en transacción; los fallos se informan por lote sin abortar el resto | PASS |
| 7 | Reporte de resumen | `GET /api/reportes/resumen`: 200 con totales, vencidos, más prestados y usuarios activos; 30 libros activos antes de importar y 5 032 después | PASS |
| 8 | Reporte de vencidos | `GET /api/reportes/vencidos`: 200, 1 préstamo vencido en el seed | PASS |
| 9 | Autorización de reportes e importación | Usuario normal: 403 en `/api/reportes/resumen` y en `POST /api/libros/importar` | PASS |
| 10 | `Promise.all` + `Promise.race` | `src/services/reporteService.js`: cuatro consultas en paralelo y límite de 5 s con `Promise.race`; error 503 si se supera | PASS |
| 11 | Salida reproducible | `docs/pruebas/verificacion_fase4.md` y `docs/pruebas/benchmark_hilos.md` con las salidas reales | PASS |

## Fase 5 — panel de administración, evidencia real

| # | Chequeo | Evidencia | Resultado |
| --- | --- | --- | --- |
| 12 | Carga del panel con datos reales | Navegador: 30 libros activos, 91 copias disponibles, 5 usuarios activos, 2 reservas, 3 préstamos y 1 vencido; estado «Información del panel actualizada.» | PASS |
| 13 | CRUD de libros | Creado «Prueba UI Panel Admin» (ISBN 9788499999999), editado a «Prueba UI Panel Admin (editado)» con 1/2 copias y eliminado lógicamente; avisos «Libro creado/actualizado/eliminado» y 0 errores de consola | PASS |
| 14 | CRUD de usuarios | Creado «QA Panel Admin» (`qa.panel@biblioteca.test`), editado a «QA Panel Editado» y desactivado; la tabla muestra «Inactiva» | PASS |
| 15 | Importación CSV desde el navegador | `docs/ejemplos/importacion_ejemplo.csv`: 2 insertados, 1 error de validación (línea 5: ISBN, autor y categoría inválidos) y 1 duplicado; 0 lotes fallidos | PASS |
| 16 | Guardia de rol en la interfaz | Usuario normal en `#admin`: redirección a `#catalogo`, enlace «Administración» oculto y alerta «No tienes permiso para abrir el panel de administración.» | PASS |
| 17 | Accesibilidad del panel | Lighthouse: `accessibility: 1` (100), `best-practices: 1`, `seo: 1` | PASS |
| 18 | Consola del navegador | 0 mensajes de error durante CRUD, importación y guardia de rol | PASS |
| 19 | Capturas | `docs/evidencias/fase5/panel_admin.jpeg` y `panel_admin_lighthouse.html` (carpeta ignorada por Git); capturas previas del catálogo y la cuenta en la misma carpeta | PASS |
| 20 | Núcleo del frontend ya entregado | Commit `5cd3fbd`: smoke 20/20, flujo real de reserva → retiro → devolución, teclado y Lighthouse 100/100/100 en catálogo, acceso y cuenta | PASS |

## Fase 6 — pruebas, evidencia real

| # | Chequeo | Evidencia | Resultado |
| --- | --- | --- | --- |
| 21 | Configuración de Jest para ESM | `jest.config.mjs`: `setupFiles`, `globalSetup`, `maxWorkers: 1`, cobertura de `src/**/*.js` y umbrales 80 % líneas / 70 % ramas | PASS |
| 22 | Ejecución completa | `npm run test:cov`: **12 suites y 116 pruebas aprobadas**, 0 fallos, exit code 0 | PASS |
| 23 | Cobertura de líneas | 805/844 = **95.37 %** (mínimo 80 %) | PASS |
| 24 | Cobertura de ramas | 437/515 = **84.85 %** (mínimo 70 %) | PASS |
| 25 | Unitarias de middlewares | `tests/unit/middlewares.test.js`: autenticación, roles, validación zod, `errorHandler`, 404, `requestId` y `asyncHandler` | PASS |
| 26 | Servicios con repositorios simulados | `tests/unit/servicios.test.js`: 17 pruebas de `libroService`, `usuarioService`, `authService` y `reporteService` con `jest.unstable_mockModule` | PASS |
| 27 | Utilidades síncronas | `validadores` 14 pruebas, `csv` 8 y `importadorCsv` 4 | PASS |
| 28 | Pool de workers | `tests/unit/pool.test.js`: paralelismo, error de tarea, worker caído sin bucle, tiempo límite y cierre | PASS |
| 29 | Integración de autenticación y CRUD | 52 pruebas en `tests/integration/`: registro/login/me, libros, usuarios, reservas, préstamos y reportes | PASS |
| 30 | Reglas de negocio y concurrencia | Límite de 5 reservas y 3 préstamos; 10 reservas simultáneas sobre 3 copias → 3 éxitos y 7 conflictos | PASS |
| 31 | Importación CSV por API | Válidas insertadas, inválidas informadas, duplicados detectados y 413 para cuerpo > 5 MB | PASS |
| 32 | Seguridad básica | Inyección SQL en `q` devuelve 0; 401 sin token; 403 por rol; 413 por tamaño | PASS |
| 33 | Aislamiento de la base de pruebas | `tests/setup/env.cjs` rechaza cualquier host que no sea local; seed reiniciado por suite; nunca se usó Supabase | PASS |
| 34 | Documento de resultados | `docs/pruebas/RESULTADOS.md` con tabla requisito → prueba → resultado y números reales | PASS |

## Criterios de aceptación del plan

| Criterio | Evidencia | Estado |
| --- | --- | --- |
| El benchmark muestra menos bloqueo con worker | 85.2 % menos retraso máximo del event loop (66.1 ms → 9.8 ms) | PASS |
| Si un worker falla, la promesa se rechaza y el servidor sigue vivo | Chequeo 3: rechazo, sin tareas colgadas, health 200 | PASS |
| Se importan 5 000 filas | Chequeo 5: 5 000 insertadas en 50 lotes, 0 fallidos | PASS |
| Panel con CRUD de libros y usuarios, CSV y resumen | Chequeos 12-15 | PASS |
| Flujo completo con solo teclado | Verificado en el núcleo de Fase 5; los formularios nuevos usan `<dialog>`, etiquetas y foco inicial | PASS |
| Lighthouse de accesibilidad ≥ 90 en tres páginas | 100/100/100 en catálogo, acceso y cuenta; 100 en el panel | PASS |
| axe sin violaciones graves | Incluido en Lighthouse; sin fallos | PASS |
| Capturas del antes y después del número de pasos | `docs/evidencias/fase5/01-catalogo.png` a `05-cuenta.png` y `panel_admin.jpeg` | PASS |
| `npm run test:cov` pasa y cumple los umbrales | Chequeos 22-24: exit 0, 95.37 % líneas y 84.85 % ramas | PASS |

## Fase 7 — preparación y verificación pública parcial

| # | Chequeo | Evidencia | Resultado |
| --- | --- | --- | --- |
| 35 | `vercel.json` moderno y válido | `framework: null`; rewrite `/api/(.*)` → `/api`; sin `builds` ni variables `@...`; validado con `ConvertFrom-Json` | PASS |
| 36 | Entrada serverless invocable | `api/index.js` exporta una función (`typeof = function`, invocable) con las variables de producción | PASS |
| 37 | `PORT` opcional en Vercel | `src/config/env.js` ya no exige `PORT`; usa 3000 por defecto | PASS |
| 38 | Importación en serverless | `IMPORTACION_EN_WORKER=false` procesa en el hilo principal; sin variable intenta el worker y usa el hilo principal como respaldo; `true` exige el worker | PASS |
| 39 | Pruebas de las nuevas rutas | `tests/unit/importacionService.test.js`: 6 pruebas nuevas; `npm test` deja **13 suites, 122 pruebas, 0 fallos** | PASS |
| 40 | Cobertura tras los cambios | `npm run test:cov`: **95.67 % líneas** (819/856) y **85.74 % ramas** (445/519), por encima de 80 %/70 % | PASS |
| 41 | Smoke en modo hilo principal | Servidor local en `:3100` con `IMPORTACION_EN_WORKER=false`: **10/10 PASS**, `modoProcesamiento: hilo-principal`, limpieza correcta | PASS |
| 42 | Smoke en modo worker | Servidor local en `:3101` sin la variable: **10/10 PASS**, `modoProcesamiento: worker`, `worker_threads` funciona en Node local | PASS |
| 43 | Guía de despliegue | `docs/despliegue.md`: Supabase, RLS, variables, preview/producción, smoke, arranque en frío, secretos, rollback y problemas frecuentes | PASS |
| 44 | Sin secretos en el repositorio | `git ls-files` sin `.env`; `git grep` sin cadenas `usuario:contraseña` ni tokens con formato de secreto | PASS |
| 45 | Migración sin filtrar la URL | `db/aplicar.js` ya no imprime `DATABASE_URL`; muestra solo host y base de datos | PASS |
| 46 | Disponibilidad y lecturas públicas de producción | Web y `/api/health`: HTTP 200; `GET /api/libros?pagina=1&limite=1`: 1 fila, total 30; `GET /api/categorias`: 8 filas; comprobado el 2026-12-09 | PASS parcial |
| 47 | RLS en las tablas de Supabase | El usuario compartió el resultado de la consulta: las 7 tablas existen y las 7 tienen `rls_activo = true`; falta confirmar que Vercel usa este mismo proyecto | PASS (evidencia del usuario) |
| 48 | Smoke transaccional y arranque en frío | No ejecutados; el smoke crea/modifica datos y requiere cuentas de prueba y autorización para el entorno elegido | PENDIENTE |

## Archivos de la fase

**Fase 4**
- `src/utils/csv.js` — parser CSV síncrono.
- `src/utils/validadores.js` — ISBN-13, fechas, UUID, URL y validación de libros.
- `src/utils/importadorCsv.js` — normalización, duplicados, lotes y errores por línea.
- `src/workers/pool.js` — cola FIFO, tiempo límite y recuperación perezosa sin bucles.
- `src/workers/importarLibros.worker.js` — parseo y validación dentro del hilo.
- `src/services/importacionService.js` — worker + inserción transaccional por lotes con `Promise.allSettled`.
- `src/repositories/reporteRepository.js`, `src/services/reporteService.js` — consultas y `Promise.all` + `Promise.race`.
- `src/controllers/importacionController.js`, `src/controllers/reporteController.js`, `src/routes/reportes.js` — API.
- `tools/benchmark_hilos.js`, `tools/verificar_fase4.mjs`, `tools/verificar_worker_fallo.mjs` — evidencia reproducible.
- `docs/pruebas/benchmark_hilos.md`, `docs/pruebas/verificacion_fase4.md`.

**Fase 5 (panel)**
- `public/index.html` — vista de administración, tabla de libros y usuarios, formularios y diálogos.
- `public/js/admin.js` — resumen, CRUD, importación, guardias y eventos.
- `public/js/api.js` — métodos de administración, cuerpo `text/csv` y tiempo máximo extendido.
- `public/js/app.js` — ruta `#admin`, visibilidad del enlace y redirecciones por rol.
- `public/css/estilo.css` — métricas, tablas, formularios en rejilla, avisos y adaptación móvil.
- `docs/ejemplos/importacion_ejemplo.csv` — archivo de ejemplo real.

**Fase 6**
- `jest.config.mjs` — configuración ESM, cobertura y umbrales.
- `tests/setup/env.cjs`, `tests/setup/globalSetup.cjs` — entorno local y esquema.
- `tests/helpers/baseDatos.js`, `tests/helpers/api.js` — seed y Supertest.
- `tests/unit/` — validadores, CSV, importador, middlewares, servicios y pool.
- `tests/integration/` — auth, libros, usuarios, reservas, préstamos y reportes.
- `docs/pruebas/RESULTADOS.md` — resultados y cobertura reales.

**Fase 7 (preparación)**
- `vercel.json` — configuración moderna: rewrite de `/api/*` y `public/` servido por la CDN.
- `src/config/env.js` — `PORT` opcional para Vercel.
- `src/services/importacionService.js` — worker opcional, hilo principal y respaldo serverless.
- `tools/smoke_produccion.js` — health, login, reserva → retiro → devolución, CSV, modo de procesamiento y limpieza.
- `tests/unit/importacionService.test.js` — 6 pruebas de los modos de importación.
- `db/aplicar.js` — no imprime la cadena de conexión.
- `.gitignore` — excluye `.vercel/`.
- `docs/despliegue.md` — guía completa y lista de pendientes para cerrar la fase.

## Pendientes

- **Fase 7 (cierre):** crear/confirmar Supabase y Vercel, cargar variables, desplegar, ejecutar el smoke contra la URL pública y medir el arranque en frío.
- **Fase 8:** informe final, guía de capturas, empaquetado y auditoría independiente.

## Incremento local — Fases 1 + 5

Este incremento no cierra el despliegue: el usuario eligió no añadir barrera de edad y no se modificó ninguna base remota. La migración actual solo agrega la categoría; no crea libros ni autores de demostración.

| Chequeo | Evidencia | Resultado |
| --- | --- | --- |
| Migración aditiva | `db/migrations/003_categoria_hentai_demo.sql` agrega la categoría con `ON CONFLICT` y no inserta libros ni autores | PASS (revisión estática) |
| Instalación inicial | `db/aplicar.js` ejecuta la migración 003 antes del seed | PASS (inspección de flujo) |
| Compatibilidad del seed de pruebas | La comprobación de PowerShell confirmó que el seed de integración conserva 8 categorías y 30 libros; la migración no se incluye en el seed de pruebas | PASS |
| Favicon | PowerShell pudo parsear `public/favicon.svg` como XML y confirmar el enlace desde `public/index.html` | PASS |
| Sintaxis JavaScript | `node --check db/aplicar.js`, `node --check db/seed/generar_seed.mjs` y `node --check public/js/catalogo.js` | PASS |
| Formato del diff | `git diff --check` | PASS |
| Suite Jest | `npm test -- --runInBand` no pudo iniciar: `ECONNREFUSED 127.0.0.1:55432`; el intento aislado falló al parsear JSON de configuración antes de ejecutar pruebas | BLOQUEADO (entorno local) |
| Supabase / Vercel | No se conectó ni modificó la base remota; ejecutar manualmente 003 para la categoría y 004 para ocultar registros demo existentes, y desplegar el commit | PENDIENTE |

El incremento queda preparado localmente, pero no se declara cerrada la fase hasta aplicar la migración y completar las verificaciones pendientes.

### Corrección posterior

Se retiró de la migración la inserción de los tres libros ficticios y el autor demo antes de aplicar SQL en Supabase. La migración queda limitada a añadir `Hentai (18+)`; verificado con búsqueda estática de `INSERT INTO libros`, `DEMO-HENTAI` y `NO VERIFICADO` en el archivo.

Para las fichas que pudieron haberse insertado antes de esa corrección, `db/migrations/004_inactivar_fichas_demo.sql` las marca inactivas por sus tres IDs exactos. La consulta del catálogo excluye `activo = false`; no se borran físicamente filas ni historial.

## Fase 5 — nombre de la web

| Chequeo | Evidencia | Resultado |
| --- | --- | --- |
| Marca visible y accesible | `public/index.html`: encabezado, aria-label, descripción, pie y título inicial usan «La Gran Biblioteca de Alejandría» | PASS |
| Títulos de navegación | `public/js/app.js`: las cuatro vistas actualizan `document.title` con el nombre nuevo | PASS |
| Alcance | No se modificaron navegación, autenticación, catálogo ni favicon | PASS |
| Validación de sintaxis/diff | `node --check public/js/app.js`, búsqueda de `Biblioteca Digital` en `public/` y `git diff --check` | PASS |

## Fase 7 — agotamiento de conexiones (parcial)

| Chequeo | Evidencia | Resultado |
| --- | --- | --- |
| Pool de Node.js en serverless | `src/db/pool.js` limita el pool a 1 conexión por instancia; `node --check src/db/pool.js` | PASS |
| Modo de conexión | Supabase recomienda Transaction Pooler para funciones serverless; la documentación ahora indica puerto 6543 y no Session Pooler/5432 | PASS (documentación oficial consultada) |
| Variables y despliegue | No se leyó `.env`; falta que el usuario actualice `DATABASE_URL` en Vercel Production/Preview y redepliegue | PENDIENTE |

## Fase 5 — logo PNG del encabezado (parcial)

| Chequeo | Evidencia | Resultado |
| --- | --- | --- |
| Marca del encabezado | `public/index.html` usa `public/favicon.png` como imagen decorativa con etiqueta accesible en el enlace | PASS |
| Presentación | `public/css/estilo.css` mantiene el tamaño y hover del logo y adapta el PNG con `object-fit: cover` | PASS |
| Archivo y diff | PNG existente; el glifo anterior ya no aparece; `git diff --check` | PASS |
| Portadas en `public/img/hentai` | No se conectaron al catálogo; pendiente confirmar autorización de uso y que el contenido represente exclusivamente adultos | PENDIENTE |

## Fase 5 — música de YouTube (reemplazada por audio local)

| Chequeo | Evidencia | Resultado |
| --- | --- | --- |
| Reproductor | El iframe de YouTube fue sustituido por un archivo MP3 local en el apartado siguiente | SUPERSEDIDO |
| Autoplay | YouTube podía bloquear el audio; la versión actual reintenta tras una interacción | SUPERSEDIDO |
| Política de seguridad | Se retiró el origen de YouTube de `frame-src`; se conserva el origen de Google Sign-In | PASS |
| Despliegue | La implementación anterior ya no es la activa; validar el MP3 local tras el despliegue | SUPERSEDIDO |

## Fase 5 — música local en segundo plano (parcial)

| Chequeo | Evidencia | Resultado |
| --- | --- | --- |
| Archivo | MP3 en `public/audio/`; el usuario confirmó que tiene derechos para publicarlo | PASS |
| Interfaz | `<audio>` oculto, en bucle y sin controles visibles | PASS (revisión estática) |
| Reproducción | Intenta reproducir al cargar y reintenta ante la primera interacción tras el rechazo esperado `NotAllowedError` | PASS (revisión estática) |
| Despliegue | Pendiente desplegar y probar; el navegador puede exigir una interacción antes de permitir sonido | PENDIENTE |

## Rediseño SaaS y publicación en producción — 2026-12-11

| Chequeo | Evidencia | Resultado |
| --- | --- | --- |
| Interfaz única por rol | `public/index.html` usa un solo documento con layouts invitado, usuario y admin; el portal de usuario conserva la cabecera clara y la consola admin usa sidebar azul oscuro | PASS |
| Rutas y guardias | Rutas `#catalogo`, `#cuenta`, `#acceso` y `#admin/*`; un usuario normal no accede a administración y un admin no ve el portal de usuario | PASS |
| Registro por correo | En navegador local, una cuenta nueva entró directamente al portal de usuario con rol `usuario` y sesión activa | PASS |
| Credenciales admin | `admin@biblioteca.com` / `12345678`: hash bcrypt actualizado en Supabase, `bcrypt.compare` devolvió `true`, login de producción HTTP 200 y la contraseña anterior devolvió 401 | PASS |
| Pruebas de integración | `npm test -- --runInBand` contra PostgreSQL local desechable en `127.0.0.1:55433`: 13 suites, 126 pruebas, 0 fallos, 30.272 s | PASS |
| Verificación estática | `node --check` de todos los módulos, 164 IDs únicos, 138 referencias `getElementById` resueltas y `git diff --check` sin errores | PASS |
| Responsive | Edge headless a 390 × 844: sin desbordamiento horizontal; sidebar fuera de lienzo y menú operativo en usuario y admin | PASS |
| Música de fondo | MP3 servido desde `/audio/`, `readyState: 4` y `paused: false` en producción tras 217 s de reproducción, volumen 0.35 | PASS |
| Despliegue | `https://biblioteca-two-jade.vercel.app` sirve el HTML nuevo con `estilo.css?v=roles-2`; salud 200 y catálogo, login admin/usuario, cuenta y los cuatro paneles admin verificados en navegador | PASS |
| Google Client ID | Variable presente en Vercel Production y Preview; `/api/auth/google/config` responde `configurada: true` con un cliente de 72 caracteres | PASS |
| Origen autorizado de Google | El navegador de producción muestra `[GSI_LOGGER]: The given origin is not allowed for the given client ID`; falta agregar `https://biblioteca-two-jade.vercel.app` en Google Cloud | BLOQUEADO (acción del usuario) |
| Escrituras en producción | No se ejecutó el smoke transaccional para respetar la regla de probar solo con PostgreSQL local desechable; toda la comprobación de producción fue de solo lectura | PASS (alcance) |
| Archivos locales | `.vercelignore` excluye del despliegue el RAR, ZIP, DOCX y la carpeta local de audio; el MP3 del sitio sí se publica | PASS |

El rediseño y el despliegue quedan cerrados salvo el origen autorizado de Google. Una vez guardado en Google Cloud, el cambio puede tardar unos minutos en propagarse; después hay que recargar la pantalla de registro y confirmar que el error `GSI_LOGGER` desaparece.

## Categoría para adultos oculta al administrador — 2026-12-11

| Chequeo | Evidencia | Resultado |
| --- | --- | --- |
| Catálogo público | Invitado y usuario normal: `Hentai (18+)` presente en el filtro; al seleccionarla aparece su libro | PASS |
| Consola admin | Sesión `admin@biblioteca.com`: la tabla muestra 30 libros, el formulario 8 categorías y ningún panel contiene `hentai` ni `18+` | PASS |
| «Ver sitio» como admin | El catálogo abierto desde la sesión admin envía `excluirAdultos=true` y tampoco muestra la categoría ni sus libros | PASS |
| Backend | `GET /api/categorias?excluirAdultos=true` y `GET /api/libros?excluirAdultos=true` filtran por nombre de categoría; sin el parámetro se conserva el catálogo completo | PASS |
| Reportes | Resumen, vencidos, más prestados y usuarios con actividad omiten los libros y movimientos de la categoría adulta | PASS |
| Pruebas | `npm test -- --runInBand` contra PostgreSQL local desechable en `127.0.0.1:55433`: 14 suites, 129 pruebas, 0 fallos, 24.024 s | PASS |
| Navegador local | Invitado y usuario con 9 categorías; administrador con 8; peticiones admin con `excluirAdultos=true` y sin coincidencias en el texto visible | PASS |
| Producción | `https://biblioteca-two-jade.vercel.app`: catálogo público con 42 libros y 9 categorías; admin con 30 libros, 8 categorías y `0` coincidencias; reporte con 30 libros activos y 90/91 copias | PASS |
| Despliegue | Commit `53bd318` en `origin/vercel-deploy`; `npx vercel --prod --yes` publicó el alias de producción y el JS servido contiene `excluirAdultos` | PASS |
| Archivos locales | No se modificaron ni borraron los archivos sin rastrear del usuario | PASS |
