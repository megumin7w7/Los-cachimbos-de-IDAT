# Plan de desarrollo — Gestión de biblioteca digital

Proyecto individual · Node.js + Express + Supabase (PostgreSQL) + Vercel · Para OpenCode y Cline con sub-agentes

## 0. Decisiones por defecto

| Tema | Decisión | Motivo |
| --- | --- | --- |
| Backend | Node.js LTS + Express (JavaScript, módulos ES) | La rúbrica pide promesas, llamadas síncronas y asíncronas y multihilos: encaja con async/await, Promise y worker_threads |
| Base de datos | PostgreSQL en Supabase, acceso con el paquete `pg` por el pooler de Supabase | Permite transacciones y bloqueo de filas para reservar y devolver sin errores de concurrencia |
| Validación | zod en un middleware | Esquemas reutilizables y mensajes claros |
| Autenticación | JWT + bcryptjs; roles `admin` y `usuario` | Necesaria para reservar y devolver a nombre de alguien |
| Frontend | HTML + CSS + JavaScript con módulos ES, servido desde `public/` | Menos piezas, despliegue simple, código fácil de mostrar en capturas. Cambiar a React solo si el curso lo exige |
| Pruebas | Jest + Supertest, cobertura mínima 80 % de `src/` | Evidencia medible |
| Accesibilidad | Meta WCAG 2.1 AA, verificada con Lighthouse y axe | La situación pide una interfaz intuitiva y accesible |
| Despliegue | Vercel (Express como función serverless + estáticos) y Supabase | Lo que pediste. Los agentes deben leer la documentación vigente de ambos antes de configurar |

**Reglas de negocio:** préstamo de 14 días; máximo 3 préstamos activos y 5 reservas activas por usuario; la reserva dura 48 h; no se puede reservar dos veces el mismo libro; borrado lógico (no se elimina físicamente); «vencido» se calcula por fecha, sin tarea programada; las reservas vencidas se expiran al consultar o reservar.

**Supuestos:** Node LTS y Git instalados en Windows (PowerShell); cuentas de Supabase y Vercel creadas por ti.

**Fuera de alcance:** pagos, correo, multas, varias bibliotecas.

## 1. Rúbrica → dónde se demuestra

| Requisito | Evidencia |
| --- | --- |
| CRUD de libros y usuarios con GET, POST, PUT, DELETE | `src/routes`, `src/controllers`, pruebas |
| Llamadas síncronas y asíncronas | `src/utils/validadores.js` (síncronas), servicios con async/await; lectura síncrona de archivos solo al arrancar |
| Multihilos | `src/workers`: pool de worker_threads para importar CSV y generar reportes; benchmark del bloqueo del event loop |
| Promesas | `Promise.all` en el resumen, `Promise.allSettled` en la importación, `Promise.race` con tiempo límite, cadena `.then/.catch/.finally` en `public/js/api.js` |
| Conexión a la base de datos | `src/db/pool.js`, `db/migrations` |
| Middleware de validación y errores | `src/middlewares/validar.js`, `errorHandler.js` |
| Diagrama ER | `docs/er/er.mmd` y `er.png` |
| Aplicación web | `public/` |
| Pruebas y cobertura | `coverage/`, `docs/pruebas/RESULTADOS.md` |
| Informe con capturas | `docs/informe/` |
## 2. Reglas permanentes para los agentes (copiar a AGENTS.md)

1. Ejecuta SOLO la fase indicada y detente. Al terminar: pruebas, `git commit` y una línea en `docs/CHECKPOINT.md` (fase, qué se hizo, qué falló).
2. Nunca crees, muestres ni subas secretos. `.env` va en `.gitignore`; `.env.example` solo con nombres.
3. No inventes: si un dato, una versión o una API no está en el plan, consulta la documentación oficial o márcala [NO VERIFICADO].
4. Todo comando con tiempo máximo (120 s). Un servidor se inicia con `Start-Process`, se guarda el PID y se detiene al terminar.
5. Nada destructivo (borrar carpetas, DROP, resetear una BD remota) sin confirmación del usuario.
6. Cada fase se cierra con su criterio de aceptación comprobado con la salida real de un comando, no con afirmaciones.
7. Cambios mínimos, solo lo que pide la fase. Código y comentarios en español.
8. Si el mismo problema falla dos veces, detente y reporta.
9. SQL siempre parametrizado; nunca concatenar texto del usuario.

