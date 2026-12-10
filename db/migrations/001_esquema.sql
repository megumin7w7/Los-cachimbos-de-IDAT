-- ============================================================================
-- Migración 001: Esquema inicial de la biblioteca digital
-- Base de datos: PostgreSQL (Supabase)
-- ============================================================================

-- Extensión para búsqueda de texto con pg_trgm (búsqueda difusa en libros.titulo)
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- ============================================================================
-- Tabla: usuarios
-- ============================================================================
CREATE TABLE usuarios (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nombre VARCHAR(200) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    rol VARCHAR(20) NOT NULL CHECK (rol IN ('admin', 'usuario')),
    activo BOOLEAN NOT NULL DEFAULT true,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
    actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- Tabla: autores
-- ============================================================================
CREATE TABLE autores (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nombre VARCHAR(200) NOT NULL UNIQUE,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
    actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- Tabla: categorias
-- ============================================================================
CREATE TABLE categorias (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nombre VARCHAR(200) NOT NULL UNIQUE,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
    actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- Tabla: libros
-- ============================================================================
CREATE TABLE libros (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    isbn VARCHAR(50) NOT NULL UNIQUE,
    titulo VARCHAR(300) NOT NULL,
    autor_id UUID NOT NULL REFERENCES autores(id),
    categoria_id UUID NOT NULL REFERENCES categorias(id),
    anio_publicacion INTEGER,
    editorial VARCHAR(200),
    descripcion TEXT,
    portada_url TEXT,
    copias_totales INTEGER NOT NULL CHECK (copias_totales >= 1),
    copias_disponibles INTEGER NOT NULL CHECK (copias_disponibles >= 0),
    activo BOOLEAN NOT NULL DEFAULT true,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
    actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT copias_disponibles_no_exceden_totales
        CHECK (copias_disponibles <= copias_totales)
);

-- ============================================================================
-- Tabla: reservas
-- ============================================================================
CREATE TABLE reservas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    usuario_id UUID NOT NULL REFERENCES usuarios(id),
    libro_id UUID NOT NULL REFERENCES libros(id),
    estado VARCHAR(20) NOT NULL CHECK (estado IN ('activa', 'cancelada', 'retirada', 'expirada')),
    fecha_reserva TIMESTAMPTZ NOT NULL DEFAULT now(),
    fecha_expiracion TIMESTAMPTZ NOT NULL,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
    actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Índice único parcial: un usuario no puede tener dos reservas activas del mismo libro
CREATE UNIQUE INDEX idx_reservas_una_por_usuario_libro
    ON reservas (usuario_id, libro_id)
    WHERE estado = 'activa';

-- ============================================================================
-- Tabla: prestamos
-- ============================================================================
CREATE TABLE prestamos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    usuario_id UUID NOT NULL REFERENCES usuarios(id),
    libro_id UUID NOT NULL REFERENCES libros(id),
    reserva_id UUID REFERENCES reservas(id),
    fecha_prestamo TIMESTAMPTZ NOT NULL DEFAULT now(),
    fecha_vencimiento TIMESTAMPTZ NOT NULL,
    fecha_devolucion TIMESTAMPTZ,
    estado VARCHAR(20) NOT NULL CHECK (estado IN ('activo', 'devuelto')),
    creado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
    actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- Tabla: historial_eventos (solo INSERT, nunca se modifica ni se elimina)
-- ============================================================================
CREATE TABLE historial_eventos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    usuario_id UUID REFERENCES usuarios(id),
    libro_id UUID REFERENCES libros(id),
    prestamo_id UUID REFERENCES prestamos(id),
    reserva_id UUID REFERENCES reservas(id),
    accion VARCHAR(50) NOT NULL,
    detalle JSONB,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);


-- ============================================================================
-- Índices para optimización de consultas
-- ============================================================================
-- Búsqueda difusa por título (pg_trgm)
CREATE INDEX idx_libros_titulo_trgm ON libros USING GIN (titulo gin_trgm_ops);
-- Búsqueda por categoría
CREATE INDEX idx_libros_categoria_id ON libros (categoria_id);
-- Préstamos por usuario y estado
CREATE INDEX idx_prestamos_usuario_estado ON prestamos (usuario_id, estado);
-- Préstamos vencidos activos
CREATE INDEX idx_prestamos_fecha_vencimiento_activo ON prestamos (fecha_vencimiento) WHERE estado = 'activo';

-- ============================================================================
-- Trigger: actualizar columna actualizado_en en cada modificación
-- ============================================================================
CREATE OR REPLACE FUNCTION actualizar_columna_actualizado_en()
RETURNS TRIGGER AS $$
BEGIN
    NEW.actualizado_en = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_usuarios_actualizado_en
    BEFORE UPDATE ON usuarios
    FOR EACH ROW EXECUTE FUNCTION actualizar_columna_actualizado_en();

CREATE TRIGGER trg_autores_actualizado_en
    BEFORE UPDATE ON autores
    FOR EACH ROW EXECUTE FUNCTION actualizar_columna_actualizado_en();

CREATE TRIGGER trg_categorias_actualizado_en
    BEFORE UPDATE ON categorias
    FOR EACH ROW EXECUTE FUNCTION actualizar_columna_actualizado_en();

CREATE TRIGGER trg_libros_actualizado_en
    BEFORE UPDATE ON libros
    FOR EACH ROW EXECUTE FUNCTION actualizar_columna_actualizado_en();

CREATE TRIGGER trg_reservas_actualizado_en
    BEFORE UPDATE ON reservas
    FOR EACH ROW EXECUTE FUNCTION actualizar_columna_actualizado_en();

CREATE TRIGGER trg_prestamos_actualizado_en
    BEFORE UPDATE ON prestamos
    FOR EACH ROW EXECUTE FUNCTION actualizar_columna_actualizado_en();

-- ============================================================================
-- Seguridad: Row Level Security (RLS) en todas las tablas
-- Sin políticas públicas: solo el backend accede con su conexión de servicio
-- ============================================================================
ALTER TABLE usuarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE autores ENABLE ROW LEVEL SECURITY;
ALTER TABLE categorias ENABLE ROW LEVEL SECURITY;
ALTER TABLE libros ENABLE ROW LEVEL SECURITY;
ALTER TABLE reservas ENABLE ROW LEVEL SECURITY;
ALTER TABLE prestamos ENABLE ROW LEVEL SECURITY;
ALTER TABLE historial_eventos ENABLE ROW LEVEL SECURITY;

