from datetime import datetime, timedelta, timezone
import os

from dotenv import load_dotenv
from jose import jwt

load_dotenv()

_raw_secret = os.getenv("JWT_SECRET_KEY", "").strip()
if not _raw_secret:
    raise ValueError("La variable de entorno JWT_SECRET_KEY no está configurada")

JWT_SECRET_KEY: str = _raw_secret
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60
RESET_TOKEN_EXPIRE_MINUTES = 15


def create_access_token(data: dict, expires_delta: timedelta | None = None):
    to_encode = data.copy()

    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(
            minutes=ACCESS_TOKEN_EXPIRE_MINUTES
        )
    to_encode.update({"exp": expire})

    return jwt.encode(to_encode, JWT_SECRET_KEY, algorithm=ALGORITHM)