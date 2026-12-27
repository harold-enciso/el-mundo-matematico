from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from models import Bloque, Curso, Tema

CURSO_NO_ENCONTRADO = "Curso no encontrado"
TEMA_NO_ENCONTRADO = "Tema no encontrado"


# ==========================================
# 1. SERVICIOS DE LECTURA (PÚBLICO / ADMIN)
# ==========================================

def obtener_catalogo_cursos_service(db: Session):
    resultados = (
        db.query(Curso, func.count(Tema.id).label("total_temas"))
        .outerjoin(Tema, Curso.id == Tema.curso_id)
        .group_by(Curso.id)
        .order_by(Curso.orden.asc())
        .all()
    )

    return [
        {
            "id": curso.id,
            "nombre": curso.nombre,
            "icono_url": curso.icono_url,
            "descripcion": curso.descripcion,
            "orden": curso.orden,
            "total_temas": total_temas,
        }
        for curso, total_temas in resultados
    ]


def obtener_curso_y_temas_service(curso_id: str, db: Session):
    curso = db.query(Curso).filter(Curso.id == curso_id).first()

    if not curso:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=CURSO_NO_ENCONTRADO,
        )

    temas = (
        db.query(Tema)
        .filter(Tema.curso_id == curso_id)
        .order_by(Tema.orden.asc())
        .all()
    )

    return {
        "curso": curso,
        "temas": temas,
    }


def obtener_tema_y_bloques_service(curso_id: str, tema_slug: str, db: Session):
    temas_curso = (
        db.query(Tema)
        .filter(Tema.curso_id == curso_id)
        .order_by(Tema.orden.asc())
        .all()
    )

    indice_actual = next(
        (idx for idx, t in enumerate(temas_curso) if t.slug == tema_slug),
        None,
    )

    if indice_actual is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=TEMA_NO_ENCONTRADO,
        )

    tema = temas_curso[indice_actual]

    tema_anterior = None
    if indice_actual > 0:
        prev_t = temas_curso[indice_actual - 1]
        tema_anterior = {"slug": prev_t.slug, "titulo": prev_t.titulo}

    tema_siguiente = None
    if indice_actual < len(temas_curso) - 1:
        next_t = temas_curso[indice_actual + 1]
        tema_siguiente = {"slug": next_t.slug, "titulo": next_t.titulo}

    bloques = (
        db.query(Bloque)
        .filter(Bloque.tema_id == tema.id)
        .order_by(Bloque.orden.asc())
        .all()
    )

    return {
        "tema": tema,
        "bloques": bloques,
        "tema_anterior": tema_anterior,
        "tema_siguiente": tema_siguiente,
    }


# ==========================================
# 2. CRUD ADMIN: CURSOS
# ==========================================

def crear_curso_service(datos_curso: dict, db: Session):
    curso_id = (datos_curso.get("id") or "").strip().lower()
    nombre = (datos_curso.get("nombre") or datos_curso.get("title") or "").strip()

    if not curso_id or not nombre:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El id y el nombre del curso son obligatorios",
        )

    existente = db.query(Curso).filter(Curso.id == curso_id).first()
    if existente:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Ya existe un curso con el código '{curso_id}'",
        )

    max_orden = db.query(func.max(Curso.orden)).scalar() or 0
    orden = datos_curso.get("orden") or (max_orden + 1)
    descripcion_raw = (
        datos_curso.get("descripcion") or datos_curso.get("description") or ""
    )

    nuevo_curso = Curso(
        id=curso_id,
        nombre=nombre,
        descripcion=descripcion_raw.strip(),
        icono_url=(datos_curso.get("icono_url") or "📚").strip(),
        orden=orden,
    )
    db.add(nuevo_curso)
    db.commit()
    db.refresh(nuevo_curso)
    return nuevo_curso


def eliminar_curso_service(curso_id: str, db: Session):
    curso = db.query(Curso).filter(Curso.id == curso_id).first()
    if not curso:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=CURSO_NO_ENCONTRADO,
        )
    db.delete(curso)
    db.commit()
    return {"message": "Curso eliminado correctamente"}


