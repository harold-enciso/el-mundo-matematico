from pydantic import BaseModel, Field


class DocumentoLegalUpdateSchema(BaseModel):
    titulo: str = Field(..., min_length=1, max_length=150)
    contenido: str = Field(..., min_length=1)


class DocumentoLegalItemSchema(BaseModel):
    clave: str
    titulo: str
    mes_anio: str
    actualizado_por_nombre: str | None = None

    class Config:
        from_attributes = True


class DocumentoLegalResponseSchema(BaseModel):
    clave: str
    titulo: str
    contenido: str
    mes_anio: str
    actualizado_por: int | None = None
    actualizado_por_nombre: str | None = None

    class Config:
        from_attributes = True