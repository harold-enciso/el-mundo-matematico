from fastapi import APIRouter, Depends, Path, status
from sqlalchemy.orm import Session

from database import get_db
from dependencies.auth import get_current_user
from models import User
from schemas.juegos_schema import (
    HistorialPuntajesJuegoResponse,
    PuntajeJuegoCreate,
    PuntajeJuegoResponse,
)
from services.juegos_service import (
    eliminar_puntaje_usuario,
    guardar_puntaje_usuario,
    listar_puntajes_usuario,
    obtener_dashboard_juegos_usuario,
    obtener_limite_slots,
    obtener_resumen_juegos_usuario,
)

router = APIRouter(prefix="/juegos", tags=["Juegos"])


@router.get("/resumen")
def obtener_resumen_mis_juegos(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return {"resumen": obtener_resumen_juegos_usuario(db, current_user)}


@router.get("/dashboard")
def obtener_dashboard_mis_juegos(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return obtener_dashboard_juegos_usuario(db, current_user)


@router.get("/puntajes/{juego_id}", response_model=HistorialPuntajesJuegoResponse)
def obtener_mis_puntajes(
    juego_id: str = Path(..., min_length=2, max_length=40, pattern=r"^[a-z0-9-]+$"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    juego_normalizado = juego_id.strip().lower()
    puntajes = listar_puntajes_usuario(db, current_user, juego_normalizado)
    return HistorialPuntajesJuegoResponse(
        juego_id=juego_normalizado,
        limite_slots=obtener_limite_slots(current_user),
        puntajes=[PuntajeJuegoResponse.model_validate(p) for p in puntajes],
    )


@router.post(
    "/puntajes",
    response_model=HistorialPuntajesJuegoResponse,
    status_code=status.HTTP_201_CREATED,
)
def registrar_puntaje(
    payload: PuntajeJuegoCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    puntajes = guardar_puntaje_usuario(db, current_user, payload)
    return HistorialPuntajesJuegoResponse(
        juego_id=payload.juego_id.strip().lower(),
        limite_slots=obtener_limite_slots(current_user),
        puntajes=[PuntajeJuegoResponse.model_validate(p) for p in puntajes],
    )


@router.delete("/puntajes/{puntaje_id}", status_code=status.HTTP_204_NO_CONTENT)
def borrar_puntaje(
    puntaje_id: int = Path(..., ge=1),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    eliminar_puntaje_usuario(db, current_user, puntaje_id)