def _aplicar_campos_curso(curso: Curso, datos: dict) -> None:
    if datos.get("nombre") is not None:
        nombre_limpio = str(datos["nombre"]).strip()
        if nombre_limpio:
            curso.nombre = nombre_limpio
    if datos.get("descripcion") is not None:
        curso.descripcion = str(datos["descripcion"]).strip()
    if datos.get("icono_url") is not None:
        curso.icono_url = str(datos["icono_url"]).strip() or "📚"


def actualizar_curso_service(curso_id: str, datos: dict, db: Session):
    curso = db.query(Curso).filter(Curso.id == curso_id).first()
    if not curso:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=CURSO_NO_ENCONTRADO,
        )

    _aplicar_campos_curso(curso, datos)
    db.commit()
    db.refresh(curso)
    return curso


def reordenar_cursos_service(items: list[dict], db: Session):
    for item in items:
        curso = db.query(Curso).filter(Curso.id == item["id"]).first()
        if curso:
            curso.orden = item["orden"]
    db.commit()
    return {"message": "Orden de cursos actualizado"}


# ==========================================
# 3. CRUD ADMIN: TEMAS
# ==========================================

def _validar_disponibilidad_tema(
    curso_id: str, tema_id: str, slug: str, db: Session
) -> None:
    if db.query(Tema).filter(Tema.id == tema_id).first():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Ya existe un tema con el ID '{tema_id}'",
        )
    if db.query(Tema).filter(Tema.curso_id == curso_id, Tema.slug == slug).first():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Ya existe un tema con el slug '{slug}' en este curso",
        )


def crear_tema_service(curso_id: str, datos_tema: dict, db: Session):
    curso = db.query(Curso).filter(Curso.id == curso_id).first()
    if not curso:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=CURSO_NO_ENCONTRADO,
        )

    titulo = (datos_tema.get("titulo") or "").strip()
    slug = (datos_tema.get("slug") or "").strip()
    if not titulo or not slug:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El título y el slug del tema son obligatorios",
        )

    max_orden = (
        db.query(func.max(Tema.orden))
        .filter(Tema.curso_id == curso_id)
        .scalar()
        or 0
    )
    orden = datos_tema.get("orden") or (max_orden + 1)
    tema_id = (datos_tema.get("id") or f"{curso_id}-t{orden}").strip()

    _validar_disponibilidad_tema(curso_id, tema_id, slug, db)

    nuevo_tema = Tema(
        id=tema_id,
        curso_id=curso_id,
        slug=slug,
        titulo=titulo,
        descripcion=(datos_tema.get("descripcion") or "").strip(),
        duracion_estimada=(datos_tema.get("duracion_estimada") or "45 min").strip(),
        orden=orden,
    )
    db.add(nuevo_tema)
    db.commit()
    db.refresh(nuevo_tema)
    return nuevo_tema


def _validar_slug_actualizado(
    curso_id: str, tema_id: str, nuevo_slug: str, db: Session
) -> None:
    slug_duplicado = (
        db.query(Tema)
        .filter(
            Tema.curso_id == curso_id,
            Tema.slug == nuevo_slug,
            Tema.id != tema_id,
        )
        .first()
    )
    if slug_duplicado:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ya existe otro tema con ese slug en este curso",
        )


def actualizar_tema_service(curso_id: str, tema_id: str, datos: dict, db: Session):
    tema = (
        db.query(Tema)
        .filter(Tema.id == tema_id, Tema.curso_id == curso_id)
        .first()
    )
    if not tema:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tema no encontrado en este curso",
        )

    nuevo_slug = str(datos.get("slug") or "").strip()
    if nuevo_slug and nuevo_slug != tema.slug:
        _validar_slug_actualizado(curso_id, tema_id, nuevo_slug, db)
        tema.slug = nuevo_slug

    if datos.get("titulo") is not None:
        titulo_limpio = str(datos["titulo"]).strip()
        if titulo_limpio:
            tema.titulo = titulo_limpio
    if datos.get("descripcion") is not None:
        tema.descripcion = str(datos["descripcion"]).strip()
    if datos.get("duracion_estimada") is not None:
        duracion_limpia = str(datos["duracion_estimada"]).strip()
        if duracion_limpia:
            tema.duracion_estimada = duracion_limpia

    db.commit()
    db.refresh(tema)
    return tema


