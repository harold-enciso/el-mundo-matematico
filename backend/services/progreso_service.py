from sqlalchemy.orm import Session
from sqlalchemy import func
from fastapi import HTTPException, status
from models import Curso, Tema, ProgresoTema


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


def registrar_visita_tema_service(user_id: int, curso_id: str, tema_id: str, db: Session):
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
        "curso_id": registro.curso_id,
        "tema_id": registro.tema_id,
        "completado": registro.completado,
    }


def alternar_completado_tema_service(user_id: int, curso_id: str, tema_id: str, db: Session):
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
        "curso_id": registro.curso_id,
        "tema_id": registro.tema_id,
        "completado": registro.completado,
    }


def obtener_progreso_curso_service(user_id: int, curso_id: str, db: Session):
    registros = (
        db.query(ProgresoTema)
        .filter(ProgresoTema.user_id == user_id, ProgresoTema.curso_id == curso_id)
        .all()
    )

    temas_completados = [r.tema_id for r in registros if r.completado]
    temas_iniciados = [r.tema_id for r in registros]

    return {
        "curso_id": curso_id,
        "temas_completados": temas_completados,
        "temas_iniciados": temas_iniciados,
    }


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
    for t in temas_db:
        temas_por_curso.setdefault(t.curso_id, []).append(t)
        tema_por_id[t.id] = t

    curso_por_id: dict[str, Curso] = {c.id: c for c in cursos_db}
    ids_completados = {p.tema_id for p in progresos_db if p.completado}
    ids_iniciados_cursos = {p.curso_id for p in progresos_db}

    # 1. Desglose por curso
    resumen_cursos = []
    porcentaje_por_curso: dict[str, int] = {}
    cursos_completados_count = 0

    for c in cursos_db:
        lista_temas = temas_por_curso.get(c.id, [])
        total = len(lista_temas)
        completados = sum(1 for t in lista_temas if t.id in ids_completados)
        porcentaje = round((completados / total) * 100) if total > 0 else 0
        porcentaje_por_curso[c.id] = porcentaje

        if total > 0 and completados == total:
            cursos_completados_count += 1

        resumen_cursos.append({
            "curso_id": c.id,
            "nombre": c.nombre,
            "icono_url": c.icono_url or "📚",
            "total_temas": total,
            "temas_completados": completados,
            "porcentaje": porcentaje,
        })

    # 2. Lógica para "Continuar donde lo dejaste"
    continuar = None

    # Prioridad A: el tema abierto más recientemente que aún no está completado
    ultimo_pendiente = next((p for p in progresos_db if not p.completado), None)
    if ultimo_pendiente and ultimo_pendiente.tema_id in tema_por_id:
        t_obj = tema_por_id[ultimo_pendiente.tema_id]
        c_obj = curso_por_id.get(ultimo_pendiente.curso_id)
        if c_obj:
            continuar = {
                "curso_id": c_obj.id,
                "curso_nombre": c_obj.nombre,
                "curso_icono": c_obj.icono_url or "📚",
                "tema_id": t_obj.id,
                "tema_slug": t_obj.slug,
                "tema_titulo": t_obj.titulo,
                "progreso_curso_porcentaje": porcentaje_por_curso.get(c_obj.id, 0),
            }

    # Prioridad B: si ya completó todo lo que abrió, sugerir el siguiente tema pendiente del último curso estudiado
    if continuar is None and progresos_db:
        ultimo_curso_id = progresos_db[0].curso_id
        c_obj = curso_por_id.get(ultimo_curso_id)
        if c_obj:
            siguiente_tema = next(
                (t for t in temas_por_curso.get(ultimo_curso_id, []) if t.id not in ids_completados),
                None,
            )
            if siguiente_tema:
                continuar = {
                    "curso_id": c_obj.id,
                    "curso_nombre": c_obj.nombre,
                    "curso_icono": c_obj.icono_url or "📚",
                    "tema_id": siguiente_tema.id,
                    "tema_slug": siguiente_tema.slug,
                    "tema_titulo": siguiente_tema.titulo,
                    "progreso_curso_porcentaje": porcentaje_por_curso.get(c_obj.id, 0),
                }

    return {
        "total_temas_completados": len(ids_completados),
        "total_temas_plataforma": len(temas_db),
        "cursos_iniciados": len(ids_iniciados_cursos),
        "cursos_completados": cursos_completados_count,
        "continuar": continuar,
        "cursos": resumen_cursos,
    }