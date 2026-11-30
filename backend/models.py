from sqlalchemy import Column, BigInteger, Integer, String, Boolean, DateTime, Date, ForeignKey, Text, JSON, UniqueConstraint
from sqlalchemy.sql import func
from database import Base

#TABLAS BD POSTGRES

class User(Base):
    __tablename__ = "users"
    id = Column(BigInteger, primary_key=True,index=True)
    email = Column(String(255),unique=True,index=True,nullable=False)
    username = Column(String(50),unique=True, nullable=True)
    role = Column(String(20),default="user")
    
    password_hash = Column(String, nullable=False)
    verified = Column(Boolean,default=False)
    verification_code = Column(String(10), nullable=True)
    verification_expires =Column(DateTime, nullable=True)
    recovery_code = Column(String(10), nullable=True)
    recovery_expires = Column(DateTime, nullable=True)
    
    first_name = Column(String(100),nullable=True)
    last_name = Column(String(100),nullable=True)
    birth_date = Column(Date,nullable=True)
    country = Column(String(100),nullable=True)
    
    last_login = Column(DateTime,nullable=True)
    created_at = Column(DateTime,server_default=func.now())
    updated_at = Column(DateTime,server_default=func.now(),onupdate=func.now())


class Notifications(Base):
    __tablename__ = "notifications"
    id = Column(BigInteger, primary_key=True,index=True)
    user_id = Column(BigInteger,ForeignKey("users.id"),index=True)
    title = Column(String, nullable=False)
    message = Column(String,nullable=False)
    link = Column(String,nullable=True)
    image_url = Column(String,nullable=True)
    file_url = Column(String,nullable=True)
    file_name = Column(String,nullable=True)
    file_type = Column(String,nullable=True)
    file_size = Column(BigInteger,nullable=True)
    is_read = Column(Boolean,default=False)
    read_at = Column(DateTime,nullable=True)
    is_archived = Column(Boolean,default=False)
    created_at = Column(DateTime,server_default=func.now())



class Curso(Base):
    __tablename__ = "cursos"

    id = Column(String(50), primary_key=True)
    nombre = Column(String(100), nullable=False)
    icono_url = Column(Text, nullable=True)
    descripcion = Column(Text, nullable=True)
    orden = Column(Integer, default=0)

class Tema(Base):
    __tablename__ = "temas"

    id = Column(String(50), primary_key=True)
    curso_id = Column(String(50), ForeignKey("cursos.id", ondelete="CASCADE"), nullable=False)
    slug = Column(String(120), nullable=False)
    titulo = Column(String(150), nullable=False)
    descripcion = Column(Text, nullable=True)
    duracion_estimada = Column(String(20), nullable=True)
    orden = Column(Integer, default=0)

class Bloque(Base):
    __tablename__ = "bloques"

    id = Column(String(50), primary_key=True)
    tema_id = Column(String(50), ForeignKey("temas.id", ondelete="CASCADE"), nullable=False)
    tipo = Column(String(50), nullable=False)
    orden = Column(Integer, nullable=False)
    contenido = Column(JSON, nullable=False)


class DocumentoLegal(Base):
    __tablename__ = "documentos_legales"

    clave = Column(String(80), primary_key=True)
    titulo = Column(String(150), nullable=False)
    contenido = Column(Text, nullable=False)
    actualizado_por = Column(BigInteger, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    actualizado_en = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

class ProgresoTema(Base):
    __tablename__ = "progreso_temas"
    __table_args__ = (
        UniqueConstraint("user_id", "tema_id", name="uq_progreso_usuario_tema"),
    )

    id = Column(BigInteger, primary_key=True, index=True)
    user_id = Column(BigInteger, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    curso_id = Column(String(50), ForeignKey("cursos.id", ondelete="CASCADE"), nullable=False, index=True)
    tema_id = Column(String(50), ForeignKey("temas.id", ondelete="CASCADE"), nullable=False)
    completado = Column(Boolean, default=False, nullable=False)
    ultima_vista = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)
    fecha_completado = Column(DateTime(timezone=True), nullable=True)