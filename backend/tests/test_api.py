from datetime import datetime, timedelta
import os
import sys
import tempfile
from pathlib import Path
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

_TEST_DB_DIR = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
os.environ["DATABASE_URL"] = f"sqlite:///{(Path(_TEST_DB_DIR.name) / 'test_monitoring.db').as_posix()}"
os.environ["ENABLE_SCHEDULER"] = "false"
os.environ["SEED_DEMO_DATA"] = "false"
os.environ["EPHEMERAL_DEMO_MODE"] = "false"

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.cache import scraper_cache  # noqa: E402
from database import Base, SessionLocal, engine  # noqa: E402
from main import app  # noqa: E402
from models import GitHubProfile  # noqa: E402
from scrapers import codeforces_scraper  # noqa: E402


@pytest.fixture(scope="session", autouse=True)
def dispose_engine_on_exit():
    yield
    engine.dispose()
    _TEST_DB_DIR.cleanup()


@pytest.fixture(autouse=True)
def reset_db():
    scraper_cache.clear()
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    yield


@pytest.fixture()
def client():
    with TestClient(app) as test_client:
        yield test_client, SessionLocal


def test_health_and_unauthenticated_protection(client):
    test_client, _ = client
    res = test_client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["status"] == "UP"

    unauth = test_client.get("/api/students")
    assert unauth.status_code == 401
    assert unauth.json()["detail"] == "Authentication required"


def test_register_login_rbac_and_submissions(client):
    test_client, _ = client

    reg = test_client.post(
        "/api/auth/register",
        json={
            "username": "newstudent99",
            "password": "password123",
            "display_name": "New Student 99",
            "roll_number": "7376231CS199",
        },
    )
    assert reg.status_code == 201
    reg_data = reg.json()
    assert reg_data["username"] == "newstudent99"
    assert reg_data["role"] == "STUDENT"
    assert reg_data["is_demo"] is False
    student_headers = {"Authorization": f"Bearer {reg_data['token']}"}

    # Student cannot hit teacher-only endpoints
    assert test_client.get("/api/alerts", headers=student_headers).status_code == 403
    assert test_client.get("/api/segmentation/initial-analysis", headers=student_headers).status_code == 403

    # Student can submit project and view own submissions
    sub = test_client.post(
        "/api/submissions",
        headers=student_headers,
        json={"title": "AI Attendance", "description": "Built with FastAPI", "upload_method": "text"},
    )
    assert sub.status_code == 201
    assert sub.json()["title"] == "AI Attendance"

    my_subs = test_client.get("/api/submissions/my", headers=student_headers)
    assert my_subs.status_code == 200
    assert len(my_subs.json()) == 1

    # Seeded teacher login
    login = test_client.post("/api/auth/login", json={"username": "teacher", "password": "123456"})
    assert login.status_code == 200
    teacher_headers = {"Authorization": f"Bearer {login.json()['token']}"}

    students_resp = test_client.get("/api/students", headers=teacher_headers)
    assert students_resp.status_code == 200
    # Demo teacher sees only the 10 demo students, isolated from real registrations
    assert all(s["username"] != "newstudent99" for s in students_resp.json())
    overview = test_client.get("/api/analytics/overview", headers=teacher_headers)
    assert overview.status_code == 200
    assert overview.json()["total_students"] == 10


