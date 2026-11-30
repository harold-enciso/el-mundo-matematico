import requests
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Query
from starlette.responses import Response
import traceback

from dependencies.auth import require_admin
from services.s3_service import upload_file_to_s3, get_s3_client, get_presigned_url
from settings import WASABI_BUCKET_NAME

router = APIRouter(prefix="/files", tags=["Archivos"])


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
        folder_name = p["Prefix"].replace(prefix, "").rstrip("/")
        items.append({"name": folder_name, "is_dir": True})

    for obj in response.get("Contents", []):
        name = obj["Key"].replace(prefix, "")
        if name == "":
            continue
        items.append({"name": name, "is_dir": False, "size": obj["Size"]})

    return items


@router.get("/{file_name}")
async def file_proxy(file_name: str, folder: str = ""):
    if ".." in file_name or ".." in folder:
        raise HTTPException(status_code=400, detail="Ruta de archivo inválida")

    try:
        key = f"{folder}/{file_name}".strip("/")
        presigned_url = get_presigned_url(key)
        r = requests.get(presigned_url)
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

    except requests.exceptions.HTTPError:
        raise HTTPException(status_code=404, detail="Archivo no encontrado")
    except Exception:
        raise HTTPException(status_code=500, detail="Error interno")


@router.delete("/", dependencies=[Depends(require_admin)])
def delete_file(file_path: str = Query(...)):
    s3 = get_s3_client()
    try:
        s3.delete_object(Bucket=WASABI_BUCKET_NAME, Key=file_path)
        return {"status": "deleted", "file": file_path}
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/upload", dependencies=[Depends(require_admin)])
async def upload_file(file: UploadFile = File(...), folder: str = Form("")):
    try:
        content = await file.read()
        key = f"{folder}/{file.filename}" if folder else str(file.filename)
        upload_file_to_s3(key, content)
        return {"message": f"Archivo '{file.filename}' subido correctamente a {folder}/"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error al subir el archivo: {e}")