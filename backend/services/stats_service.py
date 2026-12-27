from datetime import datetime, timedelta, timezone

from sqlalchemy import case, func
from sqlalchemy.orm import Session

from models import Curso, ProgresoTema, PuntajeJuego, Tema, User

CLAVE_CURSO_ID = "curso_id"
CLAVE_CURSO_NOMBRE = "curso_nombre"
CLAVE_VISITAS = "visitas"
CLAVE_COMPLETADOS = "completados"


def _obtener_ultimas_conexiones(db: Session) -> list[dict]:
    ranking_estudio = (
        db.query(
            ProgresoTema.user_id.label("user_id"),
            ProgresoTema.ultima_vista.label("ultima_vista"),
            Tema.titulo.label("tema_titulo"),
            Curso.nombre.label(CLAVE_CURSO_NOMBRE),
            func.row_number()
            .over(
                partition_by=ProgresoTema.user_id,
                order_by=ProgresoTema.ultima_vista.desc(),
            )
            .label("rn"),
        )
        .join(Tema, Tema.id == ProgresoTema.tema_id)
        .join(Curso, Curso.id == ProgresoTema.curso_id)
        .subquery()
    )

    actividad_reciente = func.coalesce(
        func.greatest(User.last_login, ranking_estudio.c.ultima_vista),
        User.last_login,
        ranking_estudio.c.ultima_vista,
    )

    filas = (
        db.query(
            User,
            ranking_estudio.c.ultima_vista,
            ranking_estudio.c.tema_titulo,
            ranking_estudio.c.curso_nombre,
        )
        .outerjoin(
            ranking_estudio,
            (ranking_estudio.c.user_id == User.id) & (ranking_estudio.c.rn == 1),
        )
        .order_by(actividad_reciente.desc().nullslast(), User.created_at.desc())
        .limit(10)
        .all()
    )

    resultado = []
    for usuario, ultima_vista, tema_titulo, curso_nombre in filas:
        ultima_actividad = None
        if ultima_vista is not None:
            ultima_actividad = {
                "fecha": ultima_vista,
                "tema_titulo": tema_titulo,
                CLAVE_CURSO_NOMBRE: curso_nombre,
            }

        resultado.append(
            {
                "id": usuario.id,
                "email": usuario.email,
                "username": usuario.username,
                "first_name": usuario.first_name,
                "last_name": usuario.last_name,
                "country": usuario.country,
                "verified": usuario.verified,
                "role": usuario.role,
                "last_login": usuario.last_login,
                "created_at": usuario.created_at,
                "ultima_actividad": ultima_actividad,
            }
        )

    return resultado


def _contar_usuarios_desde(db: Session, columna, fecha_limite: datetime) -> int:
    return (
        db.query(func.count(User.id))
        .filter(columna.isnot(None), columna >= fecha_limite)
        .scalar()
        or 0
    )


def _obtener_metricas_usuarios(db: Session, ahora_utc: datetime) -> dict:
    total_usuarios = db.query(func.count(User.id)).scalar() or 0
    usuarios_verificados = (
        db.query(func.count(User.id)).filter(User.verified.is_(True)).scalar() or 0
    )
    hace_30d = ahora_utc - timedelta(days=30)

    return {
        "total": total_usuarios,
        "verificados": usuarios_verificados,
        "no_verificados": max(total_usuarios - usuarios_verificados, 0),
        "activos_24h": _contar_usuarios_desde(
            db, User.last_login, ahora_utc - timedelta(hours=24)
        ),
        "activos_7d": _contar_usuarios_desde(
            db, User.last_login, ahora_utc - timedelta(days=7)
        ),
        "activos_30d": _contar_usuarios_desde(db, User.last_login, hace_30d),
        "nuevos_30d": _contar_usuarios_desde(db, User.created_at, hace_30d),
    }


