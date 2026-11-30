from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session
from database import get_db
from dependencies.auth import get_current_user
from models import User
from schemas.progreso_schema import (
    ProgresoTemaEstadoResponse,
    ProgresoCursoDetalleResponse,
    DashboardProgresoResponse,
)
from services.progreso_service import (
    registrar_visita_tema_service,
    alternar_completado_tema_service,
    obtener_progreso_curso_service,
    obtener_resumen_dashboard_service,
)

router = APIRouter(prefix="/progreso", tags=["Progreso Estudiante"])


@router.post(
    "/visitar/{curso_id}/{tema_id}",
    response_model=ProgresoTemaEstadoResponse,
    status_code=status.HTTP_200_OK,
)
def registrar_visita_tema(
    curso_id: str,
    tema_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return registrar_visita_tema_service(current_user.id, curso_id, tema_id, db)


@router.post(
    "/completar/{curso_id}/{tema_id}",
    response_model=ProgresoTemaEstadoResponse,
    status_code=status.HTTP_200_OK,
)
def alternar_completado_tema(
    curso_id: str,
    tema_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return alternar_completado_tema_service(current_user.id, curso_id, tema_id, db)


@router.get(
    "/curso/{curso_id}",
    response_model=ProgresoCursoDetalleResponse,
    status_code=status.HTTP_200_OK,
)
def obtener_progreso_curso(
    curso_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return obtener_progreso_curso_service(current_user.id, curso_id, db)


@router.get(
    "/resumen",
    response_model=DashboardProgresoResponse,
    status_code=status.HTTP_200_OK,
)
def obtener_resumen_dashboard(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return obtener_resumen_dashboard_service(current_user.id, db)