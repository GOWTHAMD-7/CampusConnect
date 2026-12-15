from datetime import datetime
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.auth import is_ephemeral_demo, require_teacher
from app.demo_store import get_demo_store
from database import get_db
from models import Alert, CodeforcesProfile, GitHubProfile, HackerRankProfile, LeetCodeProfile, User

router = APIRouter(dependencies=[Depends(require_teacher)])

INACTIVE_THRESHOLD_DAYS = 7


class AlertStatusUpdate(BaseModel):
    status: str


def _days_since(dt: datetime | None, now: datetime) -> int:
    if dt is None:
        return 0
    return max(0, (now - dt).days)


def _upsert_alert(
    db: Session,
    student: User,
    alert_type: str,
    severity: str,
    days_inactive: int,
    last_activity: str,
    platforms: List[str],
) -> None:
    alert = (
        db.query(Alert)
        .filter(
            Alert.username == student.username,
            Alert.alert_type == alert_type,
            Alert.status != "resolved",
        )
        .first()
    )
    if not alert:
        alert = Alert(
            username=student.username,
            alert_type=alert_type,
            status="active",
        )
        db.add(alert)

    alert.student_name = student.display_name
    alert.roll_number = student.roll_number or student.username
    alert.severity = severity
    alert.days_inactive = days_inactive
    alert.last_activity = last_activity
    alert.platforms_affected = ", ".join(platforms)
    alert.updated_at = datetime.utcnow()


def _resolve_alert_if_open(db: Session, username: str, alert_type: str) -> int:
    alert = (
        db.query(Alert)
        .filter(
            Alert.username == username,
            Alert.alert_type == alert_type,
            Alert.status != "resolved",
        )
        .first()
    )
    if alert:
        alert.status = "resolved"
        alert.updated_at = datetime.utcnow()
        return 1
    return 0


def scan_and_generate_alerts(db: Session, is_demo: bool = False, persist: bool = True) -> dict:
    students = (
        db.query(User)
        .filter(User.role == "STUDENT", User.is_demo == is_demo)
        .order_by(User.username.asc())
        .all()
    )
    now = datetime.utcnow()
    flagged = 0
    auto_resolved = 0

    for student in students:
        lc = db.query(LeetCodeProfile).filter(LeetCodeProfile.username == student.username).first()
        gh = db.query(GitHubProfile).filter(GitHubProfile.username == student.username).first()
        hr = db.query(HackerRankProfile).filter(HackerRankProfile.username == student.username).first()
        cf = db.query(CodeforcesProfile).filter(CodeforcesProfile.username == student.username).first()

        if not lc and not gh and not hr and not cf:
            _upsert_alert(
                db,
                student,
                "No Platforms Connected",
                "medium",
                0,
                "Never connected",
                ["GitHub", "HackerRank", "LeetCode", "Codeforces"],
            )
            flagged += 1
            continue

        auto_resolved += _resolve_alert_if_open(db, student.username, "No Platforms Connected")

        stale_platforms: List[str] = []
        max_days = 0

        for label, profile in (("GitHub", gh), ("HackerRank", hr), ("LeetCode", lc), ("Codeforces", cf)):
            if profile:
                days = _days_since(profile.last_updated, now)
                if days >= INACTIVE_THRESHOLD_DAYS:
                    stale_platforms.append(label)
                    max_days = max(max_days, days)

        if stale_platforms:
            severity = "high" if max_days >= 14 else "medium"
            _upsert_alert(
                db,
                student,
                "Inactive Student",
                severity,
                max_days,
                f"{max_days} days ago",
                stale_platforms,
            )
            flagged += 1
        else:
            auto_resolved += _resolve_alert_if_open(db, student.username, "Inactive Student")

        if lc:
            if (lc.total_solved or 0) > 0 and (lc.current_streak or 0) == 0:
                _upsert_alert(
                    db,
                    student,
                    "Low Activity",
                    "low",
                    1,
                    "Current streak at 0",
                    ["LeetCode"],
                )
                flagged += 1
            else:
                auto_resolved += _resolve_alert_if_open(db, student.username, "Low Activity")

    if persist:
        db.commit()
    else:
        db.rollback()
    return {
        "scanned_students": len(students),
        "alerts_flagged": flagged,
        "alerts_auto_resolved": auto_resolved,
        "ephemeral": not persist,
    }


def _to_dto(alert: Alert) -> dict:
    platforms = (
        [p.strip() for p in alert.platforms_affected.split(",") if p.strip()]
        if alert.platforms_affected
        else []
    )
    return {
        "id": alert.id,
        "username": alert.username,
        "student_name": alert.student_name,
        "roll_number": alert.roll_number or alert.username,
        "alert_type": alert.alert_type,
        "severity": alert.severity,
        "days_inactive": alert.days_inactive or 0,
        "last_activity": alert.last_activity or "Unknown",
        "platforms_affected": platforms,
        "status": alert.status,
    }


@router.get("")
def list_alerts(current_user: User = Depends(require_teacher), db: Session = Depends(get_db)):
    if is_ephemeral_demo(current_user):
        return [_to_dto(a) for a in get_demo_store().alerts]

    is_demo = bool(current_user.is_demo)
    alerts = (
        db.query(Alert)
        .join(User, User.username == Alert.username)
        .filter(User.is_demo == is_demo)
        .order_by(Alert.updated_at.desc())
        .all()
    )
    if not alerts:
        scan_and_generate_alerts(db, is_demo=is_demo, persist=True)
        alerts = (
            db.query(Alert)
            .join(User, User.username == Alert.username)
            .filter(User.is_demo == is_demo)
            .order_by(Alert.updated_at.desc())
            .all()
        )
    return [_to_dto(a) for a in alerts]


@router.post("/scan")
def trigger_alert_scan(current_user: User = Depends(require_teacher), db: Session = Depends(get_db)):
    if is_ephemeral_demo(current_user):
        store = get_demo_store()
        active_count = sum(1 for a in store.alerts if a.status == "active")
        return {
            "scanned_students": len(store.students),
            "alerts_flagged": active_count,
            "alerts_auto_resolved": 0,
            "ephemeral": True,
        }
    return scan_and_generate_alerts(db, is_demo=bool(current_user.is_demo), persist=True)


@router.patch("/{alert_id}/status")
def update_alert_status(
    alert_id: int,
    body: AlertStatusUpdate,
    current_user: User = Depends(require_teacher),
    db: Session = Depends(get_db),
):
    if body.status not in {"active", "acknowledged", "resolved"}:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Invalid alert status: {body.status}")

    if is_ephemeral_demo(current_user):
        alert = get_demo_store().alerts_by_id.get(alert_id)
        if not alert:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Alert not found")
        dto = _to_dto(alert)
        dto["status"] = body.status
        dto["ephemeral"] = True
        return dto

    alert = (
        db.query(Alert)
        .join(User, User.username == Alert.username)
        .filter(Alert.id == alert_id, User.is_demo == bool(current_user.is_demo))
        .first()
    )
    if not alert:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Alert not found")

    alert.status = body.status
    alert.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(alert)
    return _to_dto(alert)
