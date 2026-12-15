"""In-memory sandbox store for fixed demo cohort accounts and read endpoints.

When EPHEMERAL_DEMO_MODE is enabled, demo logins and reads are served straight
from memory with zero database round-trips, while real users persist to DB.
"""

from datetime import datetime, timedelta
from functools import lru_cache

from app.auth import hash_password
from app.demo_seed import DEMO_COHORT, _build_sample_pdf
from models import (
    Alert,
    CodeforcesProfile,
    GitHubProfile,
    HackerRankProfile,
    LeetCodeProfile,
    MockInterview,
    ProjectSubmission,
    StudentResume,
    User,
)


class DemoStore:
    def __init__(self) -> None:
        now = datetime.utcnow()
        pw_hash = hash_password("123456")

        self.users: dict[str, User] = {
            "teacher": User(
                id=1,
                username="teacher",
                password_hash=pw_hash,
                display_name="Faculty Coordinator",
                roll_number=None,
                email="teacher@bitsathy.ac.in",
                role="TEACHER",
                is_demo=True,
                created_at=now - timedelta(days=30),
            )
        }
        self.lc: dict[str, LeetCodeProfile] = {}
        self.gh: dict[str, GitHubProfile] = {}
        self.hr: dict[str, HackerRankProfile] = {}
        self.cf: dict[str, CodeforcesProfile] = {}
        self.resumes: dict[str, StudentResume] = {}
        self.interviews: dict[str, list[MockInterview]] = {}
        self.interviews_by_id: dict[int, MockInterview] = {}
        self.alerts: list[Alert] = []
        self.alerts_by_id: dict[int, Alert] = {}
        self.submissions: list[ProjectSubmission] = []
        self.submissions_by_user: dict[str, list[ProjectSubmission]] = {}

        iv_seq = 1
        alert_seq = 1
        sub_seq = 1

        for idx, entry in enumerate(DEMO_COHORT, start=2):
            uname = entry["username"]
            ts = now - timedelta(days=entry["days_ago"])

            self.users[uname] = User(
                id=idx,
                username=uname,
                password_hash=pw_hash,
                display_name=entry["display_name"],
                roll_number=entry["roll_number"],
                email=f"{uname}@bitsathy.ac.in",
                role="STUDENT",
                is_demo=True,
                created_at=now - timedelta(days=30),
            )

            lc_data = entry.get("lc")
            if lc_data:
                self.lc[uname] = LeetCodeProfile(
                    username=uname,
                    leetcode_username=lc_data["handle"],
                    profile_url=f"https://leetcode.com/u/{lc_data['handle']}",
                    real_name=entry["display_name"],
                    ranking=lc_data["rank"],
                    country="India",
                    total_solved=lc_data["total"],
                    easy_solved=lc_data["easy"],
                    medium_solved=lc_data["med"],
                    hard_solved=lc_data["hard"],
                    acceptance_rate=64.5,
                    total_active_days=lc_data["active"],
                    current_streak=lc_data["streak"],
                    max_streak=lc_data["max_streak"],
                    contest_rating=lc_data["rating"],
                    contests_attended=lc_data["contests"],
                    last_updated=ts,
                )

            gh_data = entry.get("gh")
            if gh_data:
                self.gh[uname] = GitHubProfile(
                    username=uname,
                    github_username=gh_data["handle"],
                    profile_url=f"https://github.com/{gh_data['handle']}",
                    name=entry["display_name"],
                    bio=f"{entry['display_name']} | CampusConnect Demo Cohort",
                    company="BIT Sathy",
                    location="Tamil Nadu, India",
                    public_repos=gh_data["repos"],
                    public_gists=gh_data["gists"],
                    followers=gh_data["followers"],
                    following=gh_data["following"],
                    total_stars=gh_data["stars"],
                    total_forks=gh_data["forks"],
                    top_languages=gh_data["langs"],
                    full_data={
                        "repos_summary": [
                            {
                                "name": f"{uname}-core-project",
                                "language": gh_data["langs"][0] if gh_data["langs"] else "Python",
                                "stars": max(1, gh_data["stars"] // 2),
                            }
                        ]
                    },
                    last_updated=ts,
                )

            hr_data = entry.get("hr")
            if hr_data:
                self.hr[uname] = HackerRankProfile(
                    username=uname,
                    hackerrank_username=hr_data["handle"],
                    profile_url=f"https://www.hackerrank.com/profile/{hr_data['handle']}",
                    name=entry["display_name"],
                    country="India",
                    level=hr_data["level"],
                    total_score=hr_data["score"],
                    total_badges=hr_data["badges"],
                    python_score=hr_data["py"],
                    java_score=hr_data["java"],
                    problem_solving_score=hr_data["ps"],
                    python_stars=hr_data["py_s"],
                    java_stars=hr_data["java_s"],
                    problem_solving_stars=hr_data["ps_s"],
                    sql_stars=hr_data["sql_s"],
                    last_updated=ts,
                )

            cf_data = entry.get("cf")
            if cf_data:
                self.cf[uname] = CodeforcesProfile(
                    username=uname,
                    codeforces_username=cf_data["handle"],
                    profile_url=f"https://codeforces.com/profile/{cf_data['handle']}",
                    name=entry["display_name"],
                    country="India",
                    organization="BIT Sathy",
                    rank=cf_data["rank"],
                    max_rank=cf_data["max_rank"],
                    rating=cf_data["rating"],
                    max_rating=cf_data["max_rating"],
                    problems_solved=cf_data["solved"],
                    contests_attended=cf_data["contests"],
                    last_updated=ts,
                )

            res_data = entry.get("resume")
            if res_data:
                pdf_lines = [
                    f"{entry['display_name']}  |  {entry['roll_number']}",
                    f"Target Role: {res_data['role']}",
                    f"Skills: {', '.join(res_data['skills'])}",
                    "",
                    "Summary:",
                    res_data["summary"][:95],
                    "",
                    "Verified Projects:",
                    *[
                        f"- {pv['project_title']} ({pv.get('repo_url', 'GitHub')})"
                        for pv in res_data["verifications"]
                    ],
                    "",
                    "Key Highlights:",
                    *[f"* {b[:92]}" for b in res_data["bullets"]],
                ]
                pdf_bytes = _build_sample_pdf(pdf_lines)
                self.resumes[uname] = StudentResume(
                    id=idx - 1,
                    username=uname,
                    original_filename=res_data["filename"],
                    file_size=len(pdf_bytes),
                    pdf_data=pdf_bytes,
                    extracted_text="\n".join(pdf_lines),
                    target_role=res_data["role"],
                    summary=res_data["summary"],
                    key_skills=res_data["skills"],
                    recommended_roles=res_data["roles"],
                    project_verifications=res_data["verifications"],
                    skill_gaps=res_data["gaps"],
                    improved_bullets=res_data["bullets"],
                    proof_score=res_data["proof_score"],
                    analysis_mode="ai",
                    uploaded_at=ts,
                )

            iv_data = entry.get("interview")
            if iv_data:
                iv = MockInterview(
                    id=iv_seq,
                    username=uname,
                    target_role=iv_data["role"],
                    difficulty=iv_data["difficulty"],
                    total_questions=3,
                    current_question_index=3,
                    status="completed",
                    current_stage="Ownership & Behavioral",
                    current_question=None,
                    transcript=[
                        {
                            "question_no": 1,
                            "stage": "Project Deep Dive",
                            "question": f"Walk me through the architecture choices in your {iv_data['role']} project.",
                            "answer": "I separated ingestion, caching, and API routes so upstream rate limits stay isolated and queries stay fast.",
                            "score": max(7, round(iv_data["technical"] / 10)),
                            "feedback": "Good separation of concerns and caching rationale.",
                        },
                        {
                            "question_no": 2,
                            "stage": "Core Stack & Architecture",
                            "question": "How would you handle database bottlenecks as cohort traffic grows 10x?",
                            "answer": "Add composite indexes on student username/timestamps, pool connections, and offload heavy scrapes to background workers.",
                            "score": max(7, round(iv_data["overall"] / 10)),
                            "feedback": "Solid indexing and async worker scaling mindset.",
                        },
                        {
                            "question_no": 3,
                            "stage": "Ownership & Behavioral",
                            "question": "Tell me about a tough bug you debugged end-to-end.",
                            "answer": "Tracked down stale cache keys after profile updates and added forced refresh invalidation plus regression tests.",
                            "score": max(7, round(iv_data["communication"] / 10)),
                            "feedback": "Clear root-cause debugging and verification story.",
                        },
                    ],
                    overall_score=iv_data["overall"],
                    technical_score=iv_data["technical"],
                    communication_score=iv_data["communication"],
                    strengths=iv_data["strengths"],
                    improvements=iv_data["improvements"],
                    summary=iv_data["summary"],
                    analysis_mode="ai",
                    created_at=ts,
                    completed_at=ts,
                )
                self.interviews.setdefault(uname, []).append(iv)
                self.interviews_by_id[iv_seq] = iv
                iv_seq += 1

            alert_data = entry.get("alert")
            if alert_data:
                al = Alert(
                    id=alert_seq,
                    username=uname,
                    student_name=entry["display_name"],
                    roll_number=entry["roll_number"],
                    alert_type=alert_data["type"],
                    severity=alert_data["severity"],
                    days_inactive=alert_data["days"],
                    last_activity=ts.strftime("%Y-%m-%d"),
                    platforms_affected=alert_data["platforms"],
                    status=alert_data["status"],
                    created_at=ts,
                    updated_at=ts,
                )
                self.alerts.append(al)
                self.alerts_by_id[alert_seq] = al
                alert_seq += 1

            sub_data = entry.get("submission")
            if sub_data:
                sub = ProjectSubmission(
                    id=sub_seq,
                    username=uname,
                    title=sub_data["title"],
                    description=sub_data["description"],
                    upload_method="text",
                    ai_caption=sub_data["caption"],
                    ai_posting_strategy=sub_data["strategy"],
                    created_at=ts,
                )
                self.submissions.append(sub)
                self.submissions_by_user.setdefault(uname, []).append(sub)
                sub_seq += 1

        self.students: list[User] = sorted(
            (u for u in self.users.values() if u.role == "STUDENT"),
            key=lambda u: u.username,
        )
        self.alerts.sort(key=lambda a: a.updated_at, reverse=True)
        self.submissions.sort(key=lambda s: s.created_at, reverse=True)

    def platform_map(self, platform: str) -> dict:
        if platform == "leetcode":
            return self.lc
        if platform == "github":
            return self.gh
        if platform == "hackerrank":
            return self.hr
        if platform == "codeforces":
            return self.cf
        return {}


@lru_cache(maxsize=1)
def get_demo_store() -> DemoStore:
    return DemoStore()