def _obtener_metricas_estudio(db: Session, hace_7d: datetime) -> dict:
    total_visitas_temas = db.query(func.count(ProgresoTema.id)).scalar() or 0
    total_temas_completados = (
        db.query(func.count(ProgresoTema.id))
        .filter(ProgresoTema.completado.is_(True))
        .scalar()
        or 0
    )
    estudiantes_estudiando_7d = (
        db.query(func.count(func.distinct(ProgresoTema.user_id)))
        .filter(ProgresoTema.ultima_vista >= hace_7d)
        .scalar()
        or 0
    )

    return {
        "total_visitas_temas": total_visitas_temas,
        "total_temas_completados": total_temas_completados,
        "estudiantes_estudiando_7d": estudiantes_estudiando_7d,
    }


def _obtener_estadisticas_cursos(db: Session) -> list[dict]:
    filas_cursos = (
        db.query(
            Curso.id,
            Curso.nombre,
            Curso.icono_url,
            func.count(ProgresoTema.id).label(CLAVE_VISITAS),
            func.coalesce(
                func.sum(case((ProgresoTema.completado.is_(True), 1), else_=0)),
                0,
            ).label(CLAVE_COMPLETADOS),
            func.count(func.distinct(ProgresoTema.user_id)).label(
                "estudiantes_unicos"
            ),
        )
        .outerjoin(ProgresoTema, ProgresoTema.curso_id == Curso.id)
        .group_by(Curso.id, Curso.nombre, Curso.icono_url, Curso.orden)
        .order_by(func.count(ProgresoTema.id).desc(), Curso.orden.asc())
        .all()
    )

    return [
        {
            CLAVE_CURSO_ID: row.id,
            "nombre": row.nombre,
            "icono_url": row.icono_url,
            CLAVE_VISITAS: int(row.visitas or 0),
            CLAVE_COMPLETADOS: int(row.completados or 0),
            "estudiantes_unicos": int(row.estudiantes_unicos or 0),
        }
        for row in filas_cursos
    ]


def _obtener_temas_populares(db: Session) -> list[dict]:
    filas_temas = (
        db.query(
            Tema.id,
            Tema.titulo,
            Tema.slug,
            Curso.id.label(CLAVE_CURSO_ID),
            Curso.nombre.label(CLAVE_CURSO_NOMBRE),
            func.count(ProgresoTema.id).label(CLAVE_VISITAS),
            func.coalesce(
                func.sum(case((ProgresoTema.completado.is_(True), 1), else_=0)),
                0,
            ).label(CLAVE_COMPLETADOS),
        )
        .join(Curso, Curso.id == Tema.curso_id)
        .outerjoin(ProgresoTema, ProgresoTema.tema_id == Tema.id)
        .group_by(Tema.id, Tema.titulo, Tema.slug, Curso.id, Curso.nombre)
        .order_by(func.count(ProgresoTema.id).desc(), Tema.titulo.asc())
        .limit(8)
        .all()
    )

    temas_populares = []
    for row in filas_temas:
        visitas = int(row.visitas or 0)
        completados = int(row.completados or 0)
        tasa = round((completados / visitas) * 100) if visitas > 0 else 0
        temas_populares.append(
            {
                "tema_id": row.id,
                "titulo": row.titulo,
                "slug": row.slug,
                CLAVE_CURSO_ID: row.curso_id,
                CLAVE_CURSO_NOMBRE: row.curso_nombre,
                CLAVE_VISITAS: visitas,
                CLAVE_COMPLETADOS: completados,
                "tasa_completado": tasa,
            }
        )

    return temas_populares


def _obtener_distribucion_paises(db: Session) -> list[dict]:
    filas_paises = (
        db.query(
            func.coalesce(
                func.nullif(func.trim(User.country), ""), "Sin especificar"
            ).label("pais"),
            func.count(User.id).label("cantidad"),
        )
        .group_by("pais")
        .order_by(func.count(User.id).desc())
        .limit(6)
        .all()
    )

    return [
        {"pais": row.pais, "cantidad": int(row.cantidad or 0)}
        for row in filas_paises
    ]


