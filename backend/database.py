import os
from pathlib import Path
from dotenv import load_dotenv
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import declarative_base, sessionmaker

BACKEND_DIR = Path(__file__).resolve().parent
load_dotenv(dotenv_path=BACKEND_DIR / ".env")


def _normalize_database_url(url: str) -> str:
    if url.startswith("postgres://"):
        return "postgresql://" + url[len("postgres://"):]
    return url


RAW_DB_URL = os.getenv("DATABASE_URL", "").strip()
if RAW_DB_URL:
    DATABASE_URL = _normalize_database_url(RAW_DB_URL)
else:
    DATABASE_URL = f"sqlite:///{(BACKEND_DIR / 'online_platform_monitoring.db').as_posix()}"

connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}
engine_kwargs = {"connect_args": connect_args, "pool_pre_ping": True}
if not DATABASE_URL.startswith("sqlite"):
    engine_kwargs["pool_recycle"] = 300

engine = create_engine(DATABASE_URL, **engine_kwargs)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def ensure_schema_compatibility(target_engine=None) -> None:
    """Safely add auth columns when upgrading an existing legacy users table."""
    eng = target_engine or engine
    inspector = inspect(eng)
    if "users" not in inspector.get_table_names():
        return

    existing_cols = {col["name"] for col in inspector.get_columns("users")}
    migrations = [
        ("password_hash", "VARCHAR(255) NOT NULL DEFAULT ''"),
        ("display_name", "VARCHAR(120) NOT NULL DEFAULT 'Student'"),
        ("roll_number", "VARCHAR(32)"),
        ("email", "VARCHAR(160)"),
        ("google_sub", "VARCHAR(128)"),
        ("role", "VARCHAR(20) NOT NULL DEFAULT 'STUDENT'"),
        ("is_demo", "BOOLEAN NOT NULL DEFAULT FALSE"),
    ]
    missing = [(name, ddl) for name, ddl in migrations if name not in existing_cols]
    if not missing:
        return

    with eng.begin() as conn:
        for col_name, ddl in missing:
            conn.execute(text(f"ALTER TABLE users ADD COLUMN {col_name} {ddl}"))


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
