# Estado del proyecto — Gestión de biblioteca digital

## Resumen ejecutivo

Proyecto con Fases 4, 5 y 6 completadas. Estructura base (Fases 0-1), base de datos (Fase 1 verificada), backend CRUD (Fase 2), autenticación y reglas de negocio (Fase 3, verificada), workers con importación CSV y reportes (Fase 4, verificada), frontend accesible con panel de administración (Fase 5) y pruebas unitarias e integración con cobertura (Fase 6, verificada).

## Decisiones tomadas

| Área | Decisión | Justificación |
| --- | --- | --- |
| Backend | Node.js LTS + Express (JS, módulos ES) | Cumple rúbrica: promesas, async/await, worker_threads |
| Base de datos | PostgreSQL en Supabase, paquete `pg` | Transacciones y bloqueo de filas para concurrencia |
| Validación | zod middleware | Esquemas reutilizables |
| Autenticación | JWT + bcryptjs, roles admin/usuario | Necesario para reservas y préstamos |
| Frontend | HTML + CSS + JS ES modules desde `public/` | Despliegue simple, fácil de mostrar |
| Pruebas | Jest + Supertest, cobertura 80% `src/` | Evidencia medible |
| Despliegue | Vercel + Supabase | Según requisito del plan |

## Criterios de éxito (Fase 0)

| Criterio | Estado | Evidencia |
| --- | --- | --- |
| docs/openapi.yaml válido | CUMPLE | 22,326 caracteres, contiene openapi/info/paths/components/securitySchemes/schemas |
| npm test definido | CUMPLE | Script definido en package.json |
| Git commit | CUMPLE | Commit a4fdc07 + 1aad697 |

## Criterios de éxito (Fase 1)

| Criterio | Estado | Evidencia |
| --- | --- | --- |
| db/migrations/001_esquema.sql | CUMPLE | 7,661 bytes, 7 tablas, CHECK, índices, pg_trgm, trigger, RLS |
| db/seed/ con datos | CUMPLE | 8 categorías, 15 autores, 30 libros, 5 usuarios (1 admin), reservas y préstamos |
| db/aplicar.js | CUMPLE | Aplica migración con confirmación si no es BD local |
| docs/er/er.mmd con atributos | CUMPLE | 1,866 bytes, todas las tablas con atributos |
| Paréntesis SQL balanceados | VERIFICADO | Sí |

## Archivos creados en Fase 1

- `db/migrations/001_esquema.sql` — tablas, tipos, claves, CHECK, índices, pg_trgm, trigger, RLS
- `db/seed/001_datos_ejemplo.sql` — 8 categorías, 15 autores, 30 libros, 5 usuarios, reservas, préstamos, historial
- `db/seed/generar_seed.mjs` — script para generar hashes bcrypt y seed SQL
- `db/aplicar.js` — aplica migración y seed a DATABASE_URL con confirmación
- `docs/er/er.mmd` — diagrama ER con atributos de todas las tablas

## Archivos creados en Fase 0 (previos)

- `package.json`, `.gitignore`, `.env.example`, `AGENTS.md`, `docs/PLAN.md`, `docs/openapi.yaml`, `docs/reglas_negocio.md`, `api/index.js`, `vercel.json`, `README.md`, `ESTADO.md`

## Criterios de éxito (Fase 2)

| Criterio | Estado | Evidencia |
| --- | --- | --- |
| `config/env.js` con validación | CUMPLE | Archivo creado, falla si falta variable |
| `db/pool.js` con pg Pool | CUMPLE | Pool max 10, SSL para producción |
| Middlewares creados | CUMPLE | requestId, validar (zod), errorHandler, notFound, asyncHandler |
| Rutas CRUD libros | CUMPLE | GET listar, GET por ID, POST, PUT, DELETE |
| Rutas CRUD usuarios | CUMPLE | GET listar, GET por ID, POST, PUT, DELETE |
| Búsqueda `q` con pg_trgm | VERIFICADO | `q=potter` encuentra Harry Potter |
| Paginación y orden | VERIFICADO | `limite=5` devuelve 5, total=30, paginas=6 |
| Servidor responde /api/health | VERIFICADO | `{ estado: 'ok' }` |
| SQL parametrizado | CUMPLE | Todas las consultas usan `$1, $2...` |
| Sin SQL concatenado | VERIFICADO | Búsqueda en src/ = 0 coincidencias |

