from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from models import PuntajeJuego, User
from schemas.juegos_schema import PuntajeJuegoCreate, PuntajeJuegoResponse

LIMITE_SLOTS_USUARIO = 3
LIMITE_SLOTS_ADMIN = 10

CLAVE_MEJOR_PUNTAJE = "mejor_puntaje"
CLAVE_PARTIDAS_GUARDADAS = "partidas_guardadas"
CLAVE_SUMA_PUNTAJES = "suma_puntajes"


def obtener_limite_slots(user: User) -> int:
    if (user.role or "").lower() == "admin":
        return LIMITE_SLOTS_ADMIN
    return LIMITE_SLOTS_USUARIO


def _consultar_registros_usuario(
    db: Session, user_id: int, juego_id: str | None = None
) -> list[PuntajeJuego]:
    query = db.query(PuntajeJuego).filter(PuntajeJuego.user_id == user_id)
    if juego_id is not None:
        query = query.filter(PuntajeJuego.juego_id == juego_id)

    return query.order_by(
        PuntajeJuego.puntaje.desc(),
        PuntajeJuego.tiempo_segundos.asc(),
        PuntajeJuego.creado_en.desc(),
    ).all()


def listar_puntajes_usuario(
    db: Session, user: User, juego_id: str
) -> list[PuntajeJuego]:
    return _consultar_registros_usuario(db, user.id, juego_id)


def obtener_resumen_juegos_usuario(
    db: Session, user: User
) -> dict[str, dict]:
    registros = _consultar_registros_usuario(db, user.id)

    resumen: dict[str, dict] = {}
    for reg in registros:
        actual = resumen.get(reg.juego_id)
        if actual is None:
            resumen[reg.juego_id] = {
                CLAVE_MEJOR_PUNTAJE: reg.puntaje,
                "mejor_tiempo_segundos": reg.tiempo_segundos,
                "dificultad": reg.dificultad,
                CLAVE_PARTIDAS_GUARDADAS: 1,
            }
        else:
            actual[CLAVE_PARTIDAS_GUARDADAS] += 1

    return resumen


def _crear_estadistica_juego(reg: PuntajeJuego) -> dict:
    return {
        "juego_id": reg.juego_id,
        CLAVE_MEJOR_PUNTAJE: reg.puntaje,
        "mejor_tiempo_segundos": reg.tiempo_segundos,
        "dificultad_mejor": reg.dificultad,
        CLAVE_PARTIDAS_GUARDADAS: 1,
        CLAVE_SUMA_PUNTAJES: reg.puntaje,
        "total_errores": reg.errores or 0,
        "total_pistas": reg.pistas_usadas or 0,
        "ultima_fecha": reg.creado_en.isoformat() if reg.creado_en else None,
    }


def _actualizar_estadistica_juego(stats: dict, reg: PuntajeJuego) -> None:
    stats[CLAVE_PARTIDAS_GUARDADAS] += 1
    stats[CLAVE_SUMA_PUNTAJES] += reg.puntaje
    stats["total_errores"] += reg.errores or 0
    stats["total_pistas"] += reg.pistas_usadas or 0


def _acumular_estadisticas_por_juego(
    registros: list[PuntajeJuego],
) -> tuple[dict[str, dict], PuntajeJuego | None]:
    por_juego: dict[str, dict] = {}
    mejor_global = registros[0] if registros else None

    for reg in registros:
        stats = por_juego.get(reg.juego_id)
        if stats is None:
            por_juego[reg.juego_id] = _crear_estadistica_juego(reg)
        else:
            _actualizar_estadistica_juego(stats, reg)

    for stats in por_juego.values():
        cantidad = stats[CLAVE_PARTIDAS_GUARDADAS]
        suma = stats.pop(CLAVE_SUMA_PUNTAJES, 0)
        stats["promedio_puntaje"] = round(suma / cantidad) if cantidad > 0 else 0

    return por_juego, mejor_global


def obtener_dashboard_juegos_usuario(
    db: Session, user: User
) -> dict:
    registros_ordenados = _consultar_registros_usuario(db, user.id)
    por_juego, mejor_global = _acumular_estadisticas_por_juego(registros_ordenados)

    puntaje_acumulado_top = sum(
        item[CLAVE_MEJOR_PUNTAJE] for item in por_juego.values()
    )

    historial_reciente = sorted(
        registros_ordenados,
        key=lambda r: (r.creado_en is not None, r.creado_en, r.puntaje),
        reverse=True,
    )

    mejor_global_dict = None
    if mejor_global is not None:
        mejor_global_dict = {
            "juego_id": mejor_global.juego_id,
            "puntaje": mejor_global.puntaje,
            "tiempo_segundos": mejor_global.tiempo_segundos,
            "dificultad": mejor_global.dificultad,
            "creado_en": (
                mejor_global.creado_en.isoformat()
                if mejor_global.creado_en
                else None
            ),
        }

    return {
        "limite_slots": obtener_limite_slots(user),
        "total_partidas_guardadas": len(registros_ordenados),
        "juegos_probados": len(por_juego),
        "puntaje_acumulado_top": puntaje_acumulado_top,
        "mejor_marca_global": mejor_global_dict,
        "por_juego": por_juego,
        "historial": [
            PuntajeJuegoResponse.model_validate(item).model_dump()
            for item in historial_reciente
        ],
    }


def guardar_puntaje_usuario(
    db: Session, user: User, payload: PuntajeJuegoCreate
) -> list[PuntajeJuego]:
    limite = obtener_limite_slots(user)

    nuevo_registro = PuntajeJuego(
        user_id=user.id,
        juego_id=payload.juego_id.strip().lower(),
        dificultad=payload.dificultad.strip().lower(),
        puntaje=payload.puntaje,
        tiempo_segundos=payload.tiempo_segundos,
        errores=payload.errores,
        pistas_usadas=payload.pistas_usadas,
        detalles=payload.detalles or {},
    )
    db.add(nuevo_registro)
    db.flush()

    registros_ordenados = listar_puntajes_usuario(db, user, nuevo_registro.juego_id)

    for registro in registros_ordenados[limite:]:
        db.delete(registro)

    db.commit()
    return listar_puntajes_usuario(db, user, nuevo_registro.juego_id)


def eliminar_puntaje_usuario(
    db: Session, user: User, puntaje_id: int
) -> None:
    registro = (
        db.query(PuntajeJuego)
        .filter(
            PuntajeJuego.id == puntaje_id,
            PuntajeJuego.user_id == user.id,
        )
        .first()
    )
    if registro is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="El puntaje no existe o no pertenece al usuario",
        )

    db.delete(registro)
    db.commit()