## 3. Sub-agentes

| Agente | Responsabilidad | Fases | Restricción |
| --- | --- | --- | --- |
| @analista | Contrato OpenAPI, reglas de negocio, criterios de aceptación | 0 y 8 | No escribe código de producción |
| @db | Migraciones, índices, RLS, datos de ejemplo, ER | 1 | Solo toca `db/` y `docs/er/` |
| @backend | Configuración, middlewares, repositorios, servicios, controladores, rutas, workers | 2, 3 y 4 | No toca `public/` |
| @frontend | Interfaz, accesibilidad, cliente de la API | 5 | No toca `src/` |
| @qa | Pruebas, cobertura, accesibilidad, auditoría independiente | 6 y cierre de cada fase | No corrige código: reporta fallos con evidencia |
| @devops | Supabase, Vercel, variables de entorno, verificación en producción | 7 | Las acciones con tus cuentas las haces tú |
| @docs | Informe, guía de capturas, README, zip | 8 | No cambia código |

Paralelismo: después de la Fase 0 (contrato), @db, @backend y @frontend pueden avanzar a la vez. @frontend usa datos simulados según el contrato hasta que la API exista.

## 4. Estructura del proyecto

```
biblioteca/
├── AGENTS.md
├── README.md
├── package.json
├── vercel.json
├── .env.example
├── api/index.js
├── db/ migrations/ seed/ aplicar.js
├── src/
│   ├── app.js  server.js
│   ├── config/env.js
│   ├── db/pool.js
│   ├── middlewares/ (requestId, autenticar, autorizar, validar, notFound, errorHandler)
│   ├── routes/  controllers/  services/  repositories/
│   ├── schemas/
│   ├── utils/ (validadores.js, AppError.js, asyncHandler.js)
│   └── workers/ (pool.js, importarLibros.worker.js)
├── public/ (index.html, css/, js/)
├── tests/ (unit/, integration/)
├── tools/ (benchmark_hilos.js, smoke_produccion.js, empaquetar.ps1)
└── docs/ (PLAN.md, openapi.yaml, CHECKPOINT.md, er/, pruebas/, informe/, despliegue.md)
```



## 5. Modelo de datos

Todas las claves primarias son `uuid` con `gen_random_uuid()`. Todas las tablas llevan `creado_en` y, salvo el historial, `actualizado_en`.

| Tabla | Atributos principales | Relaciones y reglas |
| --- | --- | --- |
| usuarios | id, nombre, email (único), password_hash, rol (`admin` o `usuario`), activo | 1:N con reservas y préstamos |
| autores | id, nombre (único) | 1:N con libros |
| categorias | id, nombre (único) | 1:N con libros |
| libros | id, isbn (único), titulo, autor_id, categoria_id, anio_publicacion, editorial, descripcion, portada_url, copias_totales, copias_disponibles, activo | CHECK: `0 <= copias_disponibles <= copias_totales` |
| reservas | id, usuario_id, libro_id, estado (`activa`, `cancelada`, `retirada`, `expirada`), fecha_reserva, fecha_expiracion | Índice único parcial en (usuario_id, libro_id) cuando estado = `activa` |
| prestamos | id, usuario_id, libro_id, reserva_id (opcional), fecha_prestamo, fecha_vencimiento, fecha_devolucion (nula hasta devolver), estado (`activo`, `devuelto`) | 1:1 opcional con reservas |
| historial_eventos | id, usuario_id, libro_id, prestamo_id (opcional), reserva_id (opcional), accion, detalle (jsonb) | Solo INSERT, nunca se modifica |

**Índices:** `libros(titulo)` con `pg_trgm` para búsqueda; `libros(categoria_id)`; `prestamos(usuario_id, estado)`; `prestamos(fecha_vencimiento)` donde estado = `activo`.

**Seguridad en Supabase:** habilitar RLS en todas las tablas sin políticas públicas. Así la clave anónima no puede leer ni escribir, y solo el backend accede a los datos con su conexión.

**Diagrama (`docs/er/er.mmd`):**

