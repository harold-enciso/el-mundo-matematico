from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from models import PuntajeJuego, User
from schemas.juegos_schema import PuntajeJuegoCreate

LIMITE_SLOTS_USUARIO = 3
LIMITE_SLOTS_ADMIN = 10


def obtener_limite_slots(user: User) -> int:
    if (user.role or "").lower() == "admin":
        return LIMITE_SLOTS_ADMIN
    return LIMITE_SLOTS_USUARIO


def listar_puntajes_usuario(
    db: Session, user: User, juego_id: str
) -> list[PuntajeJuego]:
    return (
        db.query(PuntajeJuego)
        .filter(
            PuntajeJuego.user_id == user.id,
            PuntajeJuego.juego_id == juego_id,
        )
        .order_by(
            PuntajeJuego.puntaje.desc(),
            PuntajeJuego.tiempo_segundos.asc(),
            PuntajeJuego.creado_en.desc(),
        )
        .all()
    )


def obtener_resumen_juegos_usuario(
    db: Session, user: User
) -> dict[str, dict]:
    registros = (
        db.query(PuntajeJuego)
        .filter(PuntajeJuego.user_id == user.id)
        .order_by(
            PuntajeJuego.puntaje.desc(),
            PuntajeJuego.tiempo_segundos.asc(),
            PuntajeJuego.creado_en.desc(),
        )
        .all()
    )

    resumen: dict[str, dict] = {}
    for reg in registros:
        actual = resumen.get(reg.juego_id)
        if actual is None:
            resumen[reg.juego_id] = {
                "mejor_puntaje": reg.puntaje,
                "mejor_tiempo_segundos": reg.tiempo_segundos,
                "dificultad": reg.dificultad,
                "partidas_guardadas": 1,
            }
        else:
            actual["partidas_guardadas"] += 1

    return resumen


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

    if len(registros_ordenados) > limite:
        excedentes = registros_ordenados[limite:]
        for registro in excedentes:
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