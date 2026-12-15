from datetime import datetime, timedelta, timezone
import os
import bcrypt
import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from database import get_db
from models import User

JWT_SECRET = os.getenv("JWT_SECRET", "dev-only-change-this-secret-key-at-least-32-characters!")
JWT_ALGORITHM = "HS256"
JWT_EXPIRATION_MINUTES = int(os.getenv("JWT_EXPIRATION_MINUTES", "1440"))

bearer_scheme = HTTPBearer(auto_error=False)


def is_ephemeral_demo_enabled() -> bool:
    return os.getenv("EPHEMERAL_DEMO_MODE", "true").lower() == "true"


def is_ephemeral_demo(user: User) -> bool:
    """Return True when a seeded demo account should avoid persisting mutations."""
    return bool(user.is_demo) and is_ephemeral_demo_enabled()


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("utf-8"))
    except Exception:
        return False


def create_access_token(username: str, role: str) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": username,
        "role": role,
        "iat": now,
        "exp": now + timedelta(minutes=JWT_EXPIRATION_MINUTES),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required")

    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        username = payload.get("sub")
        if not username:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")
    except jwt.PyJWTError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token")

    if is_ephemeral_demo_enabled():
        from app.demo_store import get_demo_store

        demo_user = get_demo_store().users.get(username)
        if demo_user:
            return demo_user

    user = db.query(User).filter(User.username == username).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
    return user


def require_teacher(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role != "TEACHER":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
    return current_user


def seed_default_users(db: Session) -> None:
    teacher = db.query(User).filter(User.username == "teacher").first()
    if not teacher:
        db.add(
            User(
                username="teacher",
                password_hash=hash_password("123456"),
                display_name="Faculty Coordinator",
                roll_number=None,
                email="teacher@bitsathy.ac.in",
                role="TEACHER",
                is_demo=True,
            )
        )
    elif not teacher.is_demo:
        teacher.is_demo = True

    for i in range(1, 11):
        uname = f"student{i}"
        student = db.query(User).filter(User.username == uname).first()
        if not student:
            db.add(
                User(
                    username=uname,
                    password_hash=hash_password("123456"),
                    display_name=f"Student {i}",
                    roll_number=f"7376231CS{100 + i:03d}",
                    email=f"{uname}@bitsathy.ac.in",
                    role="STUDENT",
                    is_demo=True,
                )
            )
        elif not student.is_demo:
            student.is_demo = True
    db.commit()