```
erDiagram
  usuarios ||--o{ reservas : realiza
  usuarios ||--o{ prestamos : solicita
  libros ||--o{ reservas : tiene
  libros ||--o{ prestamos : tiene
  autores ||--o{ libros : escribe
  categorias ||--o{ libros : clasifica
  reservas ||--o| prestamos : origina
  prestamos ||--o{ historial_eventos : registra
```

## 6. Contrato de la API

| Método | Ruta | Acceso |
| --- | --- | --- |
| POST | /api/auth/registro, /api/auth/login | Público |
| GET | /api/auth/me | Autenticado |
| GET | /api/libros (parámetros `q`, `categoria`, `disponible`, `pagina`, `limite`, `orden`), /api/libros/:id | Público |
| POST, PUT, DELETE | /api/libros, /api/libros/:id | Admin |
| GET | /api/categorias, /api/autores | Público |
| GET, POST | /api/usuarios | Admin |
| GET, PUT | /api/usuarios/:id | Admin o el propio usuario |
| DELETE | /api/usuarios/:id | Admin (borrado lógico) |
| POST, GET | /api/reservas | Usuario (ve las suyas; admin ve todas) |
| DELETE | /api/reservas/:id (cancelar) | Dueño o admin |
| POST | /api/reservas/:id/retirar | Dueño o admin |
| GET | /api/prestamos, /api/prestamos/historial | Usuario o admin |
| POST | /api/prestamos/:id/devolver | Dueño o admin |
| POST | /api/libros/importar (CSV, máximo 5 MB) | Admin |
| GET | /api/reportes/resumen, /api/reportes/vencidos | Admin |
| GET | /api/health | Público |

**Formato de error común:** `{ error: { codigo, mensaje, detalles, requestId } }`. Códigos: 400 validación, 401 sin sesión, 403 sin permiso, 404 no existe, 409 conflicto (duplicado, sin copias), 500 error interno. El middleware de errores traduce los códigos de PostgreSQL (23505 → 409, 23503 → 409, 22P02 → 400).


## 7. Fases

**Plantilla de prompt para cada fase** (una sesión por fase):

> Lee AGENTS.md y docs/PLAN.md. Ejecuta SOLO la FASE N con el sub-agente indicado. No pases a otra fase. Al terminar: ejecuta las pruebas, haz commit, escribe la línea en docs/CHECKPOINT.md y entrégame un resumen con la salida real de los comandos de aceptación. Detente.

### Fase 0 — Preparación y contrato (@analista)

- Inicializar Git y `npm`; crear la estructura de la sección 4; guardar este plan como `docs/PLAN.md` y la sección 2 como `AGENTS.md`.
- Escribir `docs/openapi.yaml` con las rutas, los esquemas y los errores de la sección 6, y `docs/reglas_negocio.md`.
- Verificar `node -v` y definir los scripts `dev`, `start`, `test`, `test:cov`.
- **Aceptación:** el yaml se valida con un validador de OpenAPI; `npm test` se ejecuta; hay commit.

### Fase 1 — Base de datos (@db)

- `db/migrations/001_esquema.sql`: tablas, tipos, claves, CHECK, índices, extensión `pg_trgm`, trigger de `actualizado_en`, RLS habilitado.
- `db/seed/`: 8 categorías, 15 autores, al menos 30 libros, 5 usuarios (1 admin) con contraseñas hasheadas por un script (nunca en claro), y algunas reservas y préstamos de ejemplo.
- `db/aplicar.js`: aplica migraciones a la `DATABASE_URL` indicada, con confirmación si no es una BD local.
- `docs/er/er.mmd` con atributos, y su imagen `er.png`. Si no se puede generar la imagen, dibujarla a mano en dbdiagram.io o draw.io (paso tuyo).
- **Aceptación:** la migración se aplica en una BD vacía sin errores; 5 inserciones inválidas son rechazadas (copias negativas, email duplicado, ISBN duplicado, doble reserva activa, FK inexistente).

### Fase 2 — Backend núcleo y CRUD (@backend)

