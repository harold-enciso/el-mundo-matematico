from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session
from database import get_db
from dependencies.auth import require_admin
from services.stats_service import obtener_resumen_analitica_service

router = APIRouter(
    prefix="/stats",
    tags=["Analítica y Métricas (Admin)"],
    dependencies=[Depends(require_admin)],
)


@router.get("/resumen", status_code=status.HTTP_200_OK)
def obtener_resumen_analitica(db: Session = Depends(get_db)):
    return obtener_resumen_analitica_service(db)