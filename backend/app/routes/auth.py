from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.auth import (
    create_access_token,
    get_current_user,
    hash_password,
    is_ephemeral_demo_enabled,
    verify_password,
)
from app.demo_store import get_demo_store
from database import get_db
from models import User

router = APIRouter()


class LoginRequest(BaseModel):
    username: str = Field(..., min_length=1)
    password: str = Field(..., min_length=1)


class RegisterRequest(BaseModel):
    username: str = Field(..., min_length=3, max_length=64)
    password: str = Field(..., min_length=6, max_length=100)
    display_name: str = Field(..., min_length=1, max_length=120)
    roll_number: Optional[str] = None
    email: Optional[str] = None


@router.post("/login")
def login(request: LoginRequest, db: Session = Depends(get_db)):
    normalized = request.username.strip().lower()
    user = get_demo_store().users.get(normalized) if is_ephemeral_demo_enabled() else None
    if user is None:
        user = db.query(User).filter(User.username == normalized).first()
    if not user or not verify_password(request.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid username or password")

    token = create_access_token(user.username, user.role)
    return {
        "token": token,
        "username": user.username,
        "display_name": user.display_name,
        "role": user.role,
        "roll_number": user.roll_number,
        "is_demo": bool(user.is_demo),
    }


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(request: RegisterRequest, db: Session = Depends(get_db)):
    normalized = request.username.strip().lower()
    if normalized in get_demo_store().users or db.query(User).filter(User.username == normalized).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Username already exists")

    user = User(
        username=normalized,
        password_hash=hash_password(request.password),
        display_name=request.display_name.strip(),
        roll_number=request.roll_number.strip() if request.roll_number else None,
        email=request.email.strip() if request.email else None,
        role="STUDENT",
        is_demo=False,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token(user.username, user.role)
    return {
        "token": token,
        "username": user.username,
        "display_name": user.display_name,
        "role": user.role,
        "roll_number": user.roll_number,
        "is_demo": bool(user.is_demo),
    }


@router.get("/me")
def me(current_user: User = Depends(get_current_user)):
    return {
        "username": current_user.username,
        "display_name": current_user.display_name,
        "role": current_user.role,
        "roll_number": current_user.roll_number,
        "is_demo": bool(current_user.is_demo),
    }