- `config/env.js` con validación y falla inmediata si falta una variable. `db/pool.js` con `pg` (Pool de tamaño pequeño, SSL).
- Middlewares: `requestId`, registro de peticiones, `helmet`, `cors`, límite de tamaño del cuerpo, `validar(schema)` con zod, `asyncHandler`, `notFound`, `errorHandler` con la clase `AppError`.
- Repositorios (SQL parametrizado), servicios y controladores; rutas CRUD de libros (con búsqueda, paginación y orden) y de usuarios, sin autenticación todavía.
- **Aceptación:** las rutas responden según el contrato; 400, 404 y 409 con el formato común; la búsqueda `q` funciona; una búsqueda del código no encuentra SQL concatenado.

### Fase 3 — Autenticación y reglas de negocio (@backend)

- Registro e inicio de sesión (bcryptjs, JWT con expiración); middlewares `autenticar` y `autorizar(roles)`; proteger las rutas según la sección 6.
- Reservar: transacción que bloquea la fila del libro (`SELECT ... FOR UPDATE`), valida disponibilidad y límites, descuenta `copias_disponibles` y crea la reserva. Cancelar y expirar restituyen la copia. Retirar convierte la reserva en préstamo. Devolver cierra el préstamo y restituye la copia. Cada acción registra un evento en el historial.
- **Aceptación:** 10 reservas simultáneas de un libro con 3 copias dan exactamente 3 éxitos y 7 conflictos 409, y `copias_disponibles` queda en 0; devolver dos veces el mismo préstamo da 409; un usuario no puede modificar datos de otro.


### Fase 4 — Asincronía, promesas e hilos (@backend)

- `utils/validadores.js` con funciones síncronas (ISBN, fechas, formatos). Resto del acceso a datos con async/await.
- `workers/pool.js`: pool de `worker_threads` de tamaño `min(4, núcleos - 1)`, con cola, tiempo límite y recuperación si un worker falla. `importarLibros.worker.js` procesa y valida el CSV.
- `POST /libros/importar`: el worker valida; la inserción se hace por lotes en transacción; `Promise.allSettled` informa qué lotes fallaron.
- `GET /reportes/resumen` con `Promise.all` (totales, vencidos, libros más prestados, usuarios activos) y `Promise.race` con tiempo límite de 5 s.
- `tools/benchmark_hilos.js`: compara la importación con y sin worker midiendo el retraso del event loop (`perf_hooks`) y escribe `docs/pruebas/benchmark_hilos.md`.
- **Aceptación:** el benchmark muestra menos bloqueo con worker; si un worker falla, la promesa se rechaza y el servidor sigue vivo; se importan 5 000 filas.
- **Riesgo conocido:** `worker_threads` puede comportarse distinto en Vercel. @devops lo verifica en la Fase 7; plan B: en producción ejecutar la tarea en el mismo proceso, y declararlo en el informe.

### Fase 5 — Frontend (@frontend)

- **Pantallas:** acceso (inicio de sesión y registro), catálogo con búsqueda, detalle del libro, mis reservas y préstamos, panel de administración (CRUD de libros y usuarios, importar CSV, resumen).
- **Menos pasos:** reservar = buscar → pulsar «Reservar» en la tarjeta → confirmar en un diálogo accesible. Devolver = «Mis préstamos» → «Devolver». Máximo 3 clics desde el inicio.
- **Experiencia:** búsqueda mientras se escribe (con espera de 300 ms), filtros por categoría y «Solo disponibles», disponibilidad indicada con texto y color (no solo color), préstamos próximos a vencer resaltados con texto, estados de carga y vacío, mensajes claros de éxito y error.
- **Accesibilidad:** HTML semántico, un `h1` por página, `lang="es"`, etiquetas en todos los campos, orden de tabulación lógico, foco visible, enlace «Saltar al contenido», contraste mínimo 4.5:1, objetivos táctiles de al menos 44 px, mensajes con `aria-live`, respeto de `prefers-reduced-motion`, diseño adaptable a móvil.
- **Técnica:** módulos ES; `js/api.js` con `fetch`, `AbortController`, manejo central de errores (401 vuelve al acceso) y una función con cadena `.then/.catch/.finally`; token en `sessionStorage`; mostrar texto con `textContent`, nunca insertar HTML del usuario.
- **Aceptación:** flujo completo con solo el teclado; Lighthouse de accesibilidad de al menos 90 en tres páginas; axe sin violaciones graves; capturas del antes y después del número de pasos.