def test_platform_connect_alerts_and_segmentation(client):
    test_client, TestingSessionLocal = client

    teacher_login = test_client.post("/api/auth/login", json={"username": "teacher", "password": "123456"})
    teacher_headers = {"Authorization": f"Bearer {teacher_login.json()['token']}"}

    student_login = test_client.post("/api/auth/login", json={"username": "student1", "password": "123456"})
    student_headers = {"Authorization": f"Bearer {student_login.json()['token']}"}

    mock_lc = {
        "username": "coder_one",
        "profile": {"real_name": "Coder One", "avatar": "", "ranking": 1234, "reputation": 5, "country": "India"},
        "statistics": {
            "problems_solved": {"total": 210, "easy": 90, "medium": 100, "hard": 20},
            "current_streak": 14,
            "max_streak": 30,
            "total_active_days": 120,
        },
        "contests": {"rating": 1742.5, "global_ranking": 5500, "attended_contests": 8},
    }
    with patch("app.routes.platforms.leetcode_scraper.scrape_profile", return_value=mock_lc):
        res = test_client.post(
            "/api/leetcode/connect",
            headers=student_headers,
            json={"username": "student1", "profile_url": "https://leetcode.com/u/coder_one/"},
        )
        assert res.status_code == 200
        assert res.json()["total_solved"] == 210
        assert res.json()["contest_rating"] == 1742.5

    # Backdate a GitHub profile for student1 to test inactivity alert scan + auto-resolve
    db = TestingSessionLocal()
    try:
        db.add(
            GitHubProfile(
                username="student1",
                github_username="octocat",
                profile_url="https://github.com/octocat",
                public_repos=10,
                last_updated=datetime.utcnow() - timedelta(days=15),
            )
        )
        db.commit()
    finally:
        db.close()

    scan = test_client.post("/api/alerts/scan", headers=teacher_headers)
    assert scan.status_code == 200
    assert scan.json()["scanned_students"] >= 10

    alerts = test_client.get("/api/alerts", headers=teacher_headers).json()
    assert any(
        a["username"] == "student1" and a["alert_type"] == "Inactive Student" and a["severity"] == "high"
        for a in alerts
    )

    # Refresh GitHub timestamp -> Inactive Student auto-resolves
    db = TestingSessionLocal()
    try:
        gh = db.query(GitHubProfile).filter(GitHubProfile.username == "student1").first()
        gh.last_updated = datetime.utcnow()
        db.commit()
    finally:
        db.close()

    test_client.post("/api/alerts/scan", headers=teacher_headers)
    after_alerts = test_client.get("/api/alerts", headers=teacher_headers).json()
    assert any(
        a["username"] == "student1" and a["alert_type"] == "Inactive Student" and a["status"] == "resolved"
        for a in after_alerts
    )

    # Segmentation CSV analysis
    seg = test_client.get("/api/segmentation/initial-analysis", headers=teacher_headers)
    assert seg.status_code == 200
    assert seg.json()["total_students"] > 0


def test_codeforces_integration_cache_and_cooldown(client):
    test_client, _ = client

    assert codeforces_scraper.extract_username("https://codeforces.com/profile/tourist") == "tourist"
    assert codeforces_scraper.extract_username("tourist") == "tourist"

    student_login = test_client.post("/api/auth/login", json={"username": "student2", "password": "123456"})
    student_headers = {"Authorization": f"Bearer {student_login.json()['token']}"}

    teacher_login = test_client.post("/api/auth/login", json={"username": "teacher", "password": "123456"})
    teacher_headers = {"Authorization": f"Bearer {teacher_login.json()['token']}"}

    mock_cf = {
        "codeforces_username": "tourist",
        "profile_url": "https://codeforces.com/profile/tourist",
        "name": "Gennady Korotkevich",
        "avatar": "",
        "country": "Belarus",
        "organization": "ITMO",
        "rank": "legendary grandmaster",
        "max_rank": "legendary grandmaster",
        "rating": 3700,
        "max_rating": 3979,
        "problems_solved": 420,
        "contests_attended": 65,
        "contribution": 150,
        "full_data": {},
    }

    with patch("app.routes.platforms.codeforces_scraper.scrape_profile", return_value=mock_cf) as mock_scrape:
        conn = test_client.post(
            "/api/codeforces/connect",
            headers=student_headers,
            json={"username": "student2", "profile_url": "https://codeforces.com/profile/tourist"},
        )
        assert conn.status_code == 200
        assert conn.json()["codeforces_username"] == "tourist"
        assert conn.json()["rating"] == 3700
        assert conn.json()["problems_solved"] == 420
        assert mock_scrape.call_count == 1

        # Second update immediately should hit cooldown without calling scraper again
        upd_cached = test_client.put("/api/codeforces/update/student2", headers=student_headers)
        assert upd_cached.status_code == 200
        assert upd_cached.json()["cached"] is True
        assert mock_scrape.call_count == 1

        # Forced update bypasses cooldown and calls scraper
        upd_forced = test_client.put("/api/codeforces/update/student2?force=true", headers=student_headers)
        assert upd_forced.status_code == 200
        assert upd_forced.json()["cached"] is False
        assert mock_scrape.call_count == 2

    # Check students directory & analytics include Codeforces
    students = test_client.get("/api/students", headers=teacher_headers).json()
    s2 = next(s for s in students if s["username"] == "student2")
    assert s2["codeforces_connected"] is True
    assert s2["codeforces_rating"] == 3700

    overview = test_client.get("/api/analytics/overview", headers=teacher_headers).json()
    assert any(p["name"] == "Codeforces" and p["active_students"] == 1 for p in overview["platform_stats"])

    # Disconnect works cleanly
    disc = test_client.delete("/api/codeforces/disconnect/student2", headers=student_headers)
    assert disc.status_code == 200
    assert test_client.get("/api/codeforces/profile/student2", headers=student_headers).status_code == 404


