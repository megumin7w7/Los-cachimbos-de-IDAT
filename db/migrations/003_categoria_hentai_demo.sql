-- Categoría Hentai para mayores de 18.
INSERT INTO categorias (nombre) VALUES ('Hentai (18+)')
ON CONFLICT (nombre) DO NOTHING;
