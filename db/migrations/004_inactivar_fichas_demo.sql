-- Oculta las tres fichas ficticias creadas por la versión anterior de la migración 003.
-- Conserva los registros por si existen reservas, préstamos o historial asociados.
UPDATE libros
SET activo = false
WHERE isbn IN (
    'DEMO-HENTAI-001',
    'DEMO-HENTAI-002',
    'DEMO-HENTAI-003'
)
AND activo = true;
