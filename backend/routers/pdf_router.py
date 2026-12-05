import logging
import httpx
from fastapi import APIRouter, HTTPException
from starlette.responses import Response
from services.s3_service import get_presigned_url

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/pdf", tags=["PDF"])


def _es_nombre_pdf_valido(file_name: str) -> bool:
    return bool(file_name) and ".." not in file_name and "/" not in file_name and "\\" not in file_name


@router.get("/{file_name}")
async def pdf_proxy(file_name: str):
    if not _es_nombre_pdf_valido(file_name):
        raise HTTPException(status_code=400, detail="Nombre de archivo inválido")

    try:
        presigned_url = get_presigned_url(file_name)

        async with httpx.AsyncClient() as client:
            r = await client.get(presigned_url)
            r.raise_for_status()

        pdf_content = r.content
        return Response(
            content=pdf_content,
            media_type="application/pdf",
            headers={
                "Content-Disposition": f'inline; filename="{file_name}"',
                "Access-Control-Allow-Origin": "*",
                "Content-Length": str(len(pdf_content)),
            },
        )

    except httpx.HTTPStatusError as exc:
        if exc.response.status_code == 404:
            raise HTTPException(
                status_code=404,
                detail=f"Archivo '{file_name}' no encontrado en Wasabi (Error 404).",
            ) from exc
        raise HTTPException(
            status_code=502,
            detail=f"Error al acceder a Wasabi: {exc.response.status_code}",
        ) from exc

    except httpx.HTTPError as exc:
        logger.exception("Error de conexión al obtener PDF desde Wasabi")
        raise HTTPException(
            status_code=502,
            detail="Error de conexión con el servicio de almacenamiento.",
        ) from exc

    except Exception as exc:
        logger.exception("Error interno en pdf_proxy")
        raise HTTPException(
            status_code=500,
            detail="Error de configuración interna del servidor.",
        ) from exc