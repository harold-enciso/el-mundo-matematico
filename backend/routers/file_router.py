import logging
import httpx
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Query
from starlette.responses import Response

from dependencies.auth import require_admin
from services.s3_service import upload_file_to_s3, get_s3_client, get_presigned_url
from settings import WASABI_BUCKET_NAME

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/files", tags=["Archivos"])


def _validar_segmento_ruta(valor: str) -> bool:
    return ".." not in valor and "\\" not in valor


@router.get("/", dependencies=[Depends(require_admin)])
def list_files(folder: str = ""):
    s3 = get_s3_client()
    prefix = folder.strip("/") + "/" if folder else ""

    response = s3.list_objects_v2(
        Bucket=WASABI_BUCKET_NAME,
        Prefix=prefix,
        Delimiter="/",
    )

    items = []

    for p in response.get("CommonPrefixes", []):
        folder_name = p["Prefix"].removeprefix(prefix).rstrip("/")
        items.append({"name": folder_name, "is_dir": True})

    for obj in response.get("Contents", []):
        name = obj["Key"].removeprefix(prefix)
        if name == "":
            continue
        items.append({"name": name, "is_dir": False, "size": obj["Size"]})

    return items


@router.get("/{file_name}")
async def file_proxy(file_name: str, folder: str = ""):
    if not _validar_segmento_ruta(file_name) or not _validar_segmento_ruta(folder):
        raise HTTPException(status_code=400, detail="Ruta de archivo inválida")

    try:
        key = f"{folder}/{file_name}".strip("/")
        presigned_url = get_presigned_url(key)

        async with httpx.AsyncClient() as client:
            r = await client.get(presigned_url)
            r.raise_for_status()

        content_type = r.headers.get("Content-Type", "application/octet-stream")

        return Response(
            content=r.content,
            media_type=content_type,
            headers={
                "Content-Disposition": f'inline; filename="{file_name}"',
                "Access-Control-Allow-Origin": "*",
                "Content-Length": str(len(r.content)),
            },
        )

    except httpx.HTTPStatusError as exc:
        raise HTTPException(
            status_code=404, detail="Archivo no encontrado"
        ) from exc
    except httpx.HTTPError as exc:
        logger.exception("Error de red al obtener archivo desde S3")
        raise HTTPException(
            status_code=502, detail="Error de conexión con el almacenamiento"
        ) from exc
    except Exception as exc:
        logger.exception("Error interno en file_proxy")
        raise HTTPException(status_code=500, detail="Error interno") from exc


@router.delete("/", dependencies=[Depends(require_admin)])
def delete_file(file_path: str = Query(...)):
    s3 = get_s3_client()
    try:
        s3.delete_object(Bucket=WASABI_BUCKET_NAME, Key=file_path)
        return {"status": "deleted", "file": file_path}
    except Exception as exc:
        logger.exception("Error al eliminar archivo de S3")
        raise HTTPException(
            status_code=500, detail="Error al eliminar el archivo"
        ) from exc


@router.post("/upload", dependencies=[Depends(require_admin)])
async def upload_file(file: UploadFile = File(...), folder: str = Form("")):
    if not file.filename or not _validar_segmento_ruta(file.filename) or not _validar_segmento_ruta(folder):
        raise HTTPException(status_code=400, detail="Nombre o carpeta de archivo inválido")

    try:
        content = await file.read()
        carpeta_limpia = folder.strip("/")
        key = f"{carpeta_limpia}/{file.filename}" if carpeta_limpia else str(file.filename)
        upload_file_to_s3(key, content)
        return {"message": f"Archivo '{file.filename}' subido correctamente a {carpeta_limpia}/"}
    except Exception as exc:
        logger.exception("Error al subir archivo a S3")
        raise HTTPException(
            status_code=500, detail=f"Error al subir el archivo: {exc}"
        ) from exc