def _build_minimal_pdf(text: str) -> bytes:
    escaped = text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
    stream = f"BT /F1 12 Tf 72 720 Td ({escaped}) Tj ET".encode("latin-1")
    objs = [
        b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
        b"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
        b"3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
        f"4 0 obj\n<< /Length {len(stream)} >>\nstream\n".encode("latin-1") + stream + b"\nendstream\nendobj\n",
        b"5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    ]
    buf = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for obj in objs:
        offsets.append(len(buf))
        buf.extend(obj)
    xref_pos = len(buf)
    buf.extend(f"xref\n0 {len(objs) + 1}\n0000000000 65535 f \n".encode("latin-1"))
    for off in offsets[1:]:
        buf.extend(f"{off:010d} 00000 n \n".encode("latin-1"))
    buf.extend(f"trailer\n<< /Size {len(objs) + 1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode("latin-1"))
    return bytes(buf)


def test_resume_upload_github_verification_and_teacher_access(client, monkeypatch):
    test_client, _ = client
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)

    s1_headers = {
        "Authorization": f"Bearer {test_client.post('/api/auth/login', json={'username': 'student1', 'password': '123456'}).json()['token']}"
    }
    s2_headers = {
        "Authorization": f"Bearer {test_client.post('/api/auth/login', json={'username': 'student2', 'password': '123456'}).json()['token']}"
    }
    t_headers = {
        "Authorization": f"Bearer {test_client.post('/api/auth/login', json={'username': 'teacher', 'password': '123456'}).json()['token']}"
    }

    # Reject non-PDF / invalid PDF magic bytes
    bad_ext = test_client.post(
        "/api/resume/upload",
        headers=s1_headers,
        files={"file": ("resume.txt", b"hello world", "text/plain")},
    )
    assert bad_ext.status_code == 400

    bad_magic = test_client.post(
        "/api/resume/upload",
        headers=s1_headers,
        files={"file": ("resume.pdf", b"not actually a pdf", "application/pdf")},
    )
    assert bad_magic.status_code == 400

    pdf_bytes = _build_minimal_pdf(
        "Arjun Kumar Backend Engineer Python FastAPI PostgreSQL SQL https://github.com/octocat/hello-world"
    )

    with patch(
        "app.routes.resume.github_scraper.verify_repo_url",
        return_value={
            "exists": True,
            "owner": "octocat",
            "repo": "hello-world",
            "full_name": "octocat/hello-world",
            "url": "https://github.com/octocat/hello-world",
            "language": "Python",
            "stars": 42,
            "fork": False,
        },
    ):
        up = test_client.post(
            "/api/resume/upload",
            headers=s1_headers,
            data={"target_role": "Backend Engineer"},
            files={"file": ("arjun_resume.pdf", pdf_bytes, "application/pdf")},
        )

    assert up.status_code == 200
    body = up.json()
    assert body["original_filename"] == "arjun_resume.pdf"
    assert "Python" in body["key_skills"]
    assert any(pv["status"] == "verified" and pv["matched_repo"] == "octocat/hello-world" for pv in body["project_verifications"])
    assert len(body["recommended_roles"]) == 3

    # Another student cannot view student1's resume or PDF
    assert test_client.get("/api/resume/student1", headers=s2_headers).status_code == 403
    assert test_client.get("/api/resume/student1/file", headers=s2_headers).status_code == 403

    # Teacher can view both extracted key knowledge and raw PDF
    t_view = test_client.get("/api/resume/student1", headers=t_headers)
    assert t_view.status_code == 200
    assert t_view.json()["original_filename"] == "arjun_resume.pdf"

    t_file = test_client.get("/api/resume/student1/file", headers=t_headers)
    assert t_file.status_code == 200
    assert t_file.headers["content-type"] == "application/pdf"
    assert t_file.content.startswith(b"%PDF-")

    # Student directory reflects resume summary
    students = test_client.get("/api/students", headers=t_headers).json()
    s1 = next(s for s in students if s["username"] == "student1")
    assert s1["has_resume"] is True
    assert s1["top_recommended_role"] is not None

    # Follow-up chat works
    chat = test_client.post(
        "/api/resume/chat",
        headers=s1_headers,
        json={"question": "What should I improve for a Backend role?"},
    )
    assert chat.status_code == 200
    assert len(chat.json()["answer"]) > 10


def test_voice_mock_interview_flow_and_teacher_visibility(client, monkeypatch):
    test_client, _ = client
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)

    s1_headers = {
        "Authorization": f"Bearer {test_client.post('/api/auth/login', json={'username': 'student1', 'password': '123456'}).json()['token']}"
    }
    s2_headers = {
        "Authorization": f"Bearer {test_client.post('/api/auth/login', json={'username': 'student2', 'password': '123456'}).json()['token']}"
    }
    t_headers = {
        "Authorization": f"Bearer {test_client.post('/api/auth/login', json={'username': 'teacher', 'password': '123456'}).json()['token']}"
    }

    start = test_client.post(
        "/api/interview/start",
        headers=s1_headers,
        json={"target_role": "Backend Engineer", "difficulty": "medium", "total_questions": 3},
    )
    assert start.status_code == 201
    interview = start.json()
    interview_id = interview["id"]
    assert interview["status"] == "in_progress"
    assert interview["current_question_index"] == 1
    assert len(interview["current_question"]) > 10

    # Student 2 cannot submit answers to student 1's interview
    forbidden = test_client.post(
        f"/api/interview/{interview_id}/answer",
        headers=s2_headers,
        json={"answer": "Unauthorized attempt"},
    )
    assert forbidden.status_code == 403

    for idx in range(1, 4):
        ans = test_client.post(
            f"/api/interview/{interview_id}/answer",
            headers=s1_headers,
            json={"answer": f"Detailed technical answer {idx} covering API design, database indexing, caching, and error handling strategies."},
        )
        assert ans.status_code == 200
        body = ans.json()
        if idx < 3:
            assert body["status"] == "in_progress"
            assert body["current_question_index"] == idx + 1
        else:
            assert body["status"] == "completed"
            assert body["overall_score"] > 0
            assert len(body["transcript"]) == 3
            assert len(body["strengths"]) > 0

    # Student 2 cannot read student 1's interview history, teacher can
    assert test_client.get("/api/interview/student/student1", headers=s2_headers).status_code == 403
    t_hist = test_client.get("/api/interview/student/student1", headers=t_headers)
    assert t_hist.status_code == 200
    assert len(t_hist.json()) == 1
    assert t_hist.json()[0]["status"] == "completed"

    # Student directory reflects completed interview stats
    students = test_client.get("/api/students", headers=t_headers).json()
    s1 = next(s for s in students if s["username"] == "student1")
    assert s1["interviews_completed"] == 1
    assert s1["avg_interview_score"] > 0


