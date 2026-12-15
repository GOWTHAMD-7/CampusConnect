from typing import Optional
from fastapi import APIRouter, Depends, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.auth import get_current_user, is_ephemeral_demo, require_teacher
from app.demo_store import get_demo_store
from database import get_db
from models import ProjectSubmission, User

router = APIRouter()


class SubmissionRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    description: Optional[str] = None
    upload_method: str = Field(..., min_length=1, max_length=20)
    pdf_filename: Optional[str] = None
    ai_caption: Optional[str] = None
    ai_posting_strategy: Optional[str] = None


def _to_dto(s: ProjectSubmission) -> dict:
    return {
        "id": s.id,
        "username": s.username,
        "title": s.title,
        "description": s.description,
        "upload_method": s.upload_method,
        "pdf_filename": s.pdf_filename,
        "ai_caption": s.ai_caption,
        "ai_posting_strategy": s.ai_posting_strategy,
        "created_at": s.created_at.isoformat() if s.created_at else "",
    }


@router.post("", status_code=status.HTTP_201_CREATED)
def create_submission(
    request: SubmissionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if is_ephemeral_demo(current_user):
        return {
            "id": 0,
            "username": current_user.username,
            "title": request.title.strip(),
            "description": request.description,
            "upload_method": request.upload_method.strip(),
            "pdf_filename": request.pdf_filename,
            "ai_caption": request.ai_caption,
            "ai_posting_strategy": request.ai_posting_strategy,
            "created_at": "",
            "ephemeral": True,
        }

    submission = ProjectSubmission(
        username=current_user.username,
        title=request.title.strip(),
        description=request.description,
        upload_method=request.upload_method.strip(),
        pdf_filename=request.pdf_filename,
        ai_caption=request.ai_caption,
        ai_posting_strategy=request.ai_posting_strategy,
    )
    db.add(submission)
    db.commit()
    db.refresh(submission)
    return _to_dto(submission)


@router.get("/my")
def get_my_submissions(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if is_ephemeral_demo(current_user):
        items = get_demo_store().submissions_by_user.get(current_user.username, [])
        return [_to_dto(item) for item in items]

    items = (
        db.query(ProjectSubmission)
        .filter(ProjectSubmission.username == current_user.username)
        .order_by(ProjectSubmission.created_at.desc())
        .all()
    )
    return [_to_dto(item) for item in items]


@router.get("")
def get_all_submissions(
    current_user: User = Depends(require_teacher),
    db: Session = Depends(get_db),
):
    if is_ephemeral_demo(current_user):
        return [_to_dto(item) for item in get_demo_store().submissions]

    items = (
        db.query(ProjectSubmission)
        .join(User, User.username == ProjectSubmission.username)
        .filter(User.is_demo == bool(current_user.is_demo))
        .order_by(ProjectSubmission.created_at.desc())
        .all()
    )
    return [_to_dto(item) for item in items]