## Criterios de éxito (Fase 3 — Autenticación y reglas de negocio)

| Criterio | Estado | Evidencia |
| --- | --- | --- |
| Registro, login y `me` con JWT + bcrypt | VERIFICADO | Smoke API 20/20: registro, login y `GET /auth/me` |
| Protección por rol | VERIFICADO | Usuario normal `POST /api/libros`: 403; admin `GET /api/usuarios`: 200 |
| Reservas con transacción | VERIFICADO | Crear, listar, cancelar y retirar reserva; smoke 20/20 |
| Préstamos e historial | VERIFICADO | Devolver préstamo e historial incluye el registro |
| Hashes del seed | CORREGIDO | `admin@biblioteca.com` / `Admin123!` y usuarios de ejemplo inician sesión |

## Criterios de éxito (Fase 4 — Workers, importación y reportes)

| Criterio | Estado | Evidencia |
| --- | --- | --- |
| Validadores síncronos y parser CSV | CUMPLE | `src/utils/validadores.js`, `src/utils/csv.js`, `src/utils/importadorCsv.js` |
| Pool con cola, tiempo límite y recuperación | VERIFICADO | `tools/verificar_worker_fallo.mjs`: 2 rechazos, 0 tareas colgadas, 0 bucles, health 200 |
| Benchmark con menos bloqueo | VERIFICADO | 85.2 % menos retraso máximo (66.1 ms → 9.8 ms) |
| Importación de 5 000 filas | VERIFICADO | 5 000 insertadas, 50 lotes, 0 fallidos, 631 ms |
| Reportes con `Promise.all` + `Promise.race` | VERIFICADO | `/api/reportes/resumen` y `/api/reportes/vencidos`; 403 para usuario normal |
| Documento de evidencia | CUMPLE | `docs/pruebas/benchmark_hilos.md`, `docs/pruebas/verificacion_fase4.md` |

## Criterios de éxito (Fase 5 — Frontend y administración)

| Criterio | Estado | Evidencia |
| --- | --- | --- |
| Acceso, catálogo, detalle y cuenta | CUMPLE | `public/index.html` y módulos de `public/js/` |
| Búsqueda con espera de 300 ms, filtros y paginación | VERIFICADO | 30 → 1 con «1984»; Ciencia = 2; «Solo disponibles» sin copias = 0; página 2 de 4 |
| Reserva, retiro y devolución desde la interfaz | VERIFICADO | Flujo real: reserva → retiro → devolución; historial y copias restauradas a 5 |
| Panel de administración con CRUD y resumen | VERIFICADO | Libro creado/editado/eliminado; usuario creado/editado/desactivado; métricas reales |
| Importación CSV desde el navegador | VERIFICADO | 2 insertados, 1 error de validación y 1 duplicado; 0 lotes fallidos |
| Guardia de rol | VERIFICADO | Usuario normal en `#admin`: redirección y alerta; enlace oculto |
| Accesibilidad WCAG 2.1 AA | CUMPLE | Lighthouse 100/100/100 en catálogo, acceso, cuenta y panel; foco visible, `aria-live`, 44 px |
| Flujo con teclado | VERIFICADO | `Tab`/`Enter` en navegación, búsqueda, diálogos, reserva, retiro y devolución |
| Manejo central de 401 | VERIFICADO | Token inválido: un solo aviso, sesión borrada y redirección a `#acceso` |
| Consola sin errores | VERIFICADO | Pestaña nueva y panel: 0 errores; log del servidor vacío |

## Criterios de éxito (Fase 6 — Pruebas)

