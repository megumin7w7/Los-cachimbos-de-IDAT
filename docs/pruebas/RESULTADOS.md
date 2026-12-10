# Resultados de pruebas — Fase 6

- **Fecha:** 2026-12-09
- **Entorno:** Windows 11, Node.js v22.20.0, Jest 29.7.0, Supertest 6.3.4.
- **Base de datos:** PostgreSQL 18.6 local desechable en `127.0.0.1:55432/biblioteca_pruebas`.
  Nunca se ejecutaron pruebas contra Supabase ni contra la base de producción.
- **Comando ejecutado:**

```powershell
npm run test:cov
```

- **Resultado:** exit code `0`.

## Resumen real de la ejecución

| Métrica | Resultado |
| --- | --- |
| Suites | 12 aprobadas de 12 |
| Pruebas | 116 aprobadas de 116 |
| Fallos | 0 |
| Tiempo | 25.6 s |
| Cobertura de líneas | **95.37 %** (805/844) |
| Cobertura de ramas | **84.85 %** (437/515) |
| Cobertura de sentencias | 94.72 % (844/891) |
| Cobertura de funciones | 94.15 % (161/171) |

Umbrales configurados en `jest.config.mjs` y superados:

| Umbral | Mínimo | Obtenido | Estado |
| --- | --- | --- | --- |
| Líneas | 80 % | 95.37 % | PASS |
| Ramas | 70 % | 84.85 % | PASS |

## Distribución por suite

| Suite | Tipo | Pruebas | Estado |
| --- | --- | --- | --- |
| `tests/unit/validadores.test.js` | Unitaria | 14 | PASS |
| `tests/unit/csv.test.js` | Unitaria | 8 | PASS |
| `tests/unit/importadorCsv.test.js` | Unitaria | 4 | PASS |
| `tests/unit/middlewares.test.js` | Unitaria | 16 | PASS |
| `tests/unit/servicios.test.js` | Unitaria (repositorios simulados) | 17 | PASS |
| `tests/unit/pool.test.js` | Unitaria (worker_threads) | 5 | PASS |
| `tests/integration/auth.test.js` | Integración | 11 | PASS |
| `tests/integration/libros.test.js` | Integración | 12 | PASS |
| `tests/integration/usuarios.test.js` | Integración | 9 | PASS |
| `tests/integration/reservas.test.js` | Integración | 11 | PASS |
| `tests/integration/prestamos.test.js` | Integración | 5 | PASS |
| `tests/integration/reportes.test.js` | Integración | 4 | PASS |

## Requisito → prueba → resultado

| Requisito del plan | Prueba que lo cubre | Resultado |
| --- | --- | --- |
| Unitarias de `validar`, `autorizar` y `errorHandler` | `tests/unit/middlewares.test.js`: token ausente/válido/expirado, roles, `propioOAdmin`, zod, errores de PostgreSQL y formato `{ error }` | PASS |
| Servicios con repositorios simulados | `tests/unit/servicios.test.js`: `libroService`, `usuarioService`, `authService` y `reporteService` con `jest.unstable_mockModule` | PASS |
| Utilidades síncronas | `tests/unit/validadores.test.js`, `csv.test.js`, `importadorCsv.test.js`: ISBN-13, fechas, UUID, URL, CSV con comillas/CRLF/BOM, duplicados y lotes | PASS |
| Pool de workers | `tests/unit/pool.test.js`: paralelismo, error de tarea, worker que no arranca sin bucle, tiempo límite y cierre | PASS |
| Integración de CRUD completo | `tests/integration/libros.test.js` y `usuarios.test.js`: crear, listar, obtener, actualizar, eliminar lógicamente, duplicados, 404 y permisos | PASS |
| Autenticación | `tests/integration/auth.test.js`: registro, login, `me`, usuario inactivo, token inválido y expirado, JSON mal formado | PASS |
| Reglas de negocio | `tests/integration/reservas.test.js` y `prestamos.test.js`: copias, límite de 5 reservas, límite de 3 préstamos, retiro, devolución e historial | PASS |
| Concurrencia | `tests/integration/reservas.test.js`: 10 reservas simultáneas sobre 3 copias → 3 éxitos y 7 conflictos; copias finales 0 | PASS |
| Importación CSV | `tests/integration/libros.test.js`: 2 filas insertadas, 1 inválida, duplicados en segunda carga, 413 por cuerpo > 5 MB, 401/403 | PASS |
| Reportes | `tests/integration/reportes.test.js`: resumen, vencidos, devolución que limpia el reporte, 401/403; `servicios.test.js` cubre el límite de 5 s con `Promise.race` | PASS |
| Seguridad: inyección SQL en `q` | `tests/integration/libros.test.js`: `q=' OR 1=1 --` devuelve 0 resultados | PASS |
| Seguridad: acceso sin token | `auth`, `libros`, `usuarios`, `reservas`, `prestamos`, `reportes`: 401 | PASS |
| Seguridad: rol insuficiente | Usuario normal recibe 403 en escritura de libros, usuarios, importación, reportes y préstamos ajenos | PASS |
| Seguridad: cuerpo demasiado grande | `libros.test.js`: 413 con el mensaje «El cuerpo de la petición es demasiado grande» | PASS |
| Cobertura mínima forzada | `jest.config.mjs` con `coverageThreshold.global` de 80 % en líneas y 70 % en ramas; la ejecución termina con código 0 | PASS |

## Aislamiento y reproducibilidad

- `tests/setup/env.cjs` fuerza `NODE_ENV=test`, un `JWT_SECRET` de pruebas y
  `DATABASE_URL` desde `TEST_DATABASE_URL`.
- Si el host de la base no es `localhost`, `127.0.0.1` o `::1`, el arranque de
  las pruebas falla con un error explícito. Así se evita apuntar a producción.
- `tests/setup/globalSetup.cjs` crea el esquema desde `db/migrations/001_esquema.sql`
  si no existe.
- `tests/helpers/baseDatos.js` trunca las tablas y reaplica el seed antes de cada
  prueba de integración.
- `jest.config.mjs` usa `maxWorkers: 1` porque las suites de integración comparten
  la misma base local.

## Limitaciones conocidas

- Las pruebas de integración requieren el clúster local en el puerto `55432`.
  Si no está levantado, la ejecución falla por conexión y no por una aserción.
- Las líneas no cubiertas son, principalmente, el `process.exit(1)` de
  `src/config/env.js` (8-10) y el manejador de errores del pool de `pg`
  (`src/db/pool.js:22`); son rutas de arranque o de fallo global que no deben
  provocarse durante una suite.
- Las pruebas no verifican el diseño visual ni la accesibilidad; eso se cubrió
  con Lighthouse y navegador en la Fase 5.
