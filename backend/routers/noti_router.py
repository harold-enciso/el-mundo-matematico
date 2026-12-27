from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from database import get_db
from dependencies.auth import get_current_user, require_admin
from models import User
from schemas.noti_schema import NotificationCreate, NotificationResponse
from services.noti_service import (
    create_notification_service,
    delete_notification_service,
    get_notification_service,
)

router = APIRouter(prefix="/noti", tags=["Notifications"])


@router.post(
    "/create",
    response_model=NotificationResponse,
    dependencies=[Depends(require_admin)],
)
def create_notifications(data: NotificationCreate, db: Session = Depends(get_db)):
    return create_notification_service(data, db)


@router.get("/me")
def my_notifications(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return get_notification_service(db, current_user)


@router.delete("/delete/{noti_id}", status_code=204)
def delete_notification(
    noti_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    delete_notification_service(noti_id, current_user.id, db)