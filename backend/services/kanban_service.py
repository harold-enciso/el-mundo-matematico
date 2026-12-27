import math
import re
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from models import KanbanColumna, KanbanTarjeta, User
from schemas.kanban_schema import (
    ChecklistItemSchema,
    ColumnaActualizar,
    ColumnaCrear,
    ColumnaMover,
    ColumnaOut,
    LimitesKanbanOut,
    TableroKanbanOut,
    TarjetaActualizar,
    TarjetaCrear,
    TarjetaMover,
    TarjetaOut,
)

LIMITE_COLUMNAS_USUARIO = 3
LIMITE_TARJETAS_USUARIO = 12
PASO_POSICION = 1024.0
UMBRAL_RENUMERACION = 0.001
REGEX_COLOR_HEX = re.compile(r"^#[0-9a-fA-F]{6}$")

COLUMNAS_INICIALES = (
    ("Por estudiar", "#a855f7"),
    ("En práctica", "#38bdf8"),
    ("Dominado", "#22c55e"),
)


def _sanitizar_color(color: str | None, respaldo: str = "#a855f7") -> str:
    if not color:
        return respaldo
    limpio = color.strip()
    return limpio if REGEX_COLOR_HEX.match(limpio) else respaldo


def _es_posicion_valida(posicion: float) -> bool:
    return math.isfinite(posicion) and posicion > 0


def _sanitizar_checklist(items: list[ChecklistItemSchema] | None) -> list[dict[str, Any]]:
    if not items:
        return []
    resultado: list[dict[str, Any]] = []
    for item in items:
        texto_limpio = item.texto.strip()
        if not texto_limpio:
            continue
        resultado.append(
            {
                "id": item.id.strip(),
                "texto": texto_limpio,
                "completado": bool(item.completado),
            }
        )
    return resultado


def _es_admin(usuario: User) -> bool:
    return (usuario.role or "").strip().lower() == "admin"


def _obtener_limites_usuario(db: Session, usuario: User) -> LimitesKanbanOut:
    columnas_actuales = (
        db.query(func.count(KanbanColumna.id))
        .filter(KanbanColumna.user_id == usuario.id)
        .scalar()
        or 0
    )
    tarjetas_actuales = (
        db.query(func.count(KanbanTarjeta.id))
        .filter(KanbanTarjeta.user_id == usuario.id)
        .scalar()
        or 0
    )

    if _es_admin(usuario):
        return LimitesKanbanOut(
            ilimitado=True,
            max_columnas=None,
            max_tarjetas=None,
            columnas_actuales=columnas_actuales,
            tarjetas_actuales=tarjetas_actuales,
        )

    return LimitesKanbanOut(
        ilimitado=False,
        max_columnas=LIMITE_COLUMNAS_USUARIO,
        max_tarjetas=LIMITE_TARJETAS_USUARIO,
        columnas_actuales=columnas_actuales,
        tarjetas_actuales=tarjetas_actuales,
    )


def _asegurar_columnas_iniciales(db: Session, user_id: int) -> None:
    total = (
        db.query(func.count(KanbanColumna.id))
        .filter(KanbanColumna.user_id == user_id)
        .scalar()
        or 0
    )
    if total > 0:
        return

    for idx, (titulo, color) in enumerate(COLUMNAS_INICIALES, start=1):
        db.add(
            KanbanColumna(
                user_id=user_id,
                titulo=titulo,
                color=color,
                posicion=idx * PASO_POSICION,
            )
        )
    db.commit()


def _obtener_columna_usuario(db: Session, user_id: int, columna_id: int) -> KanbanColumna:
    columna = (
        db.query(KanbanColumna)
        .filter(KanbanColumna.id == columna_id, KanbanColumna.user_id == user_id)
        .first()
    )
    if not columna:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="La lista solicitada no existe.",
        )
    return columna


def _obtener_tarjeta_usuario(db: Session, user_id: int, tarjeta_id: int) -> KanbanTarjeta:
    tarjeta = (
        db.query(KanbanTarjeta)
        .filter(KanbanTarjeta.id == tarjeta_id, KanbanTarjeta.user_id == user_id)
        .first()
    )
    if not tarjeta:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="La tarjeta solicitada no existe.",
        )
    return tarjeta


