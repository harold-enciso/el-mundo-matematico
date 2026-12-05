CREATE TABLE users (
    id BIGSERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,

    verified BOOLEAN DEFAULT FALSE,
    username VARCHAR(50) UNIQUE,

    verification_code VARCHAR(10),
    verification_expires TIMESTAMPTZ,

    recovery_code VARCHAR(10),
    recovery_expires TIMESTAMPTZ,

    role VARCHAR(20) DEFAULT 'user',

    first_name VARCHAR(100),
    last_name VARCHAR(100),
    birth_date DATE,
    country VARCHAR(100),

    last_login TIMESTAMPTZ,

    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);


CREATE TABLE notifications (
    id BIGSERIAL PRIMARY KEY,

    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,

    title TEXT NOT NULL,
    message TEXT NOT NULL,

    link TEXT,

    image_url TEXT,
    file_url TEXT,
    file_name TEXT,
    file_type TEXT,
    file_size BIGINT,

    is_read BOOLEAN DEFAULT FALSE,
    read_at TIMESTAMPTZ,

    is_archived BOOLEAN DEFAULT FALSE,

    created_at TIMESTAMPTZ DEFAULT NOW()
);


-- 1. Tabla Cursos (Con soporte para URL de SVG/Imagen)
CREATE TABLE cursos (
    id VARCHAR(50) PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    icono_url TEXT,
    descripcion TEXT,
    orden INT DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 2. Tabla Temas
CREATE TABLE temas (
    id VARCHAR(50) PRIMARY KEY,
    curso_id VARCHAR(50) NOT NULL REFERENCES cursos(id) ON DELETE CASCADE,
    slug VARCHAR(120) NOT NULL,
    titulo VARCHAR(150) NOT NULL,
    descripcion TEXT,
    duracion_estimada VARCHAR(20),
    orden INT DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_slug_per_course UNIQUE (curso_id, slug)
);

-- 3. Tabla Bloques
CREATE TABLE bloques (
    id VARCHAR(50) PRIMARY KEY,
    tema_id VARCHAR(50) NOT NULL REFERENCES temas(id) ON DELETE CASCADE,
    tipo VARCHAR(50) NOT NULL,
    orden INT NOT NULL,
    contenido JSONB NOT NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);


CREATE TABLE documentos_legales (
    clave VARCHAR(80) PRIMARY KEY,
    titulo VARCHAR(150) NOT NULL,
    contenido TEXT NOT NULL,
    actualizado_por BIGINT REFERENCES users(id) ON DELETE SET NULL,
    actualizado_en TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);


CREATE TABLE IF NOT EXISTS progreso_temas (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    curso_id VARCHAR(50) NOT NULL REFERENCES cursos(id) ON DELETE CASCADE,
    tema_id VARCHAR(50) NOT NULL REFERENCES temas(id) ON DELETE CASCADE,
    completado BOOLEAN NOT NULL DEFAULT FALSE,
    ultima_vista TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    fecha_completado TIMESTAMPTZ NULL,
    CONSTRAINT uq_progreso_usuario_tema UNIQUE (user_id, tema_id)
);

CREATE INDEX IF NOT EXISTS idx_progreso_user_id ON progreso_temas(user_id);
CREATE INDEX IF NOT EXISTS idx_progreso_user_curso ON progreso_temas(user_id, curso_id);


-- 4. Tablero Kanban libre del usuario
CREATE TABLE IF NOT EXISTS kanban_columnas (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    titulo VARCHAR(80) NOT NULL,
    color VARCHAR(20) NOT NULL DEFAULT '#a855f7',
    posicion DOUBLE PRECISION NOT NULL DEFAULT 1024.0,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_kanban_columnas_user ON kanban_columnas(user_id, posicion);

CREATE TABLE IF NOT EXISTS kanban_tarjetas (
    id BIGSERIAL PRIMARY KEY,
    columna_id BIGINT NOT NULL REFERENCES kanban_columnas(id) ON DELETE CASCADE,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    titulo VARCHAR(150) NOT NULL,
    descripcion TEXT NULL,
    etiqueta VARCHAR(40) NULL,
    color_etiqueta VARCHAR(20) NOT NULL DEFAULT '#a855f7',
    fecha_limite DATE NULL,
    checklist JSONB NOT NULL DEFAULT '[]'::jsonb,
    posicion DOUBLE PRECISION NOT NULL DEFAULT 1024.0,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_kanban_tarjetas_user ON kanban_tarjetas(user_id);
CREATE INDEX IF NOT EXISTS idx_kanban_tarjetas_columna ON kanban_tarjetas(columna_id, posicion);


-- 5. Puntajes de Juegos (Ampliable a infinitos juegos)
CREATE TABLE IF NOT EXISTS puntajes_juegos (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    juego_id VARCHAR(40) NOT NULL,
    dificultad VARCHAR(20) NOT NULL DEFAULT 'normal',
    puntaje INTEGER NOT NULL DEFAULT 0,
    tiempo_segundos INTEGER NOT NULL DEFAULT 0,
    errores INTEGER NOT NULL DEFAULT 0,
    pistas_usadas INTEGER NOT NULL DEFAULT 0,
    detalles JSONB NOT NULL DEFAULT '{}'::jsonb,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_puntajes_juegos_user_juego
    ON puntajes_juegos(user_id, juego_id, puntaje DESC, tiempo_segundos ASC);