from datetime import date, datetime
from typing import Any
from sqlalchemy import (
    BigInteger,
    Boolean,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.sql import func
from database import Base

FK_USERS_ID = "users.id"

# TABLAS BD POSTGRES


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, index=True)
    email: Mapped[str] = mapped_column(
        String(255), unique=True, index=True, nullable=False
    )
    username: Mapped[str | None] = mapped_column(
        String(50), unique=True, nullable=True
    )
    role: Mapped[str] = mapped_column(String(20), default="user")

    password_hash: Mapped[str] = mapped_column(String, nullable=False)
    verified: Mapped[bool] = mapped_column(Boolean, default=False)
    verification_code: Mapped[str | None] = mapped_column(String(10), nullable=True)
    verification_expires: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    recovery_code: Mapped[str | None] = mapped_column(String(10), nullable=True)
    recovery_expires: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    first_name: Mapped[str | None] = mapped_column(String(100), nullable=True)
    last_name: Mapped[str | None] = mapped_column(String(100), nullable=True)
    birth_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    country: Mapped[str | None] = mapped_column(String(100), nullable=True)

    last_login: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
    )


class Notifications(Base):
    __tablename__ = "notifications"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey(FK_USERS_ID, ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    title: Mapped[str] = mapped_column(String, nullable=False)
    message: Mapped[str] = mapped_column(String, nullable=False)
    link: Mapped[str | None] = mapped_column(String, nullable=True)
    image_url: Mapped[str | None] = mapped_column(String, nullable=True)
    file_url: Mapped[str | None] = mapped_column(String, nullable=True)
    file_name: Mapped[str | None] = mapped_column(String, nullable=True)
    file_type: Mapped[str | None] = mapped_column(String, nullable=True)
    file_size: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    is_read: Mapped[bool] = mapped_column(Boolean, default=False)
    read_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    is_archived: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


class Curso(Base):
    __tablename__ = "cursos"

    id: Mapped[str] = mapped_column(String(50), primary_key=True)
    nombre: Mapped[str] = mapped_column(String(100), nullable=False)
    icono_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    descripcion: Mapped[str | None] = mapped_column(Text, nullable=True)
    orden: Mapped[int] = mapped_column(Integer, default=0)


class Tema(Base):
    __tablename__ = "temas"

    id: Mapped[str] = mapped_column(String(50), primary_key=True)
    curso_id: Mapped[str] = mapped_column(
        String(50),
        ForeignKey("cursos.id", ondelete="CASCADE"),
        nullable=False,
    )
    slug: Mapped[str] = mapped_column(String(120), nullable=False)
    titulo: Mapped[str] = mapped_column(String(150), nullable=False)
    descripcion: Mapped[str | None] = mapped_column(Text, nullable=True)
    duracion_estimada: Mapped[str | None] = mapped_column(String(20), nullable=True)
    orden: Mapped[int] = mapped_column(Integer, default=0)


class Bloque(Base):
    __tablename__ = "bloques"

    id: Mapped[str] = mapped_column(String(50), primary_key=True)
    tema_id: Mapped[str] = mapped_column(
        String(50),
        ForeignKey("temas.id", ondelete="CASCADE"),
        nullable=False,
    )
    tipo: Mapped[str] = mapped_column(String(50), nullable=False)
    orden: Mapped[int] = mapped_column(Integer, nullable=False)
    contenido: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False)


class DocumentoLegal(Base):
    __tablename__ = "documentos_legales"

    clave: Mapped[str] = mapped_column(String(80), primary_key=True)
    titulo: Mapped[str] = mapped_column(String(150), nullable=False)
    contenido: Mapped[str] = mapped_column(Text, nullable=False)
    actualizado_por: Mapped[int | None] = mapped_column(
        BigInteger,
        ForeignKey(FK_USERS_ID, ondelete="SET NULL"),
        nullable=True,
    )
    actualizado_en: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
    )


class ProgresoTema(Base):
    __tablename__ = "progreso_temas"
    __table_args__ = (
        UniqueConstraint("user_id", "tema_id", name="uq_progreso_usuario_tema"),
    )

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey(FK_USERS_ID, ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    curso_id: Mapped[str] = mapped_column(
        String(50),
        ForeignKey("cursos.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    tema_id: Mapped[str] = mapped_column(
        String(50),
        ForeignKey("temas.id", ondelete="CASCADE"),
        nullable=False,
    )
    completado: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    ultima_vista: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )
    fecha_completado: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )


class KanbanColumna(Base):
    __tablename__ = "kanban_columnas"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey(FK_USERS_ID, ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    titulo: Mapped[str] = mapped_column(String(80), nullable=False)
    color: Mapped[str] = mapped_column(String(20), nullable=False, default="#a855f7")
    posicion: Mapped[float] = mapped_column(Float, nullable=False, default=1024.0)
    creado_en: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class KanbanTarjeta(Base):
    __tablename__ = "kanban_tarjetas"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, index=True)
    columna_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("kanban_columnas.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    user_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey(FK_USERS_ID, ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    titulo: Mapped[str] = mapped_column(String(150), nullable=False)
    descripcion: Mapped[str | None] = mapped_column(Text, nullable=True)
    etiqueta: Mapped[str | None] = mapped_column(String(40), nullable=True)
    color_etiqueta: Mapped[str] = mapped_column(
        String(20), nullable=False, default="#a855f7"
    )
    fecha_limite: Mapped[date | None] = mapped_column(Date, nullable=True)
    checklist: Mapped[list[dict[str, Any]]] = mapped_column(
        JSON, nullable=False, default=list
    )
    posicion: Mapped[float] = mapped_column(Float, nullable=False, default=1024.0)
    creado_en: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    actualizado_en: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )


class PuntajeJuego(Base):
    __tablename__ = "puntajes_juegos"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey(FK_USERS_ID, ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    juego_id: Mapped[str] = mapped_column(String(40), nullable=False, index=True)
    dificultad: Mapped[str] = mapped_column(String(20), nullable=False, default="normal")
    puntaje: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    tiempo_segundos: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    errores: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    pistas_usadas: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    detalles: Mapped[dict[str, Any]] = mapped_column(
        JSON, nullable=False, default=dict
    )
    creado_en: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )