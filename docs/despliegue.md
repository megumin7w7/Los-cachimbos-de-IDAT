# Despliegue en Supabase y Vercel

- **Estado:** preparación completada el 2026-12-09; la web, `/api/health` y las consultas públicas del catálogo responden HTTP 200. RLS está confirmado en siete tablas según la salida compartida por el usuario; la conexión de Vercel con ese proyecto y los flujos autenticados siguen pendientes de verificación.
- **Alcance:** migración y seed en Supabase, variables de entorno, despliegue de vista previa y producción, smoke, arranque en frío, comprobación de secretos y rollback.
- **Regla:** ningún secreto se escribe en el repositorio, en `vercel.json` ni en este documento. Las credenciales solo van en `.env` (local e ignorado por Git) o en el panel de Vercel.

## Arquitectura del despliegue

```
Navegador
   │
   ├── /            → public/ servido por la CDN de Vercel
   └── /api/*       → api/index.js (Express en una Vercel Function)
                         │
                         └── Supabase PostgreSQL (pooler en modo transacción)
```

- `public/` se sirve como sitio estático; Vercel **ignora** `express.static()` en producción.
- `vercel.json` solo redirige `/api/*` a la función. No usa `builds`, que es configuración antigua.
- La función importa `src/app.js`, que monta todas las rutas y middlewares.
- En Vercel la importación CSV se procesa en el hilo principal (`IMPORTACION_EN_WORKER=false`). Es el plan B previsto en el plan si `worker_threads` no se empaqueta de forma fiable.

## 1. Requisitos

- Node.js 20 o superior y npm.
- Cuenta de Supabase con un proyecto PostgreSQL.
- Cuenta de Vercel.
- Repositorio con el código (Git) o la carpeta del proyecto.

## 2. Supabase

### 2.1 Crear el proyecto

1. Entra en <https://supabase.com/dashboard> y crea un proyecto.
2. Guarda la **contraseña de la base de datos** en un lugar seguro; no la pegues en el chat ni en Git.
3. Elige una región cercana a los usuarios. Para este proyecto se documentó `us-east-2` como referencia.

### 2.2 Cadena de conexión

En **Project Settings → Database → Connection string** hay varias cadenas:

| Uso | Cadena | Puerto |
| --- | --- | --- |
| Migración y seed desde local | Session pooler o conexión directa | 5432 |
| Función de Vercel en producción | Transaction pooler | 6543 |

Copia la cadena en tu `.env` local **solo para aplicar la migración**:

```env
DATABASE_URL=postgresql://postgres.<proyecto>:<contraseña>@<host>:5432/postgres?sslmode=require
```

Si la contraseña tiene caracteres especiales, codifícalos como URL (`@` → `%40`, `#` → `%23`, etc.).

> El pooler en modo transacción no mantiene sesiones; úsalo para la aplicación, no para tareas administrativas largas.
>
> En Vercel usa el **Transaction pooler** (puerto `6543`), no el Session pooler (`5432`). `src/db/pool.js` limita el pool de Node.js a una conexión por instancia para evitar que el escalado serverless multiplique las conexiones. Si aparece `EMAXCONNSESSION`, revisa `DATABASE_URL` en las variables de Vercel.

### 2.3 Aplicar migración y datos de ejemplo

Con la cadena de sesión/directa en `.env`:

```powershell
npm install
node db/aplicar.js
```

El script avisa de que la base no es local y pide confirmación. Escribe `si` para continuar. Al terminar debe mostrar:

```
✅ Migración aplicada correctamente.
✅ Seed aplicado correctamente.
```

El seed crea las cuentas de ejemplo documentadas en `README.md` y datos de catálogo, reservas y préstamos.

Si la base ya está creada, no vuelvas a ejecutar `node db/aplicar.js`. En el **SQL Editor de Supabase**, ejecuta `db/migrations/003_categoria_hentai_demo.sql` para agregar `Hentai (18+)` y `db/migrations/004_inactivar_fichas_demo.sql` para ocultar los tres registros demo antiguos. La 004 solo cambia `activo` a `false` para sus IDs exactos; conserva los registros y el historial. Ninguna migración crea libros ni implementa una barrera de edad.

### 2.4 Verificar RLS

En **SQL Editor** de Supabase ejecuta:

