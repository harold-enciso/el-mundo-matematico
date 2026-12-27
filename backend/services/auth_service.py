from datetime import datetime, timedelta, timezone
import logging
import secrets
import string

from fastapi import HTTPException
from passlib.context import CryptContext
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session

from core.security import create_access_token
from models import User
from schemas.auth_schema import LoginUser, RegisterUser
from services.email_service import (
    send_reset_password_email_service,
    send_verification_email_service,
)

logger = logging.getLogger("auth_logger")
logger.setLevel(logging.INFO)
ch = logging.StreamHandler()
ch.setLevel(logging.INFO)
formatter = logging.Formatter("%(asctime)s - %(name)s - %(levelname)s - %(message)s")
ch.setFormatter(formatter)
if not logger.handlers:
    logger.addHandler(ch)

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
TOKEN_ALPHABET = string.ascii_letters + string.digits


def _generar_codigo_temporal(longitud: int = 10) -> str:
    return "".join(secrets.choice(TOKEN_ALPHABET) for _ in range(longitud))


def _asegurar_utc(fecha: datetime | None) -> datetime | None:
    if fecha is None:
        return None
    if fecha.tzinfo is None:
        return fecha.replace(tzinfo=timezone.utc)
    return fecha


def _normalizar_email(email: str) -> str:
    return email.strip().lower()


def _preparar_usuario_registro(
    email: str,
    hashed_password: str,
    token: str,
    ahora: datetime,
    expires: datetime,
    db: Session,
) -> User:
    existing_user = db.query(User).filter(User.email == email).first()

    if not existing_user:
        nuevo_usuario = User(
            email=email,
            password_hash=hashed_password,
            verified=False,
            verification_code=token,
            verification_expires=expires,
        )
        db.add(nuevo_usuario)
        return nuevo_usuario

    logger.info("--> 1. Iniciando proceso de registro para: %s", email)
    if existing_user.verified:
        raise HTTPException(status_code=400, detail="Email ya registrado")

    expiracion_actual = _asegurar_utc(existing_user.verification_expires)
    if (
        existing_user.verification_code
        and expiracion_actual
        and expiracion_actual > ahora
    ):
        raise HTTPException(
            status_code=429,
            detail="Ya hemos enviado un correo de verificación a esta dirección recientemente. Revisa tu bandeja de entrada o intenta más tarde.",
        )

    existing_user.password_hash = hashed_password
    existing_user.verification_code = token
    existing_user.verification_expires = expires
    return existing_user


def register_user_service(data: RegisterUser, db: Session):
    email_limpio = _normalizar_email(data.email)
    token = _generar_codigo_temporal()
    ahora = datetime.now(timezone.utc)
    expires = ahora + timedelta(hours=24)
    hashed_password = pwd_context.hash(data.password)

    _preparar_usuario_registro(
        email=email_limpio,
        hashed_password=hashed_password,
        token=token,
        ahora=ahora,
        expires=expires,
        db=db,
    )

    try:
        logger.info("--> 2. Intentando enviar correo mediante email_service...")
        send_verification_email_service(email_limpio, token)
        logger.info("--> 3. Correo enviado exitosamente.")
        db.commit()
        return {"message": "Código de verificación enviado, revisa tu correo"}
    except HTTPException:
        db.rollback()
        raise
    except Exception as exc:
        logger.exception("!!! ERROR CRÍTICO EN REGISTRO !!!")
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Error al enviar el correo de verificación. Inténtalo más tarde.",
        ) from exc


def verify_email_service(token: str, db: Session):
    user = db.query(User).filter(User.verification_code == token).first()
    if not user:
        raise HTTPException(
            status_code=400,
            detail="El enlace de verificación es inválido o ya fue utilizado",
        )

    ahora = datetime.now(timezone.utc)
    expiracion = _asegurar_utc(user.verification_expires)
    if expiracion and expiracion < ahora:
        user.verification_code = None
        user.verification_expires = None
        db.commit()
        raise HTTPException(
            status_code=400,
            detail="El enlace de verificación ha expirado.",
        )

    user.verified = True
    user.verification_code = None
    user.verification_expires = None

    try:
        db.commit()
        return {"message": "Correo verificado con éxito"}
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Error al activar la cuenta en la base de datos.",
        ) from exc


def login_user_service(data: LoginUser, db: Session):
    email_limpio = _normalizar_email(data.email)
    user = db.query(User).filter(User.email == email_limpio).first()
    msg_error = "Credenciales inválidas"
    if not user or not pwd_context.verify(data.password, user.password_hash):
        raise HTTPException(status_code=401, detail=msg_error)
    if not user.verified:
        raise HTTPException(status_code=403, detail="Cuenta no verificada")

    user.last_login = datetime.now(timezone.utc)
    db.commit()
    db.refresh(user)

    token = create_access_token({"sub": user.email})
    return {
        "token": token,
        "id": user.id,
        "email": user.email,
        "username": user.username,
        "role": user.role,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "birth_date": user.birth_date,
        "country": user.country,
        "verified": user.verified,
    }


def update_user_service(db: Session, user: User, data: dict):
    for field, value in data.items():
        setattr(user, field, value)

    try:
        db.commit()
        db.refresh(user)
        return user
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="El nombre de usuario o dato único ya está en uso.",
        ) from exc
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Error al actualizar el perfil en la base de datos.",
        ) from exc


def forgot_password_service(email: str, db: Session):
    email_limpio = _normalizar_email(email)
    user = db.query(User).filter(User.email == email_limpio).first()
    if user:
        ahora = datetime.now(timezone.utc)
        expiracion = _asegurar_utc(user.recovery_expires)
        if expiracion and expiracion > ahora:
            raise HTTPException(
                status_code=429,
                detail="Ya hemos enviado un enlace de recuperación recientemente. Por favor revisa tu bandeja o espera a que expire.",
            )
        token = _generar_codigo_temporal()
        user.recovery_code = token
        user.recovery_expires = ahora + timedelta(minutes=15)

        try:
            send_reset_password_email_service(str(user.email), token)
            db.commit()
        except Exception:
            logger.exception("Error enviando correo de recuperación a %s", email_limpio)
            db.rollback()
    return {
        "message": "Si el correo está registrado, recibirás un enlace de recuperación de contraseña"
    }


def reset_password_service(token: str, new_password: str, db: Session):
    user = db.query(User).filter(User.recovery_code == token).first()
    if not user:
        raise HTTPException(
            status_code=400,
            detail="El enlace de recuperación es inválido o ya fue utilizado",
        )

    ahora = datetime.now(timezone.utc)
    expiracion = _asegurar_utc(user.recovery_expires)

    if expiracion and expiracion < ahora:
        user.recovery_code = None
        user.recovery_expires = None
        db.commit()
        raise HTTPException(
            status_code=400,
            detail="El enlace de recuperación ha expirado.",
        )

    user.password_hash = pwd_context.hash(new_password)
    user.recovery_code = None
    user.recovery_expires = None

    try:
        db.commit()
        return {"message": "Contraseña actualizada con éxito"}
    except SQLAlchemyError as exc:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Error al cambiar la contraseña en la base de datos.",
        ) from exc