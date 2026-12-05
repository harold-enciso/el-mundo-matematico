from datetime import datetime
from typing import Any
from pydantic import BaseModel, ConfigDict, Field


class PuntajeJuegoCreate(BaseModel):
    juego_id: str = Field(..., min_length=2, max_length=40, pattern=r"^[a-z0-9-]+$")
    dificultad: str = Field(default="normal", min_length=2, max_length=20)
    puntaje: int = Field(..., ge=0, le=1_000_000)
    tiempo_segundos: int = Field(..., ge=0, le=86_400)
    errores: int = Field(default=0, ge=0, le=999)
    pistas_usadas: int = Field(default=0, ge=0, le=999)
    detalles: dict[str, Any] = Field(default_factory=dict)


class PuntajeJuegoResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    juego_id: str
    dificultad: str
    puntaje: int
    tiempo_segundos: int
    errores: int
    pistas_usadas: int
    detalles: dict[str, Any]
    creado_en: datetime


class HistorialPuntajesJuegoResponse(BaseModel):
    juego_id: str
    limite_slots: int
    puntajes: list[PuntajeJuegoResponse]