def _obtener_resumen_juegos(db: Session, hace_7d: datetime) -> dict:
    total_partidas = db.query(func.count(PuntajeJuego.id)).scalar() or 0
    jugadores_unicos = (
        db.query(func.count(func.distinct(PuntajeJuego.user_id))).scalar() or 0
    )
    juegos_activos = (
        db.query(func.count(func.distinct(PuntajeJuego.juego_id))).scalar() or 0
    )
    partidas_7d = (
        db.query(func.count(PuntajeJuego.id))
        .filter(PuntajeJuego.creado_en >= hace_7d)
        .scalar()
        or 0
    )

    return {
        "total_partidas": int(total_partidas),
        "jugadores_unicos": int(jugadores_unicos),
        "juegos_activos": int(juegos_activos),
        "partidas_7d": int(partidas_7d),
    }


def _obtener_desglose_juegos(db: Session) -> list[dict]:
    filas = (
        db.query(
            PuntajeJuego.juego_id,
            func.count(PuntajeJuego.id).label("partidas"),
            func.count(func.distinct(PuntajeJuego.user_id)).label("jugadores_unicos"),
            func.max(PuntajeJuego.puntaje).label("mejor_puntaje"),
            func.avg(PuntajeJuego.puntaje).label("promedio_puntaje"),
            func.avg(PuntajeJuego.tiempo_segundos).label("promedio_tiempo"),
            func.coalesce(func.sum(PuntajeJuego.errores), 0).label("total_errores"),
            func.coalesce(func.sum(PuntajeJuego.pistas_usadas), 0).label("total_pistas"),
        )
        .group_by(PuntajeJuego.juego_id)
        .order_by(func.count(PuntajeJuego.id).desc(), PuntajeJuego.juego_id.asc())
        .all()
    )

    return [
        {
            "juego_id": row.juego_id,
            "partidas": int(row.partidas or 0),
            "jugadores_unicos": int(row.jugadores_unicos or 0),
            "mejor_puntaje": int(row.mejor_puntaje or 0),
            "promedio_puntaje": round(float(row.promedio_puntaje or 0)),
            "promedio_tiempo_segundos": round(float(row.promedio_tiempo or 0)),
            "total_errores": int(row.total_errores or 0),
            "total_pistas": int(row.total_pistas or 0),
        }
        for row in filas
    ]


def _obtener_top_puntajes_juegos(db: Session) -> list[dict]:
    filas = (
        db.query(PuntajeJuego, User)
        .join(User, User.id == PuntajeJuego.user_id)
        .order_by(
            PuntajeJuego.puntaje.desc(),
            PuntajeJuego.tiempo_segundos.asc(),
            PuntajeJuego.creado_en.desc(),
        )
        .limit(8)
        .all()
    )

    return [
        {
            "id": registro.id,
            "juego_id": registro.juego_id,
            "dificultad": registro.dificultad,
            "puntaje": int(registro.puntaje or 0),
            "tiempo_segundos": int(registro.tiempo_segundos or 0),
            "errores": int(registro.errores or 0),
            "pistas_usadas": int(registro.pistas_usadas or 0),
            "creado_en": registro.creado_en,
            "usuario": {
                "id": usuario.id,
                "email": usuario.email,
                "username": usuario.username,
                "first_name": usuario.first_name,
                "last_name": usuario.last_name,
            },
        }
        for registro, usuario in filas
    ]


def _obtener_estadisticas_juegos(db: Session, hace_7d: datetime) -> dict:
    return {
        "resumen": _obtener_resumen_juegos(db, hace_7d),
        "por_juego": _obtener_desglose_juegos(db),
        "top_puntajes": _obtener_top_puntajes_juegos(db),
    }


def obtener_resumen_analitica_service(db: Session) -> dict:
    ahora_utc = datetime.now(timezone.utc)
    hace_7d = ahora_utc - timedelta(days=7)

    return {
        "usuarios": _obtener_metricas_usuarios(db, ahora_utc),
        "estudio": _obtener_metricas_estudio(db, hace_7d),
        "cursos": _obtener_estadisticas_cursos(db),
        "temas_populares": _obtener_temas_populares(db),
        "paises": _obtener_distribucion_paises(db),
        "ultimas_conexiones": _obtener_ultimas_conexiones(db),
        "juegos": _obtener_estadisticas_juegos(db, hace_7d),
    }