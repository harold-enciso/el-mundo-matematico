from sqlalchemy.orm import Session
from fastapi import HTTPException, status
from models import User


def _serializar_usuario_admin(u: User) -> dict:
    return {
        "id": u.id,
        "email": u.email,
        "username": u.username,
        "role": u.role,
        "verified": u.verified,
        "first_name": u.first_name,
        "last_name": u.last_name,
        "country": u.country,
        "last_login": u.last_login,
        "created_at": u.created_at,
    }


def listar_usuarios_service(db: Session):
    usuarios = db.query(User).order_by(User.created_at.desc()).all()
    return [_serializar_usuario_admin(u) for u in usuarios]


def cambiar_rol_usuario_service(usuario_id: int, nuevo_rol: str, admin_actual_id: int, db: Session):
    if usuario_id == admin_actual_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No puedes cambiar tu propio rol de administrador",
        )

    if nuevo_rol not in ("user", "admin"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Rol no válido",
        )

    usuario = db.query(User).filter(User.id == usuario_id).first()
    if not usuario:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Usuario no encontrado",
        )

    usuario.role = nuevo_rol
    db.commit()
    db.refresh(usuario)
    return _serializar_usuario_admin(usuario)


def eliminar_usuario_service(usuario_id: int, admin_actual_id: int, db: Session):
    if usuario_id == admin_actual_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No puedes eliminar tu propia cuenta desde el panel",
        )

    usuario = db.query(User).filter(User.id == usuario_id).first()
    if not usuario:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Usuario no encontrado",
        )

    db.delete(usuario)
    db.commit()
    return {"message": "Usuario eliminado correctamente"}