```sql
select relname as tabla, relrowsecurity as rls_activo
from pg_class
where relnamespace = 'public'::regnamespace
  and relkind = 'r'
order by relname;
```

Las siete tablas (`autores`, `categorias`, `historial_eventos`, `libros`, `prestamos`, `reservas`, `usuarios`) deben aparecer con `rls_activo = true`. No hay políticas públicas: el backend accede con la conexión de servicio.

**Resultado reportado por el usuario el 2026-12-09:** la consulta devolvió las siete tablas esperadas y `rls_activo = true` para cada una. También confirmó que esas mismas siete tablas existen. La conexión de Vercel a este proyecto no queda demostrada únicamente con esta consulta.

También comprueba las tablas creadas:

```sql
select table_name
from information_schema.tables
where table_schema = 'public'
order by table_name;
```

### 2.5 Cadena para Vercel

Vuelve a **Connection string**, elige **Transaction pooler** y copia la cadena (puerto `6543`). Esa es la que se carga como `DATABASE_URL` en Vercel.

## 3. Vercel

### 3.1 Iniciar sesión y enlazar el proyecto

```powershell
npm install -g vercel
vercel login
vercel link
```

`vercel link` crea la carpeta `.vercel/`, que está en `.gitignore`. No la subas al repositorio.

También puedes importar el repositorio desde <https://vercel.com/new> y configurar el proyecto desde el panel.

### 3.2 Variables de entorno

Carga estas variables en **Project Settings → Environment Variables** (Production y Preview), o con la CLI:

```powershell
vercel env add DATABASE_URL production
vercel env add JWT_SECRET production
vercel env add NODE_ENV production
vercel env add CORS_ORIGIN production
vercel env add GOOGLE_CLIENT_ID production
vercel env add IMPORTACION_EN_WORKER production
```

La CLI pide el valor de forma interactiva: no lo escribas en el historial de la shell ni en el chat.

| Variable | Valor | Notas |
| --- | --- | --- |
| `DATABASE_URL` | Cadena del **transaction pooler** (6543) | Con `?sslmode=require` |
| `JWT_SECRET` | Cadena aleatoria larga | Genera una nueva; nunca reutilices la de pruebas |
| `NODE_ENV` | `production` | Vercel también la define, pero el proyecto la exige |
| `CORS_ORIGIN` | `https://<tu-proyecto>.vercel.app` | Sin barra final; añade el dominio propio si lo hay |
| `GOOGLE_CLIENT_ID` | ID de cliente OAuth de tipo Web | Solo para habilitar el acceso de Google; no es una contraseña |
| `IMPORTACION_EN_WORKER` | `false` | Plan B serverless: procesa el CSV en el hilo principal |
| `PORT` | No hace falta | `src/config/env.js` usa 3000 por defecto |

Genera `JWT_SECRET` sin mostrarlo en el chat:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Copia la salida directamente al panel de Vercel. No la guardes en el repositorio.

### 3.2.1 Acceso con Google

