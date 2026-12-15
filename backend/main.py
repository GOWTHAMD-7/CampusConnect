from contextlib import asynccontextmanager
import logging
import os
from pathlib import Path
from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

# Load environment variables from backend/.env if present
_env_path = Path(__file__).resolve().parent / ".env"
load_dotenv(dotenv_path=_env_path)

from app.auth import is_ephemeral_demo_enabled, seed_default_users
from app.demo_seed import ensure_demo_cohort_populated
from app.demo_store import get_demo_store
from app.routes import ai_suggestions, alerts, auth, interview, platforms, resume, segmentation, students, submissions
from database import Base, SessionLocal, engine, ensure_schema_compatibility
from scheduler import start_scheduler

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(bind=engine)
    ensure_schema_compatibility(engine)
    if is_ephemeral_demo_enabled():
        get_demo_store()
    else:
        db = SessionLocal()
        try:
            seed_default_users(db)
            if os.getenv("SEED_DEMO_DATA", "true").lower() == "true":
                ensure_demo_cohort_populated(db)
        finally:
            db.close()

    scheduler = None
    if os.getenv("ENABLE_SCHEDULER", "true").lower() == "true":
        scheduler = start_scheduler()
    try:
        yield
    finally:
        if scheduler:
            scheduler.shutdown(wait=False)


app = FastAPI(title="Online Platform Monitoring Portal API", lifespan=lifespan)

cors_origins_raw = os.getenv(
    "CORS_ALLOWED_ORIGINS",
    "http://localhost:3000,http://localhost:3001,http://localhost:5173,http://localhost:3004",
)
allowed_origins = [origin.strip().rstrip("/") for origin in cors_origins_raw.split(",") if origin.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/api/auth", tags=["Authentication"])
app.include_router(platforms.router, prefix="/api", tags=["Coding Platforms"])
app.include_router(alerts.router, prefix="/api/alerts", tags=["Alerts"])
app.include_router(students.router, prefix="/api", tags=["Students & Analytics"])
app.include_router(submissions.router, prefix="/api/submissions", tags=["Project Submissions"])
app.include_router(resume.router, prefix="/api/resume", tags=["Resume Checker Bot"])
app.include_router(interview.router, prefix="/api/interview", tags=["AI Voice Interview"])
app.include_router(ai_suggestions.router, prefix="/api/ai", tags=["AI Suggestions"])
app.include_router(segmentation.router, prefix="/api/segmentation", tags=["Student Segmentation"])


@app.get("/")
def read_root():
    return {
        "message": "Online Platform Monitoring Portal API",
        "status": "running",
        "framework": "FastAPI",
    }


@app.get("/api/health")
def health_check():
    return {
        "status": "UP",
        "service": "online-platform-monitoring-fastapi",
    }


if __name__ == "__main__":
    import uvicorn

    port = int(os.getenv("PORT", "8000"))
    uvicorn.run("main:app", host="0.0.0.0", port=port, reload=False)
