import os
import re
import secrets
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token
from pydantic import BaseModel, Field
from sqlalchemy import func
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


class GoogleAuthRequest(BaseModel):
    credential: str = Field(..., min_length=10)
    plan: str = Field(default="student")


def _auth_payload(user: User, token: str, **extra) -> dict:
    return {
        "token": token,
        "username": user.username,
        "display_name": user.display_name,
        "role": user.role,
        "roll_number": user.roll_number,
        "email": user.email,
        "is_demo": bool(user.is_demo),
        **extra,
    }


def _verify_google_id_token(credential: str) -> dict:
    client_id = os.getenv("GOOGLE_CLIENT_ID", "").strip()
    if not client_id:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Google Sign-In is not configured on the server",
        )
    try:
        info = google_id_token.verify_oauth2_token(
            credential, google_requests.Request(), client_id
        )
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired Google credential",
        )
    if not info.get("email_verified") or not info.get("email") or not info.get("sub"):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Verified Google email is required",
        )
    return info


def _generate_unique_username(db: Session, email: str) -> str:
    local = email.split("@", 1)[0].lower()
    base = re.sub(r"[^a-z0-9_]", "_", local).strip("_")[:48] or "student"
    reserved = get_demo_store().users
    candidate = base
    idx = 1
    while candidate in reserved or db.query(User).filter(User.username == candidate).first():
        idx += 1
        candidate = f"{base[:42]}_{idx}"
    return candidate


@router.post("/login")
def login(request: LoginRequest, db: Session = Depends(get_db)):
    normalized = request.username.strip().lower()
    user = get_demo_store().users.get(normalized) if is_ephemeral_demo_enabled() else None
    if user is None:
        user = db.query(User).filter(User.username == normalized).first()
    if not user or not verify_password(request.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid username or password")

    token = create_access_token(user.username, user.role)
    return _auth_payload(user, token)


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
    return _auth_payload(user, token)


@router.post("/google")
def google_login(request: GoogleAuthRequest, db: Session = Depends(get_db)):
    plan = request.plan.strip().lower()
    if plan not in {"student", "placement"}:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Plan must be student or placement")

    info = _verify_google_id_token(request.credential)
    google_sub = str(info["sub"])
    email = str(info["email"]).strip().lower()
    display_name = (info.get("name") or email.split("@", 1)[0]).strip()[:120]

    user = (
        db.query(User)
        .filter(User.is_demo == False, User.google_sub == google_sub)  # noqa: E712
        .first()
    )
    if user is None:
        user = (
            db.query(User)
            .filter(User.is_demo == False, func.lower(User.email) == email)  # noqa: E712
            .first()
        )
        if user and not user.google_sub:
            user.google_sub = google_sub
            db.commit()
            db.refresh(user)

    if user is None:
        user = User(
            username=_generate_unique_username(db, email),
            password_hash=hash_password(secrets.token_urlsafe(32)),
            display_name=display_name,
            email=email,
            google_sub=google_sub,
            role="STUDENT",
            is_demo=False,
        )
        db.add(user)
        db.commit()
        db.refresh(user)

    token = create_access_token(user.username, user.role)
    rolling_out_soon = plan == "placement" and user.role != "TEACHER"
    return _auth_payload(user, token, auth_plan=plan, rolling_out_soon=rolling_out_soon)


@router.get("/me")
def me(current_user: User = Depends(get_current_user)):
    return {
        "username": current_user.username,
        "display_name": current_user.display_name,
        "role": current_user.role,
        "roll_number": current_user.roll_number,
        "email": current_user.email,
        "is_demo": bool(current_user.is_demo),
    }