### Fase 6 — Pruebas (@qa)

- **Unitarias:** middlewares (`validar`, `autorizar`, `errorHandler`), servicios con repositorios simulados, utilidades síncronas, pool de workers.
- **Integración (Supertest):** CRUD completo, autenticación, reglas de negocio, concurrencia e importación. Se ejecutan contra una BD de pruebas (`TEST_DATABASE_URL`: un segundo proyecto de Supabase o un Postgres local). **Nunca contra la BD de producción.**
- **Seguridad básica:** inyección SQL en `q`, acceso sin token, rol insuficiente, cuerpo demasiado grande.
- Cobertura mínima 80 % de líneas y 70 % de ramas en `src/`, forzada con `coverageThreshold` en Jest.
- `docs/pruebas/RESULTADOS.md`: tabla requisito → prueba → resultado, con números reales.
- **Aceptación:** `npm run test:cov` pasa y cumple los umbrales.


### Fase 7 — Despliegue (@devops, con pasos tuyos)

- **Supabase:** crear el proyecto, aplicar migración y datos de ejemplo, usar la cadena de conexión del pooler en modo transacción como `DATABASE_URL`, y comprobar que RLS está activo.
- **Vercel:** `vercel.json` que envía `/api/*` a la función y sirve `public/`; variables de entorno `DATABASE_URL`, `JWT_SECRET`, `NODE_ENV`, `CORS_ORIGIN`; primero despliegue de vista previa y luego producción.
- **Verificación:** `tools/smoke_produccion.js` prueba `/api/health`, inicio de sesión, reservar → retirar → devolver, e importación CSV (confirma si el worker funciona), y mide el arranque en frío.
- **Aceptación:** URL pública funcionando y `docs/despliegue.md` con los pasos y las URL; no hay secretos en el repositorio (búsqueda sin resultados).

### Fase 8 — Informe y entrega (@docs, @analista, @qa)

- **Informe:** estructura con caso y objetivo, modelo de datos (ER), arquitectura, flujo del frontend y del backend, pruebas, despliegue y conclusiones. `docs/informe/GUIA_CAPTURAS.md` lista cada captura (archivo, líneas y qué explicar). **Las capturas las tomas tú.**
- **Zip:** `tools/empaquetar.ps1` incluye `src`, `public`, `db`, `tests`, `docs`, `README`, `package.json` y el resumen de cobertura; excluye `node_modules`, `.env` y `.git`.
- **Auditoría independiente (@qa):** tabla rúbrica → evidencia → estado, con los comandos realmente ejecutados.
- **Aceptación:** el zip se descomprime en otra carpeta y `npm install && npm test` funciona con un `.env` de ejemplo.

## 8. Pasos que solo puedes hacer tú

1. Crear el proyecto de Supabase (y un segundo para pruebas, si no usas Postgres local) y copiar las cadenas de conexión a tu `.env`.
2. Iniciar sesión en Vercel (`vercel login`), enlazar el proyecto y poner las variables de entorno.
3. Tomar las capturas del informe y revisar las explicaciones.
4. Subir el zip.

## 9. Riesgos y plan B

| Riesgo | Plan B |
| --- | --- |
| OpenCode se cuelga o llega al límite del modelo gratuito | Una fase por sesión, y cambiar de modelo si hace falta |
| Demasiadas conexiones en Vercel | Cadena del pooler, Pool pequeño, o `@supabase/supabase-js` para las lecturas |
| `worker_threads` no funciona en Vercel | Ejecutar en el mismo proceso en producción y declararlo |
| No se puede generar la imagen del ER | Dibujarlo en dbdiagram.io o draw.io |
| Pruebas de integración sin BD local | Segundo proyecto de Supabase como BD de pruebas |
| El alcance crece | Mantener la lista de «fuera de alcance» de la sección 0 |

## 10. Preguntas abiertas

1. ¿El curso exige un lenguaje o framework concreto (Node/Express, Java, React…)?
2. ¿Cuál es la fecha de entrega y cuánto pesa cada parte en la rúbrica?
3. ¿Hay una plantilla de informe institucional?
4. ¿Tienes Docker o prefieres un segundo proyecto de Supabase para las pruebas?
5. ¿Qué versión de Node tienes instalada?

