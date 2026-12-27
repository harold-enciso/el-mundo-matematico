from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from database import get_db
from dependencies.auth import require_admin
from models import User
from schemas.users_schema import CambiarRolSchema
from services.users_service import (
    cambiar_rol_usuario_service,
    eliminar_usuario_service,
    listar_usuarios_service,
)

router = APIRouter(
    prefix="/users",
    tags=["Gestión de Usuarios (Admin)"],
    dependencies=[Depends(require_admin)],
)


@router.get("", status_code=status.HTTP_200_OK)
def obtener_usuarios(db: Session = Depends(get_db)):
    return listar_usuarios_service(db)


@router.put("/{usuario_id}/role", status_code=status.HTTP_200_OK)
def cambiar_rol(
    usuario_id: int,
    datos: CambiarRolSchema,
    db: Session = Depends(get_db),
    current_admin: User = Depends(require_admin),
):
    nuevo_rol = datos.role.strip()
    return cambiar_rol_usuario_service(usuario_id, nuevo_rol, current_admin.id, db)


@router.delete("/{usuario_id}", status_code=status.HTTP_200_OK)
def eliminar_usuario(
    usuario_id: int,
    db: Session = Depends(get_db),
    current_admin: User = Depends(require_admin),
):
    return eliminar_usuario_service(usuario_id, current_admin.id, db)