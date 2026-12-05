from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from models import Curso, ProgresoTema, Tema

CLAVE_CURSO_ID = "curso_id"
CLAVE_TEMA_ID = "tema_id"
CLAVE_COMPLETADO = "completado"


def _validar_tema_en_curso(curso_id: str, tema_id: str, db: Session) -> Tema:
    tema = (
        db.query(Tema)
        .filter(Tema.id == tema_id, Tema.curso_id == curso_id)
        .first()
    )
    if not tema:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="El tema no existe en el curso indicado",
        )
    return tema


def registrar_visita_tema_service(
    user_id: int, curso_id: str, tema_id: str, db: Session
):
    _validar_tema_en_curso(curso_id, tema_id, db)

    registro = (
        db.query(ProgresoTema)
        .filter(ProgresoTema.user_id == user_id, ProgresoTema.tema_id == tema_id)
        .first()
    )

    if registro:
        registro.ultima_vista = func.now()
    else:
        registro = ProgresoTema(
            user_id=user_id,
            curso_id=curso_id,
            tema_id=tema_id,
            completado=False,
        )
        db.add(registro)

    db.commit()
    db.refresh(registro)

    return {
        CLAVE_CURSO_ID: registro.curso_id,
        CLAVE_TEMA_ID: registro.tema_id,
        CLAVE_COMPLETADO: registro.completado,
    }


def alternar_completado_tema_service(
    user_id: int, curso_id: str, tema_id: str, db: Session
):
    _validar_tema_en_curso(curso_id, tema_id, db)

    registro = (
        db.query(ProgresoTema)
        .filter(ProgresoTema.user_id == user_id, ProgresoTema.tema_id == tema_id)
        .first()
    )

    if registro:
        nuevo_estado = not registro.completado
        registro.completado = nuevo_estado
        registro.ultima_vista = func.now()
        registro.fecha_completado = func.now() if nuevo_estado else None
    else:
        registro = ProgresoTema(
            user_id=user_id,
            curso_id=curso_id,
            tema_id=tema_id,
            completado=True,
            fecha_completado=func.now(),
        )
        db.add(registro)

    db.commit()
    db.refresh(registro)

    return {
        CLAVE_CURSO_ID: registro.curso_id,
        CLAVE_TEMA_ID: registro.tema_id,
        CLAVE_COMPLETADO: registro.completado,
    }


def obtener_progreso_curso_service(user_id: int, curso_id: str, db: Session):
    registros = (
        db.query(ProgresoTema)
        .filter(
            ProgresoTema.user_id == user_id,
            ProgresoTema.curso_id == curso_id,
        )
        .all()
    )

    temas_completados = [r.tema_id for r in registros if r.completado]
    temas_iniciados = [r.tema_id for r in registros]

    return {
        CLAVE_CURSO_ID: curso_id,
        "temas_completados": temas_completados,
        "temas_iniciados": temas_iniciados,
    }


def _construir_resumen_cursos(
    cursos_db: list[Curso],
    temas_por_curso: dict[str, list[Tema]],
    ids_completados: set[str],
) -> tuple[list[dict], dict[str, int], int]:
    resumen_cursos = []
    porcentaje_por_curso: dict[str, int] = {}
    cursos_completados_count = 0

    for curso in cursos_db:
        lista_temas = temas_por_curso.get(curso.id, [])
        total = len(lista_temas)
        completados = sum(1 for t in lista_temas if t.id in ids_completados)
        porcentaje = round((completados / total) * 100) if total > 0 else 0
        porcentaje_por_curso[curso.id] = porcentaje

        if total > 0 and completados == total:
            cursos_completados_count += 1

        resumen_cursos.append({
            CLAVE_CURSO_ID: curso.id,
            "nombre": curso.nombre,
            "icono_url": curso.icono_url or "📚",
            "total_temas": total,
            "temas_completados": completados,
            "porcentaje": porcentaje,
        })

    return resumen_cursos, porcentaje_por_curso, cursos_completados_count


def _formatear_tarjeta_continuar(
    curso: Curso, tema: Tema, porcentaje_por_curso: dict[str, int]
) -> dict:
    return {
        CLAVE_CURSO_ID: curso.id,
        "curso_nombre": curso.nombre,
        "curso_icono": curso.icono_url or "📚",
        CLAVE_TEMA_ID: tema.id,
        "tema_slug": tema.slug,
        "tema_titulo": tema.titulo,
        "progreso_curso_porcentaje": porcentaje_por_curso.get(curso.id, 0),
    }


def _obtener_tema_continuar(
    progresos_db: list[ProgresoTema],
    curso_por_id: dict[str, Curso],
    tema_por_id: dict[str, Tema],
    temas_por_curso: dict[str, list[Tema]],
    ids_completados: set[str],
    porcentaje_por_curso: dict[str, int],
) -> dict | None:
    ultimo_pendiente = next(
        (p for p in progresos_db if not p.completado), None
    )
    if ultimo_pendiente and ultimo_pendiente.tema_id in tema_por_id:
        tema_obj = tema_por_id[ultimo_pendiente.tema_id]
        curso_obj = curso_por_id.get(ultimo_pendiente.curso_id)
        if curso_obj:
            return _formatear_tarjeta_continuar(
                curso_obj, tema_obj, porcentaje_por_curso
            )

    if not progresos_db:
        return None

    ultimo_curso_id = progresos_db[0].curso_id
    curso_obj = curso_por_id.get(ultimo_curso_id)
    if not curso_obj:
        return None

    siguiente_tema = next(
        (
            t
            for t in temas_por_curso.get(ultimo_curso_id, [])
            if t.id not in ids_completados
        ),
        None,
    )
    if not siguiente_tema:
        return None

    return _formatear_tarjeta_continuar(
        curso_obj, siguiente_tema, porcentaje_por_curso
    )


def obtener_resumen_dashboard_service(user_id: int, db: Session):
    cursos_db = db.query(Curso).order_by(Curso.orden.asc()).all()
    temas_db = db.query(Tema).order_by(Tema.orden.asc()).all()
    progresos_db = (
        db.query(ProgresoTema)
        .filter(ProgresoTema.user_id == user_id)
        .order_by(ProgresoTema.ultima_vista.desc())
        .all()
    )

    temas_por_curso: dict[str, list[Tema]] = {}
    tema_por_id: dict[str, Tema] = {}
    for tema in temas_db:
        temas_por_curso.setdefault(tema.curso_id, []).append(tema)
        tema_por_id[tema.id] = tema

    curso_por_id: dict[str, Curso] = {c.id: c for c in cursos_db}
    ids_completados = {p.tema_id for p in progresos_db if p.completado}
    ids_iniciados_cursos = {p.curso_id for p in progresos_db}

    resumen_cursos, porcentaje_por_curso, cursos_completados_count = (
        _construir_resumen_cursos(cursos_db, temas_por_curso, ids_completados)
    )

    continuar = _obtener_tema_continuar(
        progresos_db,
        curso_por_id,
        tema_por_id,
        temas_por_curso,
        ids_completados,
        porcentaje_por_curso,
    )

    return {
        "total_temas_completados": len(ids_completados),
        "total_temas_plataforma": len(temas_db),
        "cursos_iniciados": len(ids_iniciados_cursos),
        "cursos_completados": cursos_completados_count,
        "continuar": continuar,
        "cursos": resumen_cursos,
    }