| Criterio | Estado | Evidencia |
| --- | --- | --- |
| Unitarias de middlewares | VERIFICADO | `tests/unit/middlewares.test.js`: 16 pruebas |
| Servicios con repositorios simulados | VERIFICADO | `tests/unit/servicios.test.js`: 17 pruebas con `jest.unstable_mockModule` |
| Utilidades síncronas | VERIFICADO | `validadores` (14), `csv` (8) e `importadorCsv` (4) |
| Pool de workers | VERIFICADO | `tests/unit/pool.test.js`: 5 pruebas (paralelismo, fallo, límite y cierre) |
| Integración con Supertest | VERIFICADO | 52 pruebas: auth, libros, usuarios, reservas, préstamos y reportes |
| Concurrencia e importación | VERIFICADO | 10 reservas simultáneas sobre 3 copias; CSV con válidas, inválidas y duplicados |
| Seguridad básica | VERIFICADO | Inyección SQL en `q` = 0, 401 sin token, 403 por rol y 413 por cuerpo > 5 MB |
| Cobertura mínima | VERIFICADO | 95.37 % líneas y 84.85 % ramas; umbrales 80/70 en `jest.config.mjs` |
| `npm run test:cov` | VERIFICADO | 12 suites y 116 pruebas aprobadas, exit code 0 |
| Documento de resultados | CUMPLE | `docs/pruebas/RESULTADOS.md` con números reales |

## Archivos creados en Fase 4

- `src/utils/csv.js`, `src/utils/importadorCsv.js` — parser, normalización y lotes
- `src/workers/pool.js`, `src/workers/importarLibros.worker.js` — pool y worker
- `src/services/importacionService.js`, `src/controllers/importacionController.js` — importación
- `src/repositories/reporteRepository.js`, `src/services/reporteService.js`, `src/controllers/reporteController.js`, `src/routes/reportes.js` — reportes
- `tools/benchmark_hilos.js`, `tools/verificar_fase4.mjs`, `tools/verificar_worker_fallo.mjs` — verificación
- `docs/pruebas/benchmark_hilos.md`, `docs/pruebas/verificacion_fase4.md` — evidencia

## Archivos creados en Fase 5

- `public/index.html` — vistas, navegación, formularios, diálogos y regiones accesibles
- `public/css/estilo.css` — estilos adaptables, contraste, foco y movimiento reducido
- `public/js/api.js` — cliente de API, `AbortController`, `sessionStorage`, 401 y administración
- `public/js/ui.js` — utilidades DOM, fechas, avisos y confirmación
- `public/js/catalogo.js` — catálogo, búsqueda, filtros, detalle y reserva
- `public/js/cuenta.js` — reservas, préstamos, historial y acciones
- `public/js/admin.js` — panel, CRUD, importación y guardias
- `public/js/app.js` — enrutado por hash, sesión y ruta de administración
- `docs/ejemplos/importacion_ejemplo.csv` — CSV de ejemplo
- `REPORTE.md`, `docs/CHECKPOINT.md` — cierre de fase

## Archivos creados en Fase 6

- `jest.config.mjs` — ESM, `maxWorkers: 1` y umbrales 80 % líneas / 70 % ramas
- `tests/setup/env.cjs` — base local forzada y rechazo de hosts remotos
- `tests/setup/globalSetup.cjs` — creación del esquema si no existe
- `tests/helpers/baseDatos.js`, `tests/helpers/api.js` — reinicio del seed y cliente Supertest
- `tests/unit/` — middlewares, servicios simulados, validadores, CSV, importador y pool
- `tests/integration/` — auth, libros, usuarios, reservas, préstamos y reportes
- `docs/pruebas/RESULTADOS.md` — resultados y cobertura reales

## Pendientes

- **Fase 7:** preparación de despliegue (Vercel + Supabase), smoke de producción y `docs/despliegue.md`.
- **Fase 8:** informe final, guía de capturas, empaquetado y auditoría independiente.

## Preguntas abiertas

1. ¿El curso exige un framework frontend concreto?
2. ¿Fecha de entrega y ponderación de la rúbrica?
3. ¿Plantilla de informe institucional?
4. ¿Docker o segundo proyecto de Supabase para pruebas?
5. ¿Versión de Node instalada? (verificado: v22.20.0)
