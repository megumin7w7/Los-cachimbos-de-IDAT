# Reglas de negocio — Gestión de biblioteca digital

## Préstamos

1. **Duración del préstamo:** 14 días desde la fecha de préstamo.
2. **Máximo de préstamos activos por usuario:** 3.
3. **Vencimiento:** se calcula por fecha, sin tarea programada. Un préstamo se considera vencido si `fecha_vencimiento < ahora` y `fecha_devolucion IS NULL`.
4. **Devolución:** cierra el préstamo y restituye la copia al libro. No se puede devolver un préstamo ya devuelto (409).

## Reservas

1. **Duración de la reserva:** 48 horas desde `fecha_reserva`.
2. **Máximo de reservas activas por usuario:** 5.
3. **No se puede reservar dos veces el mismo libro:** índice único parcial en `(usuario_id, libro_id)` cuando `estado = 'activa'`.
4. **Expiración:** las reservas vencidas se expiran al consultar o reservar, y restituyen la copia.
5. **Estados:** `activa`, `cancelada`, `retirada`, `expirada`.
6. **Cancelar:** restituye la copia y marca la reserva como `cancelada`.
7. **Retirar:** convierte la reserva en préstamo, marca la reserva como `retirada` y crea el préstamo con `estado = 'activo'`.

## Disponibilidad de copias

1. **CHECK:** `0 <= copias_disponibles <= copias_totales`.
2. **Invariante:** `copias_totales - copias_disponibles = reservas activas + préstamos activos` para cada libro.
3. Al reservar, se descuenta una copia de `copias_disponibles`.
2. Al cancelar o expirar una reserva, se restituye la copia.
3. Al retirar (convertir reserva en préstamo), la copia ya estaba descontada, no se descuenta de nuevo.
4. Al devolver, se restituye la copia.

## Usuarios

1. Roles: `admin` y `usuario`.
2. Email único.
3. Contraseña almacenada con hash bcrypt (nunca en claro).
4. Borrado lógico: `activo = false`, no se elimina físicamente.
5. Un usuario no puede ver ni editar datos de otro usuario (solo admin o el propio usuario).

## Historial de eventos

1. Solo INSERT, nunca se modifica ni se elimina.
2. Cada acción de préstamo, reserva, cancelación, devolución y expiración registra un evento.

## Seguridad

1. SQL siempre parametrizado; nunca concatenar texto del usuario.
2. RLS habilitado en todas las tablas sin políticas públicas.
3. Solo el backend accede a los datos con su conexión de servicio.

## Fuera de alcance

- Pagos, correo, multas, varias bibliotecas.