def _renumerar_columnas_si_necesario(db: Session, user_id: int) -> None:
    columnas = (
        db.query(KanbanColumna)
        .filter(KanbanColumna.user_id == user_id)
        .order_by(KanbanColumna.posicion.asc(), KanbanColumna.id.asc())
        .all()
    )
    requiere_renumerar = any(
        abs(columnas[i].posicion - columnas[i - 1].posicion) < UMBRAL_RENUMERACION
        for i in range(1, len(columnas))
    )
    if not requiere_renumerar:
        return

    for idx, col in enumerate(columnas, start=1):
        col.posicion = idx * PASO_POSICION


def _renumerar_tarjetas_columna_si_necesario(db: Session, columna_id: int) -> None:
    tarjetas = (
        db.query(KanbanTarjeta)
        .filter(KanbanTarjeta.columna_id == columna_id)
        .order_by(KanbanTarjeta.posicion.asc(), KanbanTarjeta.id.asc())
        .all()
    )
    requiere_renumerar = any(
        abs(tarjetas[i].posicion - tarjetas[i - 1].posicion) < UMBRAL_RENUMERACION
        for i in range(1, len(tarjetas))
    )
    if not requiere_renumerar:
        return

    for idx, tarjeta in enumerate(tarjetas, start=1):
        tarjeta.posicion = idx * PASO_POSICION


def obtener_tablero(db: Session, usuario: User) -> TableroKanbanOut:
    _asegurar_columnas_iniciales(db, usuario.id)

    columnas_db = (
        db.query(KanbanColumna)
        .filter(KanbanColumna.user_id == usuario.id)
        .order_by(KanbanColumna.posicion.asc(), KanbanColumna.id.asc())
        .all()
    )
    tarjetas_db = (
        db.query(KanbanTarjeta)
        .filter(KanbanTarjeta.user_id == usuario.id)
        .order_by(KanbanTarjeta.posicion.asc(), KanbanTarjeta.id.asc())
        .all()
    )
    limites = _obtener_limites_usuario(db, usuario)

    return TableroKanbanOut(
        columnas=[ColumnaOut.model_validate(c) for c in columnas_db],
        tarjetas=[TarjetaOut.model_validate(t) for t in tarjetas_db],
        limites=limites,
    )


def crear_columna(db: Session, usuario: User, datos: ColumnaCrear) -> KanbanColumna:
    limites = _obtener_limites_usuario(db, usuario)
    if (
        not limites.ilimitado
        and limites.max_columnas is not None
        and limites.columnas_actuales >= limites.max_columnas
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Actualmente tienes un límite de {limites.max_columnas} listas en tu tablero.",
        )

    titulo_limpio = datos.titulo.strip()
    if not titulo_limpio:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El nombre de la lista no puede estar vacío.",
        )

    max_pos = (
        db.query(func.max(KanbanColumna.posicion))
        .filter(KanbanColumna.user_id == usuario.id)
        .scalar()
        or 0.0
    )

    nueva_columna = KanbanColumna(
        user_id=usuario.id,
        titulo=titulo_limpio,
        color=_sanitizar_color(datos.color),
        posicion=float(max_pos) + PASO_POSICION,
    )
    db.add(nueva_columna)
    db.commit()
    db.refresh(nueva_columna)
    return nueva_columna


def actualizar_columna(
    db: Session, usuario: User, columna_id: int, datos: ColumnaActualizar
) -> KanbanColumna:
    columna = _obtener_columna_usuario(db, usuario.id, columna_id)

    if datos.titulo is not None:
        titulo_limpio = datos.titulo.strip()
        if not titulo_limpio:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="El nombre de la lista no puede estar vacío.",
            )
        columna.titulo = titulo_limpio

    if datos.color is not None:
        columna.color = _sanitizar_color(datos.color, columna.color)

    db.commit()
    db.refresh(columna)
    return columna


def mover_columna(
    db: Session, usuario: User, columna_id: int, datos: ColumnaMover
) -> KanbanColumna:
    if not _es_posicion_valida(datos.posicion):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="La posición de destino de la lista no es válida.",
        )

    columna = _obtener_columna_usuario(db, usuario.id, columna_id)
    columna.posicion = float(datos.posicion)
    db.flush()

    _renumerar_columnas_si_necesario(db, usuario.id)
    db.commit()
    db.refresh(columna)
    return columna


