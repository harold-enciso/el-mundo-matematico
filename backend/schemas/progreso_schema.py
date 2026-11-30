from pydantic import BaseModel
from typing import Optional


class ProgresoTemaEstadoResponse(BaseModel):
    curso_id: str
    tema_id: str
    completado: bool


class ProgresoCursoDetalleResponse(BaseModel):
    curso_id: str
    temas_completados: list[str]
    temas_iniciados: list[str]


class ContinuarTemaSchema(BaseModel):
    curso_id: str
    curso_nombre: str
    curso_icono: str
    tema_id: str
    tema_slug: str
    tema_titulo: str
    progreso_curso_porcentaje: int


class ProgresoCursoResumenSchema(BaseModel):
    curso_id: str
    nombre: str
    icono_url: str
    total_temas: int
    temas_completados: int
    porcentaje: int


class DashboardProgresoResponse(BaseModel):
    total_temas_completados: int
    total_temas_plataforma: int
    cursos_iniciados: int
    cursos_completados: int
    continuar: Optional[ContinuarTemaSchema] = None
    cursos: list[ProgresoCursoResumenSchema]