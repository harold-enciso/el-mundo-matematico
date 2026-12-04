from datetime import date, datetime
from pydantic import BaseModel, ConfigDict, Field


class ChecklistItemSchema(BaseModel):
    id: str = Field(..., min_length=1, max_length=60)
    texto: str = Field(..., min_length=1, max_length=200)
    completado: bool = False


class ColumnaCrear(BaseModel):
    titulo: str = Field(..., min_length=1, max_length=80)
    color: str = Field(default="#a855f7", max_length=20)


class ColumnaActualizar(BaseModel):
    titulo: str | None = Field(default=None, min_length=1, max_length=80)
    color: str | None = Field(default=None, max_length=20)


class ColumnaMover(BaseModel):
    posicion: float


class ColumnaOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    titulo: str
    color: str
    posicion: float
    creado_en: datetime


class TarjetaCrear(BaseModel):
    columna_id: int
    titulo: str = Field(..., min_length=1, max_length=150)
    descripcion: str | None = Field(default=None, max_length=2000)
    etiqueta: str | None = Field(default=None, max_length=40)
    color_etiqueta: str = Field(default="#a855f7", max_length=20)
    fecha_limite: date | None = None
    checklist: list[ChecklistItemSchema] = Field(default_factory=list, max_length=30)


class TarjetaActualizar(BaseModel):
    titulo: str | None = Field(default=None, min_length=1, max_length=150)
    descripcion: str | None = Field(default=None, max_length=2000)
    etiqueta: str | None = Field(default=None, max_length=40)
    color_etiqueta: str | None = Field(default=None, max_length=20)
    fecha_limite: date | None = None
    limpiar_fecha_limite: bool = False
    checklist: list[ChecklistItemSchema] | None = Field(default=None, max_length=30)


class TarjetaMover(BaseModel):
    columna_id: int
    posicion: float


class TarjetaOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    columna_id: int
    titulo: str
    descripcion: str | None
    etiqueta: str | None
    color_etiqueta: str
    fecha_limite: date | None
    checklist: list[ChecklistItemSchema]
    posicion: float
    creado_en: datetime
    actualizado_en: datetime


class LimitesKanbanOut(BaseModel):
    ilimitado: bool
    max_columnas: int | None
    max_tarjetas: int | None
    columnas_actuales: int
    tarjetas_actuales: int


class TableroKanbanOut(BaseModel):
    columnas: list[ColumnaOut]
    tarjetas: list[TarjetaOut]
    limites: LimitesKanbanOut