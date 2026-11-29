from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session
from database import get_db
from dependencies.auth import require_admin
from models import User
from schemas.legal_schema import (
    DocumentoLegalItemSchema,
    DocumentoLegalUpdateSchema,
    DocumentoLegalResponseSchema,
)
from services.legal_service import (
    listar_documentos_legales_service,
    obtener_documento_legal_service,
    guardar_documento_legal_service,
)

router = APIRouter(prefix="/legal", tags=["Legal"])


@router.get(
    "/listar",
    response_model=list[DocumentoLegalItemSchema],
    status_code=status.HTTP_200_OK,
)
def listar_documentos_legales(db: Session = Depends(get_db)):
    return listar_documentos_legales_service(db)


@router.get(
    "/{clave}",
    response_model=DocumentoLegalResponseSchema,
    status_code=status.HTTP_200_OK,
)
def obtener_documento_legal(clave: str, db: Session = Depends(get_db)):
    return obtener_documento_legal_service(clave, db)


@router.put(
    "/{clave}",
    response_model=DocumentoLegalResponseSchema,
    status_code=status.HTTP_200_OK,
)
def guardar_documento_legal(
    clave: str,
    datos: DocumentoLegalUpdateSchema,
    db: Session = Depends(get_db),
    admin_user: User = Depends(require_admin),
):
    return guardar_documento_legal_service(
        clave=clave,
        datos=datos.model_dump(),
        db=db,
        usuario_id=admin_user.id,
    )