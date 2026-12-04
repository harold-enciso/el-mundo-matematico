from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from database import get_db
from dependencies.auth import get_current_user
from models import User
from schemas.kanban_schema import (
    ColumnaActualizar,
    ColumnaCrear,
    ColumnaMover,
    ColumnaOut,
    TableroKanbanOut,
    TarjetaActualizar,
    TarjetaCrear,
    TarjetaMover,
    TarjetaOut,
)
from services import kanban_service

router = APIRouter(prefix="/kanban", tags=["Tablero Kanban"])


@router.get("", response_model=TableroKanbanOut)
def obtener_tablero_usuario(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return kanban_service.obtener_tablero(db, current_user)


@router.post("/columnas", response_model=ColumnaOut, status_code=status.HTTP_201_CREATED)
def crear_columna_kanban(
    datos: ColumnaCrear,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return kanban_service.crear_columna(db, current_user, datos)


@router.patch("/columnas/{columna_id}", response_model=ColumnaOut)
def actualizar_columna_kanban(
    columna_id: int,
    datos: ColumnaActualizar,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return kanban_service.actualizar_columna(db, current_user, columna_id, datos)


@router.patch("/columnas/{columna_id}/mover", response_model=ColumnaOut)
def mover_columna_kanban(
    columna_id: int,
    datos: ColumnaMover,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return kanban_service.mover_columna(db, current_user, columna_id, datos)


@router.delete("/columnas/{columna_id}", status_code=status.HTTP_204_NO_CONTENT)
def eliminar_columna_kanban(
    columna_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    kanban_service.eliminar_columna(db, current_user, columna_id)


@router.post("/tarjetas", response_model=TarjetaOut, status_code=status.HTTP_201_CREATED)
def crear_tarjeta_kanban(
    datos: TarjetaCrear,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return kanban_service.crear_tarjeta(db, current_user, datos)


@router.patch("/tarjetas/{tarjeta_id}", response_model=TarjetaOut)
def actualizar_tarjeta_kanban(
    tarjeta_id: int,
    datos: TarjetaActualizar,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return kanban_service.actualizar_tarjeta(db, current_user, tarjeta_id, datos)


@router.patch("/tarjetas/{tarjeta_id}/mover", response_model=TarjetaOut)
def mover_tarjeta_kanban(
    tarjeta_id: int,
    datos: TarjetaMover,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return kanban_service.mover_tarjeta(db, current_user, tarjeta_id, datos)


@router.delete("/tarjetas/{tarjeta_id}", status_code=status.HTTP_204_NO_CONTENT)
def eliminar_tarjeta_kanban(
    tarjeta_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    kanban_service.eliminar_tarjeta(db, current_user, tarjeta_id)