def reordenar_temas_service(curso_id: str, items: list[dict], db: Session):
    for item in items:
        db.query(Tema).filter(
            Tema.id == item["id"],
            Tema.curso_id == curso_id,
        ).update({"orden": item["orden"]})

    db.commit()
    return {"message": "Orden de temas actualizado"}


def eliminar_tema_service(curso_id: str, tema_id: str, db: Session):
    tema = (
        db.query(Tema)
        .filter(Tema.id == tema_id, Tema.curso_id == curso_id)
        .first()
    )
    if not tema:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=TEMA_NO_ENCONTRADO,
        )
    db.delete(tema)
    db.commit()
    return {"message": "Tema eliminado correctamente"}


# ==========================================
# 4. CRUD ADMIN: BLOQUES (TARJETITAS)
# ==========================================

def obtener_bloques_por_tema_id_service(curso_id: str, tema_id: str, db: Session):
    tema = (
        db.query(Tema)
        .filter(Tema.id == tema_id, Tema.curso_id == curso_id)
        .first()
    )
    if not tema:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=TEMA_NO_ENCONTRADO,
        )

    bloques = (
        db.query(Bloque)
        .filter(Bloque.tema_id == tema_id)
        .order_by(Bloque.orden.asc())
        .all()
    )

    return {
        "tema": tema,
        "bloques": bloques,
    }


def _resolver_id_bloque(tema_id: str, orden: int, id_sugerido: str | None, db: Session) -> str:
    if id_sugerido and id_sugerido.strip():
        bloque_id = id_sugerido.strip()
        if db.query(Bloque).filter(Bloque.id == bloque_id).first():
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Ya existe un bloque con el ID '{bloque_id}'",
            )
        return bloque_id

    correlativo = orden
    candidato = f"b-{tema_id}-{correlativo}"
    while db.query(Bloque).filter(Bloque.id == candidato).first():
        correlativo += 1
        candidato = f"b-{tema_id}-{correlativo}"
    return candidato


def crear_bloque_service(tema_id: str, datos_bloque: dict, db: Session):
    tema = db.query(Tema).filter(Tema.id == tema_id).first()
    if not tema:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=TEMA_NO_ENCONTRADO,
        )

    max_orden = (
        db.query(func.max(Bloque.orden))
        .filter(Bloque.tema_id == tema_id)
        .scalar()
        or 0
    )
    orden = datos_bloque.get("orden") or (max_orden + 1)
    bloque_id = _resolver_id_bloque(tema_id, orden, datos_bloque.get("id"), db)

    nuevo_bloque = Bloque(
        id=bloque_id,
        tema_id=tema_id,
        tipo=datos_bloque["tipo"],
        orden=orden,
        contenido=datos_bloque.get("contenido") or {},
    )
    db.add(nuevo_bloque)
    try:
        db.commit()
        db.refresh(nuevo_bloque)
        return nuevo_bloque
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="No se pudo crear el bloque por un conflicto de identificador.",
        ) from exc


def actualizar_bloque_service(bloque_id: str, datos_bloque: dict, db: Session):
    bloque = db.query(Bloque).filter(Bloque.id == bloque_id).first()
    if not bloque:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Bloque no encontrado",
        )

    if "tipo" in datos_bloque:
        bloque.tipo = datos_bloque["tipo"]
    if "orden" in datos_bloque:
        bloque.orden = datos_bloque["orden"]
    if "contenido" in datos_bloque:
        bloque.contenido = datos_bloque["contenido"]

    db.commit()
    db.refresh(bloque)
    return bloque


def reordenar_bloques_service(tema_id: str, items: list[dict], db: Session):
    for item in items:
        db.query(Bloque).filter(
            Bloque.id == item["id"],
            Bloque.tema_id == tema_id,
        ).update({"orden": item["orden"]})

    db.commit()
    return {"message": "Orden de bloques actualizado"}


def eliminar_bloque_service(bloque_id: str, db: Session):
    bloque = db.query(Bloque).filter(Bloque.id == bloque_id).first()
    if not bloque:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Bloque no encontrado",
        )
    db.delete(bloque)
    db.commit()
    return {"message": "Bloque eliminado correctamente"}