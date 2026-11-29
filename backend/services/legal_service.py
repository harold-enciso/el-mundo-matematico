from datetime import datetime, timezone
from fastapi import HTTPException, status
from sqlalchemy.orm import Session
from models import DocumentoLegal, User

MESES_ES = {
    1: "Enero",
    2: "Febrero",
    3: "Marzo",
    4: "Abril",
    5: "Mayo",
    6: "Junio",
    7: "Julio",
    8: "Agosto",
    9: "Septiembre",
    10: "Octubre",
    11: "Noviembre",
    12: "Diciembre",
}


def _formatear_mes_anio(fecha: datetime | None) -> str:
    ref = fecha or datetime.now(timezone.utc)
    return f"{MESES_ES[ref.month]} de {ref.year}"


def _obtener_nombre_usuario(db: Session, user_id: int | None) -> str | None:
    if not user_id:
        return None
    usuario = db.query(User).filter(User.id == user_id).first()
    if not usuario:
        return None
    return usuario.username or usuario.email


def _serializar_documento(doc: DocumentoLegal, db: Session) -> dict:
    return {
        "clave": doc.clave,
        "titulo": doc.titulo,
        "contenido": doc.contenido,
        "mes_anio": _formatear_mes_anio(doc.actualizado_en),
        "actualizado_por": doc.actualizado_por,
        "actualizado_por_nombre": _obtener_nombre_usuario(db, doc.actualizado_por),
    }


def listar_documentos_legales_service(db: Session) -> list[dict]:
    docs = db.query(DocumentoLegal).order_by(DocumentoLegal.clave.asc()).all()
    return [
        {
            "clave": doc.clave,
            "titulo": doc.titulo,
            "mes_anio": _formatear_mes_anio(doc.actualizado_en),
            "actualizado_por_nombre": _obtener_nombre_usuario(db, doc.actualizado_por),
        }
        for doc in docs
    ]


def obtener_documento_legal_service(clave: str, db: Session) -> dict:
    clave_limpia = (clave or "").strip().lower()
    doc = db.query(DocumentoLegal).filter(DocumentoLegal.clave == clave_limpia).first()
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Documento legal no encontrado",
        )
    return _serializar_documento(doc, db)


def guardar_documento_legal_service(
    clave: str,
    datos: dict,
    db: Session,
    usuario_id: int | None = None,
) -> dict:
    clave_limpia = (clave or "").strip().lower()
    titulo = (datos.get("titulo") or "").strip()
    contenido = (datos.get("contenido") or "").strip()

    if not clave_limpia or not titulo or not contenido:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="La clave, el título y el contenido son obligatorios",
        )

    ahora = datetime.now(timezone.utc)
    doc = db.query(DocumentoLegal).filter(DocumentoLegal.clave == clave_limpia).first()

    if doc:
        doc.titulo = titulo
        doc.contenido = contenido
        doc.actualizado_por = usuario_id
        doc.actualizado_en = ahora
    else:
        doc = DocumentoLegal(
            clave=clave_limpia,
            titulo=titulo,
            contenido=contenido,
            actualizado_por=usuario_id,
            actualizado_en=ahora,
        )
        db.add(doc)

    db.commit()
    db.refresh(doc)
    return _serializar_documento(doc, db)