"""Populate full realistic mock data for students 1-10 across all platforms, resumes, interviews, and alerts."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

from app.auth import seed_default_users
from app.demo_seed import ensure_demo_cohort_populated
from database import Base, SessionLocal, engine, ensure_schema_compatibility
from models import (
    Alert,
    CodeforcesProfile,
    GitHubProfile,
    HackerRankProfile,
    LeetCodeProfile,
    MockInterview,
    ProjectSubmission,
    StudentResume,
)

Base.metadata.create_all(bind=engine)
ensure_schema_compatibility(engine)


def reset_and_populate() -> None:
    db = SessionLocal()
    try:
        seed_default_users(db)
        demo_usernames = [f"student{i}" for i in range(1, 11)]
        for model in (
            LeetCodeProfile,
            GitHubProfile,
            HackerRankProfile,
            CodeforcesProfile,
            StudentResume,
            MockInterview,
            Alert,
            ProjectSubmission,
        ):
            db.query(model).filter(model.username.in_(demo_usernames)).delete(synchronize_session=False)
        db.commit()

        ensure_demo_cohort_populated(db, force=True)
        print("Seeded realistic demo data for student1..student10 (platforms, resumes, interviews, alerts).")
    finally:
        db.close()


if __name__ == "__main__":
    reset_and_populate()
