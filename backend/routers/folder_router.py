from fastapi import APIRouter, Depends
from dependencies.auth import require_admin
from services.s3_service import get_s3_client
from settings import WASABI_BUCKET_NAME

router = APIRouter(
    prefix="/folder",
    tags=["Folders"],
    dependencies=[Depends(require_admin)],
)


@router.post("/create")
def create_folder(folder: str):
    s3 = get_s3_client()
    key = folder.strip("/") + "/"
    s3.put_object(Bucket=WASABI_BUCKET_NAME, Key=key)
    return {"status": "folder_created", "folder": key}