def test_demo_cohort_seeder_populates_all_ten_students(client):
    from app.demo_seed import ensure_demo_cohort_populated

    test_client, TestingSessionLocal = client
    db = TestingSessionLocal()
    try:
        seeded = ensure_demo_cohort_populated(db)
        assert seeded is True
        # Second call stays idempotent
        assert ensure_demo_cohort_populated(db) is False
    finally:
        db.close()

    t_headers = {
        "Authorization": f"Bearer {test_client.post('/api/auth/login', json={'username': 'teacher', 'password': '123456'}).json()['token']}"
    }
    students = test_client.get("/api/students", headers=t_headers).json()
    assert len(students) >= 10
    s1 = next(s for s in students if s["username"] == "student1")
    assert s1["display_name"] == "Arjun Kumar"
    assert s1["codeforces_connected"] is True
    assert s1["has_resume"] is True
    assert s1["interviews_completed"] == 1

    # Seeded PDF is valid and downloadable by teacher
    pdf_resp = test_client.get("/api/resume/student2/file", headers=t_headers)
    assert pdf_resp.status_code == 200
    assert pdf_resp.content.startswith(b"%PDF-")

    alerts = test_client.get("/api/alerts", headers=t_headers).json()
    assert len(alerts) >= 3


def test_demo_vs_real_isolation_and_ephemeral_sandbox(client, monkeypatch):
    from app.demo_seed import ensure_demo_cohort_populated

    test_client, TestingSessionLocal = client
    db = TestingSessionLocal()
    try:
        ensure_demo_cohort_populated(db)
    finally:
        db.close()

    # Register a real student (is_demo defaults to False)
    reg = test_client.post(
        "/api/auth/register",
        json={
            "username": "real_student",
            "password": "password123",
            "display_name": "Real Student",
            "roll_number": "7376231REAL01",
            "email": "real@college.edu",
        },
    )
    assert reg.status_code == 201
    real_data = reg.json()
    assert real_data["is_demo"] is False
    real_headers = {"Authorization": f"Bearer {real_data['token']}"}

    # Demo teacher must NOT see real registered students in directory or individual endpoints
    t_login = test_client.post("/api/auth/login", json={"username": "teacher", "password": "123456"}).json()
    assert t_login["is_demo"] is True
    t_headers = {"Authorization": f"Bearer {t_login['token']}"}

    demo_students = test_client.get("/api/students", headers=t_headers).json()
    demo_usernames = {s["username"] for s in demo_students}
    assert "student1" in demo_usernames
    assert "real_student" not in demo_usernames
    assert test_client.get("/api/resume/real_student", headers=t_headers).status_code == 403
    assert test_client.get("/api/interview/student/real_student", headers=t_headers).status_code == 404

    # Enable EPHEMERAL_DEMO_MODE=true for demo sandbox testing
    monkeypatch.setenv("EPHEMERAL_DEMO_MODE", "true")
    s1_headers = {
        "Authorization": f"Bearer {test_client.post('/api/auth/login', json={'username': 'student1', 'password': '123456'}).json()['token']}"
    }

    # Demo disconnect & connect custom GitHub URL should not overwrite seeded DB record
    disc = test_client.delete("/api/github/disconnect/student1", headers=s1_headers)
    assert disc.status_code == 200
    assert disc.json().get("ephemeral") is True

    with patch(
        "app.routes.platforms.github_scraper.scrape_profile",
        return_value={
            "github_username": "visitor_custom_gh",
            "profile_url": "https://github.com/visitor_custom_gh",
            "name": "Visitor Handle",
            "bio": "Visitor handle",
            "public_repos": 77,
            "public_gists": 1,
            "followers": 9,
            "following": 4,
            "total_stars": 25,
            "total_forks": 5,
            "top_languages": ["Python", "TypeScript"],
            "full_data": {"repos_summary": [{"name": "custom-repo"}]},
        },
    ):
        conn = test_client.post(
            "/api/github/connect",
            headers=s1_headers,
            json={"username": "student1", "profile_url": "https://github.com/visitor_custom_gh"},
        )
        assert conn.status_code == 200
        body = conn.json()
        assert body["ephemeral"] is True
        assert body["github_username"] == "visitor_custom_gh"
        assert body["public_repos"] == 77

    # Refreshing GET from DB restores original seeded GitHub profile
    seeded_gh = test_client.get("/api/github/profile/student1", headers=s1_headers)
    assert seeded_gh.status_code == 200
    assert seeded_gh.json()["github_username"] != "visitor_custom_gh"

    # Real student STILL persists normally even while EPHEMERAL_DEMO_MODE is true
    with patch(
        "app.routes.platforms.github_scraper.scrape_profile",
        return_value={
            "github_username": "real_gh_handle",
            "profile_url": "https://github.com/real_gh_handle",
            "name": "Real User",
            "bio": "Real user",
            "public_repos": 12,
            "public_gists": 0,
            "followers": 3,
            "following": 1,
            "total_stars": 4,
            "total_forks": 1,
            "top_languages": ["Python"],
            "full_data": {"repos_summary": [{"name": "real-proj"}]},
        },
    ):
        real_conn = test_client.post(
            "/api/github/connect",
            headers=real_headers,
            json={"username": "real_student", "profile_url": "https://github.com/real_gh_handle"},
        )
        assert real_conn.status_code == 200
        assert not real_conn.json().get("ephemeral")

    real_gh = test_client.get("/api/github/profile/real_student", headers=real_headers)
    assert real_gh.status_code == 200
    assert real_gh.json()["github_username"] == "real_gh_handle"

    # Ephemeral demo interview runs in memory and does not persist to DB
    start = test_client.post(
        "/api/interview/start",
        headers=s1_headers,
        json={"target_role": "Backend Engineer", "difficulty": "medium", "total_questions": 3},
    )
    assert start.status_code == 201
    ephemeral_iv = start.json()
    assert ephemeral_iv["id"] < 0
    assert ephemeral_iv["ephemeral"] is True

    ans = test_client.post(
        f"/api/interview/{ephemeral_iv['id']}/answer",
        headers=s1_headers,
        json={"answer": "I used FastAPI with PostgreSQL indexing and Redis caching."},
    )
    assert ans.status_code == 200
    assert ans.json()["current_question_index"] == 2
    assert ans.json()["ephemeral"] is True
    # History on refresh remains unchanged from DemoStore (no negative-id records)
    assert all(item["id"] > 0 for item in test_client.get("/api/interview/my", headers=s1_headers).json())

    # In-memory DemoStore serves teacher reads cleanly with real users still isolated
    store_students = test_client.get("/api/students", headers=t_headers)
    assert store_students.status_code == 200
    store_names = {s["username"] for s in store_students.json()}
    assert len(store_names) == 10
    assert "real_student" not in store_names
    assert test_client.get("/api/analytics/overview", headers=t_headers).json()["total_students"] == 10
    assert len(test_client.get("/api/alerts", headers=t_headers).json()) >= 3
    assert len(test_client.get("/api/submissions", headers=t_headers).json()) >= 1
    assert test_client.get("/api/resume/student2/file", headers=t_headers).content.startswith(b"%PDF-")

    # Demo usernames remain reserved against real user registration
    reserved = test_client.post(
        "/api/auth/register",
        json={"username": "student1", "password": "password123", "display_name": "Impersonator"},
    )
    assert reserved.status_code == 409