1. En [Google Auth Platform](https://console.developers.google.com/auth/clients), crea un cliente OAuth de tipo **Web application**.
2. En **Authorized JavaScript origins**, agrega el origen exacto de producción; en este proyecto es `https://biblioteca-two-jade.vercel.app`. Agrega también los orígenes que realmente usarás para Preview o desarrollo. Esta integración usa una ventana emergente, así que no requiere una URL de redirección.
3. Configura la pantalla de consentimiento y publica la aplicación o agrega las cuentas de prueba necesarias mientras esté en modo de pruebas.
4. Ejecuta el contenido de `db/migrations/002_google_auth.sql` en el SQL Editor del proyecto Supabase. En una base nueva, `node db/aplicar.js` ejecuta también esta migración.
5. En Vercel, agrega `GOOGLE_CLIENT_ID` a **Production** (y a **Preview** si se usa), con el ID del cliente Web. No agregues el secreto de cliente: el backend valida el ID token con la biblioteca oficial de Google.
6. Despliega de nuevo. La página de inicio mostrará primero el registro; el catálogo continuará accesible desde la navegación. La configuración faltante se indica en la pantalla de acceso.

Si la consola del navegador muestra `[GSI_LOGGER]: The given origin is not allowed for the given client ID`, el origen aún no está guardado en el cliente OAuth o Google todavía no propagó el cambio. El botón puede verse igual, pero el acceso no funcionará hasta autorizar el origen exacto.

La migración es aditiva. Para verificarla en Supabase:

```sql
select column_name
from information_schema.columns
where table_schema = 'public'
  and table_name = 'usuarios'
  and column_name = 'google_sub';
```

La autenticación acepta solo correos verificados por Google. Las cuentas Gmail o Google Workspace existentes pueden vincularse; para un correo no autoritativo que ya tenga cuenta, el usuario debe iniciar sesión con su contraseña. Consulta la guía oficial de [verificación de ID tokens](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token) y de [configuración del cliente](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid).

### 3.3 Vista previa

```powershell
vercel
```

La CLI imprime una URL de preview. Ábrela y comprueba que carga el catálogo; la API debe responder en `/api/health`.

Si la preview usa una base distinta de producción, crea una variable `DATABASE_URL` con el entorno **Preview** apuntando a un proyecto o base de pruebas. **Nunca ejecutes las pruebas automatizadas contra la base de producción.**

### 3.4 Producción

```powershell
vercel --prod
```

Al terminar, la CLI imprime la URL de producción. Anótala en la tabla de la sección 8.

### 3.5 Dominio (opcional)

En **Project Settings → Domains** añade tu dominio y actualiza `CORS_ORIGIN` con el origen exacto. Vuelve a desplegar para aplicar el cambio.

## 4. Smoke de producción

El script `tools/smoke_produccion.js` comprueba health, login, el flujo reservar → retirar → devolver, la importación CSV y el modo de procesamiento. Limpia la reserva, el préstamo y el libro que crea.

En PowerShell, usando cuentas de prueba de tu entorno (no compartas ni guardes sus contraseñas en el repositorio):

```powershell
$env:SMOKE_URL = "https://<tu-proyecto>.vercel.app"
$env:SMOKE_EMAIL = "usuario1@biblioteca.com"
$env:SMOKE_PASSWORD = "<contraseña-de-usuario1>"
$env:SMOKE_ADMIN_EMAIL = "admin@biblioteca.com"
$env:SMOKE_ADMIN_PASSWORD = "<contraseña-de-admin>"

node tools/smoke_produccion.js
```

No escribas las contraseñas en archivos versionados ni las pegues en el chat.

Salida esperada (los tiempos varían):

```
[PASS] Health — HTTP 200 en 812 ms
[INFO] Primer request (arranque en frío aproximado): 812 ms...
[PASS] Login usuario — HTTP 200 en 240 ms
[PASS] Libro disponible para la prueba — «...»
[PASS] Reservar — HTTP 201 en 180 ms
[PASS] Retirar reserva — HTTP 200 en 210 ms
[PASS] Devolver préstamo — HTTP 200 en 190 ms
[PASS] Login admin — HTTP 200 en 230 ms
[PASS] Catálogos para la importación — ...
[PASS] Importar CSV — HTTP 200 en 420 ms; insertados: 1, errores: 0
[PASS] Modo de procesamiento informado — hilo-principal
[INFO] worker_threads no se usó («hilo-principal»). Es el plan B documentado...
[INFO] Limpieza: ...
Resumen: 9/9 chequeos PASS, 0 FAIL.
```

Opciones:

```powershell
node tools/smoke_produccion.js --url https://... --timeout 45000
node tools/smoke_produccion.js --sin-importacion
```

- Si `modoProcesamiento` es `worker`, `worker_threads` funciona en Vercel.
- Si es `hilo-principal` o `hilo-principal (respaldo)`, se aplicó el plan B; es un resultado aceptado y debe explicarse en el informe.
- Un `[FAIL]` devuelve código de salida 1 y permite repetir el smoke.

## 5. Arranque en frío

El primer request del smoke es una aproximación. Para medirlo en condiciones reales:

1. Espera 10–15 minutos sin tráfico (o fuerza una nueva instancia).
2. Ejecuta tres veces seguidas:

```powershell
1..3 | ForEach-Object {
  (Measure-Command {
    Invoke-RestMethod "https://<tu-proyecto>.vercel.app/api/health" | Out-Null
  }).TotalMilliseconds
}
```

El primer valor es el arranque en frío aproximado; los siguientes son requests calientes. Anota los tres en `REPORTE.md`.

> Con Fluid compute, Vercel reutiliza instancias y reduce arranques en frío; el valor depende del plan, la región y el día.

## 6. Comprobación de secretos

Ejecuta desde la raíz del repositorio:

```powershell
# 1. Ningún .env versionado
git ls-files | Select-String -Pattern '(^|/)\.env$'

# 2. Ninguna cadena de conexión con usuario:contraseña (se excluye el ejemplo)
git grep -nE 'postgres(ql)?://[^[:space:]]+:[^[:space:]]+@' -- ':!.env.example'

# 3. Ningún token JWT o clave con formato de secreto
git grep -nE '(eyJ[A-Za-z0-9_-]{20,}|sk-[A-Za-z0-9]{20,})'

# 4. El árbol solo muestra archivos previstos
git status --short
```

Las comprobaciones 1–3 deben quedar **sin resultados**. Si aparece algo, no hagas commit: rota la credencial en Supabase/Vercel y elimínala del historial.

## 7. Rollback

- **Aplicación:** en Vercel, **Deployments → deployment anterior → Promote to Production**; o `vercel rollback <url-del-despliegue>`.
- **Base de datos:** las migraciones son aditivas. Si hiciera falta deshacer datos, usa los backups de Supabase (**Database → Backups**). No ejecutes `DROP` sobre producción sin confirmación.
- **Secreto comprometido:** cambia `JWT_SECRET` (invalida las sesiones), rota la contraseña de la base y actualiza `DATABASE_URL` en Vercel.

## 8. Registro de URLs

Completa esta tabla tras el despliegue real:

| Entorno | URL | Fecha | Smoke |
| --- | --- | --- | --- |
| Preview | pendiente | — | pendiente |
| Producción | https://biblioteca-two-jade.vercel.app | 2026-12-09 | Health, libros y categorías: HTTP 200; smoke transaccional pendiente |

Verificación pública de solo lectura realizada el 2026-12-09: la página principal
y `/api/health` respondieron HTTP 200. La API devolvió
`{"estado":"ok","servicio":"biblioteca-digital"}`. También respondieron HTTP 200
`GET /api/libros?pagina=1&limite=1` (1 fila y 30 resultados totales) y
`GET /api/categorias` (8 categorías). Esto verifica lecturas públicas de la API,
pero no confirma que la base sea Supabase ni verifica RLS, autenticación,
reservas, importación ni el arranque en frío.

## 9. Problemas frecuentes

| Síntoma | Causa probable | Solución |
| --- | --- | --- |
| Error 500 al arrancar la función | Falta una variable de entorno | Revisa Runtime Logs y las variables de Production |
| `ECONNREFUSED` o timeout a la base | Cadena directa, IP no permitida o proyecto pausado | Usa el transaction pooler (6543), revisa la contraseña y el estado del proyecto |
| `password authentication failed` | Contraseña mal codificada | Codifica los caracteres especiales de la URL |
| El frontend carga pero la API da 404 | Rewrite mal configurado | Comprueba `vercel.json`: `/api/(.*)` → `/api` |
| Error de CORS | `CORS_ORIGIN` no coincide con el origen | Usa el origen exacto, sin barra final |
| Importación CSV devuelve 500 por el worker | `worker_threads` no disponible | Define `IMPORTACION_EN_WORKER=false` |
| 413 al importar | Archivo mayor de 5 MB | Divide el CSV |
| RLS no aparece activo | Migración incompleta | Vuelve a ejecutar `db/aplicar.js` y la consulta de la sección 2.4 |

## 10. Pendiente para cerrar la Fase 7

- [ ] Crear/confirmar el proyecto de Supabase y aplicar migración + seed.
- [x] Verificar RLS en las siete tablas (resultado compartido por el usuario: 7/7 activas).
- [ ] Cargar las variables en Vercel.
- [x] Confirmar que la web, `/api/health` y las consultas públicas de libros/categorías responden HTTP 200.
- [ ] Desplegar/verificar Preview y registrar su URL.
- [ ] Ejecutar `tools/smoke_produccion.js` contra producción con credenciales de prueba y guardar la salida.
- [ ] Medir el arranque en frío y anotarlo en `REPORTE.md`.
- [ ] Completar la comprobación de secretos.
