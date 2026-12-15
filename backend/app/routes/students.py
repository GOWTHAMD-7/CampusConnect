from datetime import datetime
from typing import Optional
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth import is_ephemeral_demo, require_teacher
from app.demo_store import get_demo_store
from database import get_db
from models import CodeforcesProfile, GitHubProfile, HackerRankProfile, LeetCodeProfile, MockInterview, StudentResume, User

router = APIRouter()


def _max_date(*dates: Optional[datetime]) -> Optional[datetime]:
    valid = [d for d in dates if d is not None]
    return max(valid) if valid else None


def _format_relative_time(dt: Optional[datetime]) -> str:
    if dt is None:
        return "Not connected"
    hours = max(0, int((datetime.utcnow() - dt).total_seconds() // 3600))
    if hours < 1:
        return "Just now"
    if hours < 24:
        return f"{hours} hours ago"
    days = hours // 24
    if days < 30:
        return f"{days} days ago"
    return dt.strftime("%Y-%m-%d")


def _github_score(p: GitHubProfile) -> float:
    return min(100.0, (p.public_repos or 0) * 3.0 + (p.total_stars or 0) * 2.0 + (p.followers or 0) * 1.5)


def _hackerrank_score(p: HackerRankProfile) -> float:
    return min(100.0, ((p.total_score or 0.0) / 20.0) + (p.total_badges or 0) * 8.0)


def _leetcode_score(p: LeetCodeProfile) -> float:
    return min(100.0, ((p.total_solved or 0) / 3.0) + (p.current_streak or 0) * 2.0)


def _codeforces_score(p: CodeforcesProfile) -> float:
    return min(100.0, ((p.rating or 0) / 24.0) + ((p.problems_solved or 0) / 5.0))


def _load_platform_maps(db: Session, usernames: list[str]):
    if not usernames:
        return {}, {}, {}, {}
    lc_map = {
        p.username: p
        for p in db.query(LeetCodeProfile).filter(LeetCodeProfile.username.in_(usernames)).all()
    }
    gh_map = {
        p.username: p
        for p in db.query(GitHubProfile).filter(GitHubProfile.username.in_(usernames)).all()
    }
    hr_map = {
        p.username: p
        for p in db.query(HackerRankProfile).filter(HackerRankProfile.username.in_(usernames)).all()
    }
    cf_map = {
        p.username: p
        for p in db.query(CodeforcesProfile).filter(CodeforcesProfile.username.in_(usernames)).all()
    }
    return lc_map, gh_map, hr_map, cf_map


@router.get("/students")
def list_students(current_user: User = Depends(require_teacher), db: Session = Depends(get_db)):
    if is_ephemeral_demo(current_user):
        store = get_demo_store()
        students = store.students
        lc_map, gh_map, hr_map, cf_map = store.lc, store.gh, store.hr, store.cf
        res_map = store.resumes
        interviews_map = store.interviews
    else:
        students = (
            db.query(User)
            .filter(User.role == "STUDENT", User.is_demo == bool(current_user.is_demo))
            .order_by(User.username.asc())
            .all()
        )
        usernames = [s.username for s in students]
        lc_map, gh_map, hr_map, cf_map = _load_platform_maps(db, usernames)
        res_map = (
            {
                r.username: r
                for r in db.query(StudentResume).filter(StudentResume.username.in_(usernames)).all()
            }
            if usernames
            else {}
        )
        interviews_map: dict[str, list[MockInterview]] = {}
        if usernames:
            for item in (
                db.query(MockInterview)
                .filter(MockInterview.username.in_(usernames), MockInterview.status == "completed")
                .all()
            ):
                interviews_map.setdefault(item.username, []).append(item)

    results = []

    for s in students:
        lc = lc_map.get(s.username)
        gh = gh_map.get(s.username)
        hr = hr_map.get(s.username)
        cf = cf_map.get(s.username)
        res = res_map.get(s.username)
        completed_interviews = interviews_map.get(s.username, [])
        avg_interview_score = (
            round(sum((m.overall_score or 0) for m in completed_interviews) / len(completed_interviews))
            if completed_interviews
            else 0
        )
        latest = _max_date(
            lc.last_updated if lc else None,
            gh.last_updated if gh else None,
            hr.last_updated if hr else None,
            cf.last_updated if cf else None,
            res.uploaded_at if res else None,
            max((m.completed_at for m in completed_interviews if m.completed_at), default=None),
        )

        top_role = None
        if res and res.recommended_roles:
            top_role = res.recommended_roles[0].get("role")

        results.append(
            {
                "username": s.username,
                "display_name": s.display_name,
                "roll_number": s.roll_number or s.username,
                "email": s.email,
                "leetcode_connected": lc is not None,
                "github_connected": gh is not None,
                "hackerrank_connected": hr is not None,
                "codeforces_connected": cf is not None,
                "leetcode_solved": lc.total_solved if lc and lc.total_solved else 0,
                "github_repos": gh.public_repos if gh and gh.public_repos else 0,
                "github_stars": gh.total_stars if gh and gh.total_stars else 0,
                "hackerrank_score": float(hr.total_score) if hr and hr.total_score else 0.0,
                "codeforces_rating": cf.rating if cf and cf.rating else 0,
                "codeforces_solved": cf.problems_solved if cf and cf.problems_solved else 0,
                "has_resume": res is not None,
                "resume_proof_score": res.proof_score if res else 0,
                "top_recommended_role": top_role,
                "key_skills": (res.key_skills or []) if res else [],
                "interviews_completed": len(completed_interviews),
                "avg_interview_score": avg_interview_score,
                "last_activity": _format_relative_time(latest),
            }
        )
    return results


@router.get("/analytics/overview")
def get_analytics_overview(current_user: User = Depends(require_teacher), db: Session = Depends(get_db)):
    if is_ephemeral_demo(current_user):
        store = get_demo_store()
        students = store.students
        lc_map, gh_map, hr_map, cf_map = store.lc, store.gh, store.hr, store.cf
    else:
        students = (
            db.query(User)
            .filter(User.role == "STUDENT", User.is_demo == bool(current_user.is_demo))
            .order_by(User.username.asc())
            .all()
        )
        student_usernames = [s.username for s in students]
        lc_map, gh_map, hr_map, cf_map = _load_platform_maps(db, student_usernames)
    now = datetime.utcnow()

    active_students = 0
    gh_active = hr_active = lc_active = cf_active = 0
    gh_sum = hr_sum = lc_sum = cf_sum = 0.0
    performers = []

    for s in students:
        lc = lc_map.get(s.username)
        gh = gh_map.get(s.username)
        hr = hr_map.get(s.username)
        cf = cf_map.get(s.username)

        latest = _max_date(
            lc.last_updated if lc else None,
            gh.last_updated if gh else None,
            hr.last_updated if hr else None,
            cf.last_updated if cf else None,
        )
        if latest is not None and (now - latest).days <= 7:
            active_students += 1

        gh_score = _github_score(gh) if gh else 0.0
        hr_score = _hackerrank_score(hr) if hr else 0.0
        lc_score = _leetcode_score(lc) if lc else 0.0
        cf_score = _codeforces_score(cf) if cf else 0.0

        if gh:
            gh_active += 1
            gh_sum += gh_score
        if hr:
            hr_active += 1
            hr_sum += hr_score
        if lc:
            lc_active += 1
            lc_sum += lc_score
        if cf:
            cf_active += 1
            cf_sum += cf_score

        overall = round((gh_score + hr_score + lc_score + cf_score) / 4.0, 1)
        performers.append(
            {
                "name": s.display_name,
                "username": s.username,
                "roll_number": s.roll_number or s.username,
                "github_score": round(gh_score, 1),
                "hackerrank_score": round(hr_score, 1),
                "leetcode_score": round(lc_score, 1),
                "codeforces_score": round(cf_score, 1),
                "overall_score": overall,
                "last_activity": _format_relative_time(latest),
            }
        )

    performers.sort(key=lambda x: x["overall_score"], reverse=True)
    for idx, perf in enumerate(performers, start=1):
        perf["rank"] = idx

    top_performers = performers[:5]

    gh_avg = round(gh_sum / gh_active, 1) if gh_active else 0.0
    hr_avg = round(hr_sum / hr_active, 1) if hr_active else 0.0
    lc_avg = round(lc_sum / lc_active, 1) if lc_active else 0.0
    cf_avg = round(cf_sum / cf_active, 1) if cf_active else 0.0

    platform_stats = [
        {"name": "GitHub", "active_students": gh_active, "avg_score": gh_avg, "color": "#00D4FF"},
        {"name": "HackerRank", "active_students": hr_active, "avg_score": hr_avg, "color": "#1E2A78"},
        {"name": "LeetCode", "active_students": lc_active, "avg_score": lc_avg, "color": "#7C88CC"},
        {"name": "Codeforces", "active_students": cf_active, "avg_score": cf_avg, "color": "#F59E0B"},
    ]

    total_lc_solved = sum((p.total_solved or 0) for p in lc_map.values())
    total_cf_solved = sum((p.problems_solved or 0) for p in cf_map.values())
    total_repos = sum((p.public_repos or 0) for p in gh_map.values())
    total_badges = sum((p.total_badges or 0) for p in hr_map.values())

    activity_trends = [
        {
            "label": "Connected Profiles",
            "github": gh_active,
            "hackerrank": hr_active,
            "leetcode": lc_active,
            "codeforces": cf_active,
        },
        {
            "label": "Avg Score %",
            "github": gh_avg,
            "hackerrank": hr_avg,
            "leetcode": lc_avg,
            "codeforces": cf_avg,
        },
    ]

    insights = []
    if top_performers and top_performers[0]["overall_score"] > 0:
        insights.append(
            {
                "icon": "★",
                "title": "Top Performer",
                "description": f"{top_performers[0]['name']} leads with {top_performers[0]['overall_score']}% overall score",
            }
        )
    else:
        insights.append(
            {
                "icon": "★",
                "title": "Awaiting Profile Connections",
                "description": "Have students connect their GitHub, LeetCode, HackerRank, or Codeforces accounts to populate live rankings.",
            }
        )

    insights.append(
        {
            "icon": "↗",
            "title": "Cohort Totals",
            "description": (
                f"{total_lc_solved} LeetCode + {total_cf_solved} Codeforces problems solved, "
                f"{total_repos} GitHub repos, and {total_badges} HackerRank badges tracked."
            ),
        }
    )

    inactive_count = max(0, len(students) - active_students)
    insights.append(
        {
            "icon": "!",
            "title": "Engagement Watch",
            "description": f"{inactive_count} of {len(students)} students have no platform sync in the past 7 days.",
        }
    )

    return {
        "total_students": len(students),
        "active_students": active_students,
        "top_performers": top_performers,
        "platform_stats": platform_stats,
        "activity_trends": activity_trends,
        "insights": insights,
    }