def test_google_login_student_and_placement_rollout(client):
    test_client, _ = client

    fake_claims = {
        "sub": "google-sub-12345",
        "email": "ananya.dev@college.edu",
        "email_verified": True,
        "name": "Ananya R",
    }
    with patch("app.routes.auth._verify_google_id_token", return_value=fake_claims):
        student_res = test_client.post(
            "/api/auth/google",
            json={"credential": "fake-google-id-token", "plan": "student"},
        )
        assert student_res.status_code == 200
        s_data = student_res.json()
        assert s_data["email"] == "ananya.dev@college.edu"
        assert s_data["role"] == "STUDENT"
        assert s_data["is_demo"] is False
        assert s_data["rolling_out_soon"] is False
        first_username = s_data["username"]

        # Signing in under Placement Suite with Google authenticates and flags rollout screen
        placement_res = test_client.post(
            "/api/auth/google",
            json={"credential": "fake-google-id-token", "plan": "placement"},
        )
        assert placement_res.status_code == 200
        p_data = placement_res.json()
        assert p_data["username"] == first_username
        assert p_data["auth_plan"] == "placement"
        assert p_data["rolling_out_soon"] is True

    invalid = test_client.post(
        "/api/auth/google",
        json={"credential": "bad-google-token-value", "plan": "student"},
    )
    assert invalid.status_code == 401