def eliminar_columna(db: Session, usuario: User, columna_id: int) -> None:
    columna = _obtener_columna_usuario(db, usuario.id, columna_id)
    db.delete(columna)
    db.commit()


def crear_tarjeta(db: Session, usuario: User, datos: TarjetaCrear) -> KanbanTarjeta:
    limites = _obtener_limites_usuario(db, usuario)
    if (
        not limites.ilimitado
        and limites.max_tarjetas is not None
        and limites.tarjetas_actuales >= limites.max_tarjetas
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Actualmente tienes un límite de {limites.max_tarjetas} tarjetas activas en tu tablero.",
        )

    _obtener_columna_usuario(db, usuario.id, datos.columna_id)

    titulo_limpio = datos.titulo.strip()
    if not titulo_limpio:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El título de la tarjeta no puede estar vacío.",
        )

    max_pos = (
        db.query(func.max(KanbanTarjeta.posicion))
        .filter(KanbanTarjeta.columna_id == datos.columna_id)
        .scalar()
        or 0.0
    )

    descripcion_limpia = datos.descripcion.strip() if datos.descripcion else None
    etiqueta_limpia = datos.etiqueta.strip() if datos.etiqueta else None

    nueva_tarjeta = KanbanTarjeta(
        columna_id=datos.columna_id,
        user_id=usuario.id,
        titulo=titulo_limpio,
        descripcion=descripcion_limpia or None,
        etiqueta=etiqueta_limpia or None,
        color_etiqueta=_sanitizar_color(datos.color_etiqueta),
        fecha_limite=datos.fecha_limite,
        checklist=_sanitizar_checklist(datos.checklist),
        posicion=float(max_pos) + PASO_POSICION,
    )
    db.add(nueva_tarjeta)
    db.commit()
    db.refresh(nueva_tarjeta)
    return nueva_tarjeta


def actualizar_tarjeta(
    db: Session, usuario: User, tarjeta_id: int, datos: TarjetaActualizar
) -> KanbanTarjeta:
    tarjeta = _obtener_tarjeta_usuario(db, usuario.id, tarjeta_id)

    if datos.titulo is not None:
        titulo_limpio = datos.titulo.strip()
        if not titulo_limpio:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="El título de la tarjeta no puede estar vacío.",
            )
        tarjeta.titulo = titulo_limpio

    if datos.descripcion is not None:
        tarjeta.descripcion = datos.descripcion.strip() or None

    if datos.etiqueta is not None:
        tarjeta.etiqueta = datos.etiqueta.strip() or None

    if datos.color_etiqueta is not None:
        tarjeta.color_etiqueta = _sanitizar_color(
            datos.color_etiqueta, tarjeta.color_etiqueta
        )

    if datos.limpiar_fecha_limite:
        tarjeta.fecha_limite = None
    elif datos.fecha_limite is not None:
        tarjeta.fecha_limite = datos.fecha_limite

    if datos.checklist is not None:
        tarjeta.checklist = _sanitizar_checklist(datos.checklist)

    db.commit()
    db.refresh(tarjeta)
    return tarjeta


def mover_tarjeta(
    db: Session, usuario: User, tarjeta_id: int, datos: TarjetaMover
) -> KanbanTarjeta:
    if not _es_posicion_valida(datos.posicion):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="La posición de destino no es válida.",
        )

    tarjeta = _obtener_tarjeta_usuario(db, usuario.id, tarjeta_id)
    _obtener_columna_usuario(db, usuario.id, datos.columna_id)

    tarjeta.columna_id = datos.columna_id
    tarjeta.posicion = float(datos.posicion)
    db.flush()

    _renumerar_tarjetas_columna_si_necesario(db, datos.columna_id)
    db.commit()
    db.refresh(tarjeta)
    return tarjeta


def eliminar_tarjeta(db: Session, usuario: User, tarjeta_id: int) -> None:
    tarjeta = _obtener_tarjeta_usuario(db, usuario.id, tarjeta_id)
    db.delete(tarjeta)
    db.commit()