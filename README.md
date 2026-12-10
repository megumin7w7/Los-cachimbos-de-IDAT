# Gestión de Biblioteca Digital

Sistema de gestión de biblioteca digital construido con Node.js, Express, Supabase (PostgreSQL) y desplegado en Vercel.

## Tecnologías

- **Backend:** Node.js LTS + Express (módulos ES)
- **Base de datos:** PostgreSQL en Supabase, acceso con `pg` (pooler)
- **Validación:** zod
- **Autenticación:** JWT + bcryptjs (roles: admin, usuario)
- **Frontend:** HTML + CSS + JavaScript ES modules
- **Pruebas:** Jest + Supertest (cobertura mínima 80% de `src/`)
- **Multihilos:** `worker_threads` para importación CSV y reportes
- **Despliegue:** Vercel + Supabase

## Estructura del proyecto

```
biblioteca/
├── api/index.js           # Punto de entrada serverless (Vercel)
├── db/migrations/         # Migraciones SQL
├── db/seed/               # Datos de ejemplo
├── db/aplicar.js          # Script para aplicar migraciones
├── src/                   # Código fuente del backend
├── public/                # Frontend (HTML, CSS, JS)
├── tests/                 # Pruebas unitarias e integración
├── tools/                 # Utilidades (benchmark, smoke, empaquetar)
├── docs/                  # Documentación (PLAN, openapi, ER, pruebas, informe)
├── package.json
├── vercel.json
├── .env.example
├── .gitignore
├── AGENTS.md
└── README.md
```

## Requisitos previos

- Node.js LTS (>= 20)
- npm
- Cuenta de Supabase (para la base de datos)
- Cuenta de Vercel (para el despliegue)

## Instalación local

1. Clona el repositorio.
2. Copia `.env.example` a `.env` y rellena los valores:
   ```bash
   cp .env.example .env
   ```
3. Instala dependencias:
   ```bash
   npm install
   ```
4. Ejecuta en modo desarrollo:
   ```bash
   npm run dev
   ```

## Scripts disponibles

| Script | Descripción |
| --- | --- |
| `npm run dev` | Inicia el servidor en modo desarrollo con `--watch` |
| `npm start` | Inicia el servidor en producción |
| `npm test` | Ejecuta las pruebas |
| `npm run test:cov` | Ejecuta las pruebas con cobertura |

## Frontend

El servidor Express sirve la interfaz desde `public/` en `http://localhost:3000`. Usa rutas con hash:

| Ruta | Pantalla |
| --- | --- |
| `#catalogo` | Catálogo con búsqueda, filtros, paginación y detalle del libro |
| `#acceso` | Inicio de sesión y creación de cuenta |
| `#cuenta` | Reservas activas, préstamos activos e historial |

Los módulos están en `public/js/` y los estilos en `public/css/estilo.css`. No guardes credenciales de prueba o producción en este repositorio; configura cuentas de prueba de forma segura en tu entorno local o de staging.

## Reglas de negocio principales

- Préstamo de 14 días; máximo 3 préstamos activos por usuario.
- Reserva de 48 h; máximo 5 reservas activas por usuario.
- No se puede reservar dos veces el mismo libro.
- Borrado lógico (no se elimina físicamente).
- Las reservas vencidas se expiran al consultar o reservar.

## Seguridad

- SQL siempre parametrizado (no concatenar texto del usuario).
- RLS habilitado en todas las tablas de Supabase.
- `.env` nunca se sube al repositorio (está en `.gitignore`).

## Licencia

MIT
