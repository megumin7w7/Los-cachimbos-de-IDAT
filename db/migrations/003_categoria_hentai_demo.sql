-- Categoría adulta con fichas ficticias de demostración.
-- Los identificadores DEMO no son ISBN ni representan inventario real.
INSERT INTO categorias (nombre) VALUES ('Hentai (18+)')
ON CONFLICT (nombre) DO NOTHING;

INSERT INTO autores (nombre)
VALUES ('Autoría ficticia de demostración [NO VERIFICADO]')
ON CONFLICT (nombre) DO NOTHING;

INSERT INTO libros (
    isbn,
    titulo,
    autor_id,
    categoria_id,
    anio_publicacion,
    editorial,
    descripcion,
    portada_url,
    copias_totales,
    copias_disponibles,
    activo
)
SELECT
    demo.isbn,
    demo.titulo,
    autores.id,
    categorias.id,
    NULL,
    'Demo de catálogo',
    'Registro ficticio de demostración; no representa una obra ni un ejemplar real. El identificador DEMO no es un ISBN.',
    NULL,
    1,
    1,
    true
FROM (
    VALUES
        ('DEMO-HENTAI-001', '[NO VERIFICADO] Marea de neón (ficha ficticia)'),
        ('DEMO-HENTAI-002', '[NO VERIFICADO] Jardín de sombras (ficha ficticia)'),
        ('DEMO-HENTAI-003', '[NO VERIFICADO] Órbita verde (ficha ficticia)')
) AS demo(isbn, titulo)
JOIN autores
    ON autores.nombre = 'Autoría ficticia de demostración [NO VERIFICADO]'
JOIN categorias
    ON categorias.nombre = 'Hentai (18+)'
ON CONFLICT (isbn) DO NOTHING;
