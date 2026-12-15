"""Idempotent demo cohort seeding for portfolio and placement showcase mode."""

from datetime import datetime, timedelta
from sqlalchemy.orm import Session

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


def _build_sample_pdf(lines: list[str]) -> bytes:
    """Build a lightweight valid PDF document containing readable resume text."""
    y = 740
    commands = ["BT", "/F1 11 Tf"]
    for raw_line in lines:
        safe = (
            raw_line.encode("latin-1", "replace")
            .decode("latin-1")
            .replace("\\", "\\\\")
            .replace("(", "\\(")
            .replace(")", "\\)")
        )
        commands.append(f"1 0 0 1 56 {y} Tm ({safe}) Tj")
        y -= 18
        if y < 70:
            break
    commands.append("ET")
    stream = "\n".join(commands).encode("latin-1")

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
    buf.extend(
        f"trailer\n<< /Size {len(objs) + 1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode("latin-1")
    )
    return bytes(buf)


DEMO_COHORT = [
    {
        "username": "student1",
        "display_name": "Arjun Kumar",
        "roll_number": "7376231CS115",
        "days_ago": 1,
        "lc": {"handle": "arjun_lc", "total": 210, "easy": 92, "med": 96, "hard": 22, "streak": 14, "max_streak": 29, "active": 98, "rating": 1742, "contests": 11, "rank": 38420},
        "gh": {"handle": "arjun-dev", "repos": 18, "stars": 42, "forks": 9, "followers": 34, "following": 20, "gists": 3, "langs": ["Python", "TypeScript", "SQL"]},
        "hr": {"handle": "arjun_hr", "score": 1850.0, "level": 5, "badges": 10, "py": 620.0, "java": 420.0, "ps": 810.0, "py_s": 5, "java_s": 4, "ps_s": 5, "sql_s": 4},
        "cf": {"handle": "arjun_cf", "rating": 1480, "max_rating": 1525, "rank": "specialist", "max_rank": "specialist", "solved": 145, "contests": 16},
        "resume": {
            "filename": "arjun_kumar_resume.pdf",
            "role": "Backend Software Engineer",
            "proof_score": 88,
            "skills": ["Python", "FastAPI", "PostgreSQL", "Docker", "Redis", "TypeScript"],
            "summary": "Backend-focused CS undergrad with production FastAPI services, TTL scraper caching, and strong DSA consistency (210 LeetCode solved, Specialist on Codeforces).",
            "roles": [
                {"role": "Backend Engineer", "match_score": 88, "reasoning": "Strong Python, FastAPI, PostgreSQL, and distributed task experience backed by public repos."},
                {"role": "Full-Stack Developer", "match_score": 82, "reasoning": "Delivered TypeScript + React portals alongside REST APIs."},
                {"role": "Software Engineer (SDE)", "match_score": 79, "reasoning": "Solid DSA foundation across LeetCode and Codeforces contests."},
            ],
            "verifications": [
                {"project_title": "FastAPI Monitoring Portal", "status": "verified", "matched_repo": "arjun-dev/monitoring-portal", "repo_url": "https://github.com/arjun-dev/monitoring-portal", "reason": "Verified public Python/FastAPI repo matching resume architecture."},
                {"project_title": "Distributed Task Queue", "status": "verified", "matched_repo": "arjun-dev/redis-worker", "repo_url": "https://github.com/arjun-dev/redis-worker", "reason": "Verified Redis worker implementation in recent GitHub commits."},
            ],
            "gaps": ["Add Kubernetes deployment manifests", "Document load-testing benchmarks"],
            "bullets": [
                "Reduced GitHub/LeetCode sync latency by 68% using a 30-minute TTL in-memory cache and background scheduler.",
                "Built RBAC-secured FastAPI endpoints handling PDF resume parsing and PostgreSQL persistence.",
            ],
        },
        "interview": {
            "role": "Backend Software Engineer",
            "difficulty": "medium",
            "overall": 84,
            "technical": 86,
            "communication": 82,
            "summary": "Clear explanation of TTL caching, FastAPI dependency guards, and PostgreSQL indexing tradeoffs.",
            "strengths": ["Strong API rate-limit mitigation design", "Concise structured trade-off reasoning"],
            "improvements": ["Provide concrete P95 latency numbers under load"],
        },
        "submission": {
            "title": "CampusConnect FastAPI Telemetry Engine",
            "description": "Built a multi-platform coding analytics backend using FastAPI, SQLAlchemy, and TTL caching.",
            "caption": "Shipped CampusConnect Telemetry Engine — syncing GitHub, LeetCode, Codeforces & HackerRank without exhausting API rate limits.",
            "strategy": "Post Tuesday 9:30 AM IST with an architecture diagram highlighting TTL cache hit rates.",
        },
    },
    {
        "username": "student2",
        "display_name": "Divya Subramanian",
        "roll_number": "7376231CS102",
        "days_ago": 0,
        "lc": {"handle": "divya_codes", "total": 310, "easy": 110, "med": 152, "hard": 48, "streak": 21, "max_streak": 42, "active": 140, "rating": 1915, "contests": 19, "rank": 15200},
        "gh": {"handle": "divya-subra", "repos": 24, "stars": 78, "forks": 16, "followers": 61, "following": 25, "gists": 5, "langs": ["TypeScript", "Python", "Go", "PostgreSQL"]},
        "hr": {"handle": "divya_hr", "score": 2140.0, "level": 6, "badges": 12, "py": 780.0, "java": 540.0, "ps": 820.0, "py_s": 5, "java_s": 5, "ps_s": 5, "sql_s": 5},
        "cf": {"handle": "divya_cf", "rating": 1640, "max_rating": 1685, "rank": "expert", "max_rank": "expert", "solved": 260, "contests": 24},
        "resume": {
            "filename": "divya_subramanian_cv.pdf",
            "role": "Software Development Engineer",
            "proof_score": 93,
            "skills": ["Go", "Python", "TypeScript", "React", "PostgreSQL", "AWS"],
            "summary": "Top cohort competitive programmer (CF Expert, 310 LeetCode) with 24 public repos spanning distributed caching and full-stack TypeScript.",
            "roles": [
                {"role": "Software Engineer (SDE)", "match_score": 93, "reasoning": "Exceptional competitive programming ratings paired with systems repos in Go & Python."},
                {"role": "Backend Engineer", "match_score": 89, "reasoning": "Production database optimization and cloud deployment experience."},
                {"role": "Full-Stack Developer", "match_score": 84, "reasoning": "Ships clean React + TypeScript dashboards."},
            ],
            "verifications": [
                {"project_title": "Concurrent URL Indexer", "status": "verified", "matched_repo": "divya-subra/go-indexer", "repo_url": "https://github.com/divya-subra/go-indexer", "reason": "Verified active Go repository with benchmarks and README."},
            ],
            "gaps": ["Highlight internship mentorship metrics"],
            "bullets": ["Scaled concurrent crawler throughput to 4,200 pages/min using bounded Go worker pools."],
        },
        "interview": {
            "role": "Software Development Engineer",
            "difficulty": "hard",
            "overall": 91,
            "technical": 93,
            "communication": 88,
            "summary": "Outstanding algorithmic clarity and clean Go concurrency bottleneck analysis.",
            "strengths": ["Tight time/space complexity derivations", "Practical deadlock prevention strategies"],
            "improvements": ["Expand briefly on production observability tooling"],
        },
    },
    {
        "username": "student3",
        "display_name": "Karthik Raja",
        "roll_number": "7376231CS103",
        "days_ago": 2,
        "lc": {"handle": "karthik_r", "total": 175, "easy": 82, "med": 78, "hard": 15, "streak": 9, "max_streak": 18, "active": 84, "rating": 1590, "contests": 8, "rank": 54100},
        "gh": {"handle": "karthik-ui", "repos": 16, "stars": 34, "forks": 7, "followers": 27, "following": 19, "gists": 2, "langs": ["TypeScript", "React", "JavaScript", "CSS"]},
        "hr": {"handle": "karthik_hr", "score": 1120.0, "level": 4, "badges": 7, "py": 310.0, "java": 380.0, "ps": 430.0, "py_s": 3, "java_s": 4, "ps_s": 4, "sql_s": 4},
        "cf": {"handle": "karthik_cf", "rating": 1310, "max_rating": 1355, "rank": "pupil", "max_rank": "pupil", "solved": 98, "contests": 12},
        "resume": {
            "filename": "karthik_raja_resume.pdf",
            "role": "Frontend / Full-Stack Engineer",
            "proof_score": 82,
            "skills": ["React", "TypeScript", "Tailwind CSS", "Node.js", "PostgreSQL"],
            "summary": "Frontend-oriented full-stack engineer focused on accessible React component libraries, route code-splitting, and Node/FastAPI integration.",
            "roles": [
                {"role": "Frontend Engineer", "match_score": 89, "reasoning": "Strong React, TypeScript, and Tailwind architecture across 16 repos."},
                {"role": "Full-Stack Developer", "match_score": 83, "reasoning": "Connects REST APIs and PostgreSQL cleanly."},
            ],
            "verifications": [
                {"project_title": "Design System Kit", "status": "verified", "matched_repo": "karthik-ui/radix-kit", "repo_url": "https://github.com/karthik-ui/radix-kit", "reason": "Verified TypeScript component library with 34 stars."},
            ],
            "gaps": ["Add automated Playwright E2E test coverage"],
            "bullets": ["Cut initial React bundle payload by 48% using Vite manualChunks and route lazy loading."],
        },
        "interview": {
            "role": "Frontend Engineer",
            "difficulty": "medium",
            "overall": 82,
            "technical": 81,
            "communication": 84,
            "summary": "Strong React rendering & state lifecycle answers; solid bundle optimization breakdown.",
            "strengths": ["Clear Core Web Vitals optimization knowledge"],
            "improvements": ["Deepen WebSocket state reconciliation edge cases"],
        },
    },
    {
        "username": "student4",
        "display_name": "Sneha Priya",
        "roll_number": "7376231CS104",
        "days_ago": 1,
        "lc": {"handle": "snehap_lc", "total": 248, "easy": 94, "med": 122, "hard": 32, "streak": 11, "max_streak": 24, "active": 112, "rating": 1795, "contests": 14, "rank": 29400},
        "gh": {"handle": "sneha-priya", "repos": 12, "stars": 26, "forks": 5, "followers": 22, "following": 14, "gists": 2, "langs": ["C++", "Python", "SQL"]},
        "hr": {"handle": "sneha_hr", "score": 1490.0, "level": 5, "badges": 9, "py": 520.0, "java": 410.0, "ps": 560.0, "py_s": 5, "java_s": 4, "ps_s": 5, "sql_s": 4},
        "cf": {"handle": "sneha_cf", "rating": 1545, "max_rating": 1580, "rank": "specialist", "max_rank": "specialist", "solved": 195, "contests": 19},
        "resume": {
            "filename": "sneha_priya_resume.pdf",
            "role": "Software Engineer (DSA & Systems)",
            "proof_score": 85,
            "skills": ["C++", "Python", "SQL", "FastAPI", "Git"],
            "summary": "Strong algorithmic problem solver (248 LeetCode, CF Specialist 1545) with clean C++ and Python automation projects.",
            "roles": [
                {"role": "Software Engineer (SDE)", "match_score": 88, "reasoning": "Consistent Top-10% contest performance across LeetCode and Codeforces."},
                {"role": "Backend Engineer", "match_score": 78, "reasoning": "Solid Python/SQL scripting fundamentals."},
            ],
            "verifications": [
                {"project_title": "Graph Visualizer CLI", "status": "verified", "matched_repo": "sneha-priya/graph-viz", "repo_url": "https://github.com/sneha-priya/graph-viz", "reason": "Verified C++/Python algorithm visualization repo."},
            ],
            "gaps": ["Ship one deployed full-stack cloud web service"],
            "bullets": ["Implemented shortest-path & max-flow benchmark suite across 15+ graph topologies in C++20."],
        },
        "interview": {
            "role": "Software Engineer",
            "difficulty": "medium",
            "overall": 86,
            "technical": 89,
            "communication": 83,
            "summary": "Very strong dynamic programming and graph complexity reasoning.",
            "strengths": ["Fast edge-case identification in coding walkthroughs"],
            "improvements": ["Add system architecture scale estimation examples"],
        },
    },
    {
        "username": "student5",
        "display_name": "Vikram Aditya",
        "roll_number": "7376231CS105",
        "days_ago": 3,
        "lc": {"handle": "vikram_ad", "total": 142, "easy": 70, "med": 60, "hard": 12, "streak": 4, "max_streak": 15, "active": 68, "rating": 1510, "contests": 6, "rank": 68900},
        "gh": {"handle": "vikram-cloud", "repos": 19, "stars": 39, "forks": 11, "followers": 29, "following": 16, "gists": 4, "langs": ["Python", "Shell", "Dockerfile", "Go"]},
        "hr": {"handle": "vikram_hr", "score": 980.0, "level": 4, "badges": 6, "py": 440.0, "java": 210.0, "ps": 330.0, "py_s": 4, "java_s": 3, "ps_s": 3, "sql_s": 4},
        "cf": {"handle": "vikram_cf", "rating": 1240, "max_rating": 1275, "rank": "pupil", "max_rank": "pupil", "solved": 72, "contests": 9},
        "resume": {
            "filename": "vikram_aditya_devops.pdf",
            "role": "Cloud / Backend Engineer",
            "proof_score": 80,
            "skills": ["Docker", "FastAPI", "PostgreSQL", "Linux", "GitHub Actions", "AWS"],
            "summary": "Infrastructure-oriented backend builder automating multi-container FastAPI + Postgres deployments and CI/CD pipelines.",
            "roles": [
                {"role": "DevOps / Cloud Engineer", "match_score": 86, "reasoning": "Docker Compose, Nginx reverse proxy, and GitHub Actions automation verified in repos."},
                {"role": "Backend Engineer", "match_score": 80, "reasoning": "Solid FastAPI and PostgreSQL deployment experience."},
            ],
            "verifications": [
                {"project_title": "Zero-Downtime Compose Stack", "status": "verified", "matched_repo": "vikram-cloud/compose-ops", "repo_url": "https://github.com/vikram-cloud/compose-ops", "reason": "Verified Docker + Nginx + CI workflow repo."},
            ],
            "gaps": ["Add Terraform IaC module examples"],
            "bullets": ["Automated container health checks and GitHub Actions CI builds cutting deploy regression time by 55%."],
        },
    },
    {
        "username": "student6",
        "display_name": "Ananya Krishnan",
        "roll_number": "7376231CS106",
        "days_ago": 2,
        "lc": {"handle": "ananya_ml", "total": 128, "easy": 64, "med": 54, "hard": 10, "streak": 6, "max_streak": 14, "active": 59, "rating": 1470, "contests": 5, "rank": 74300},
        "gh": {"handle": "ananya-ai", "repos": 14, "stars": 44, "forks": 8, "followers": 31, "following": 22, "gists": 1, "langs": ["Python", "Jupyter Notebook", "SQL"]},
        "hr": {"handle": "ananya_hr", "score": 1050.0, "level": 4, "badges": 7, "py": 510.0, "java": 190.0, "ps": 350.0, "py_s": 5, "java_s": 2, "ps_s": 3, "sql_s": 5},
        "cf": None,
        "resume": {
            "filename": "ananya_krishnan_ai.pdf",
            "role": "ML / Data Engineer",
            "proof_score": 79,
            "skills": ["Python", "Pandas", "FastAPI", "SQL", "Machine Learning", "PyPDF2"],
            "summary": "Data & AI builder creating Pandas cohort segmentation pipelines and LLM-assisted document classification workflows.",
            "roles": [
                {"role": "ML / Data Engineer", "match_score": 85, "reasoning": "Demonstrated Pandas, NLP extraction, and Python model-serving APIs."},
                {"role": "Backend Engineer", "match_score": 76, "reasoning": "Built FastAPI inference wrappers cleanly."},
            ],
            "verifications": [
                {"project_title": "Admissions Cohort Classifier", "status": "verified", "matched_repo": "ananya-ai/cohort-segments", "repo_url": "https://github.com/ananya-ai/cohort-segments", "reason": "Verified Pandas segmentation pipeline repository."},
            ],
            "gaps": ["Add Codeforces or extra medium-level LeetCode practice"],
            "bullets": ["Processed 1,000+ admissions rows into 6 actionable geographic/academic cohorts via Pandas pipelines."],
        },
        "interview": {
            "role": "ML Engineer",
            "difficulty": "medium",
            "overall": 80,
            "technical": 79,
            "communication": 82,
            "summary": "Clear framing of feature engineering, deterministic fallbacks, and JSON prompt validation.",
            "strengths": ["Practical schema-validation mindset for LLM outputs"],
            "improvements": ["Review vector index quantization basics"],
        },
    },
    {
        "username": "student7",
        "display_name": "Rohan Nair",
        "roll_number": "7376231CS107",
        "days_ago": 4,
        "lc": {"handle": "rohan_nair", "total": 96, "easy": 55, "med": 35, "hard": 6, "streak": 3, "max_streak": 11, "active": 44, "rating": 1410, "contests": 4, "rank": 92000},
        "gh": {"handle": "rohan-nair7", "repos": 11, "stars": 15, "forks": 3, "followers": 14, "following": 15, "gists": 1, "langs": ["Java", "Spring Boot", "React", "SQL"]},
        "hr": {"handle": "rohan_hr", "score": 760.0, "level": 3, "badges": 5, "py": 180.0, "java": 340.0, "ps": 240.0, "py_s": 3, "java_s": 4, "ps_s": 3, "sql_s": 4},
        "cf": {"handle": "rohan_cf", "rating": 1180, "max_rating": 1210, "rank": "newbie", "max_rank": "pupil", "solved": 52, "contests": 6},
        "resume": {
            "filename": "rohan_nair_sde.pdf",
            "role": "Java / Full-Stack Developer",
            "proof_score": 74,
            "skills": ["Java", "Spring Boot", "React", "PostgreSQL", "SQL"],
            "summary": "Full-stack Java + React developer focused on e-commerce inventory APIs and relational SQL schemas.",
            "roles": [
                {"role": "Backend Java Developer", "match_score": 81, "reasoning": "Spring Boot + PostgreSQL CRUD and auth workflows backed by public repos."},
                {"role": "Full-Stack Developer", "match_score": 77, "reasoning": "React frontend integration experience."},
            ],
            "verifications": [
                {"project_title": "Inventory Order API", "status": "verified", "matched_repo": "rohan-nair7/order-service", "repo_url": "https://github.com/rohan-nair7/order-service", "reason": "Verified Spring Boot project repository."},
            ],
            "gaps": ["Increase LeetCode medium problem volume past 80"],
            "bullets": ["Designed transactional checkout endpoints with role-based access control in Spring Boot."],
        },
    },
    {
        "username": "student8",
        "display_name": "Meera Lakshmi",
        "roll_number": "7376231CS108",
        "days_ago": 10,
        "lc": {"handle": "meera_l", "total": 82, "easy": 50, "med": 28, "hard": 4, "streak": 0, "max_streak": 9, "active": 36, "rating": 1365, "contests": 3, "rank": 112000},
        "gh": {"handle": "meera-lakshmi", "repos": 8, "stars": 11, "forks": 2, "followers": 10, "following": 12, "gists": 0, "langs": ["Python", "JavaScript", "HTML"]},
        "hr": {"handle": "meera_hr", "score": 640.0, "level": 3, "badges": 4, "py": 260.0, "java": 140.0, "ps": 240.0, "py_s": 4, "java_s": 2, "ps_s": 3, "sql_s": 3},
        "cf": None,
        "resume": {
            "filename": "meera_lakshmi_cv.pdf",
            "role": "Junior Python Developer",
            "proof_score": 69,
            "skills": ["Python", "JavaScript", "SQL", "HTML"],
            "summary": "Python & web development student building REST utilities and preparing for placement coding rounds.",
            "roles": [
                {"role": "Associate Software Engineer", "match_score": 73, "reasoning": "Good starter Python & SQL scores; needs fresher streak consistency."},
            ],
            "verifications": [
                {"project_title": "Campus Notes Portal", "status": "verified", "matched_repo": "meera-lakshmi/notes-hub", "repo_url": "https://github.com/meera-lakshmi/notes-hub", "reason": "Verified public student web repository."},
            ],
            "gaps": ["Resume daily coding streak (inactive 10 days)", "Add a database-backed backend project"],
            "bullets": ["Built a searchable semester notes web portal with Python backend filtering."],
        },
        "alert": {
            "type": "Inactive Student",
            "severity": "medium",
            "days": 10,
            "platforms": "LeetCode, GitHub",
            "status": "active",
        },
    },
    {
        "username": "student9",
        "display_name": "Pranav Siddharth",
        "roll_number": "7376231CS109",
        "days_ago": 18,
        "lc": {"handle": "pranav_s9", "total": 45, "easy": 32, "med": 12, "hard": 1, "streak": 0, "max_streak": 6, "active": 21, "rating": None, "contests": 1, "rank": 165000},
        "gh": {"handle": "pranav-s9", "repos": 4, "stars": 3, "forks": 0, "followers": 4, "following": 6, "gists": 0, "langs": ["C++", "Python"]},
        "hr": None,
        "cf": None,
        "resume": None,
        "alert": {
            "type": "Inactive Student",
            "severity": "high",
            "days": 18,
            "platforms": "LeetCode, GitHub",
            "status": "active",
        },
    },
    {
        "username": "student10",
        "display_name": "Harini Venkat",
        "roll_number": "7376231CS110",
        "days_ago": 12,
        "lc": {"handle": "harini_v", "total": 63, "easy": 44, "med": 17, "hard": 2, "streak": 0, "max_streak": 7, "active": 28, "rating": None, "contests": 2, "rank": 141000},
        "gh": None,
        "hr": {"handle": "harini_hr", "score": 490.0, "level": 2, "badges": 3, "py": 210.0, "java": 110.0, "ps": 170.0, "py_s": 3, "java_s": 2, "ps_s": 2, "sql_s": 3},
        "cf": None,
        "resume": None,
        "alert": {
            "type": "Missing GitHub Profile",
            "severity": "medium",
            "days": 12,
            "platforms": "GitHub",
            "status": "active",
        },
    },
]


def ensure_demo_cohort_populated(db: Session, force: bool = False) -> bool:
    """Populate realistic cohort data for student1..student10 when empty or forced."""
    has_profiles = db.query(LeetCodeProfile).count() > 0
    has_resumes = db.query(StudentResume).count() > 0
    if not force and has_profiles and has_resumes:
        return False

    now = datetime.utcnow()

    for entry in DEMO_COHORT:
        uname = entry["username"]
        ts = now - timedelta(days=entry["days_ago"])

        user = db.query(User).filter(User.username == uname).first()
        if user and (user.display_name.startswith("Student ") or force):
            user.display_name = entry["display_name"]
            user.roll_number = entry["roll_number"]

        lc_data = entry.get("lc")
        if lc_data and not db.query(LeetCodeProfile).filter(LeetCodeProfile.username == uname).first():
            db.add(
                LeetCodeProfile(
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
            )

        gh_data = entry.get("gh")
        if gh_data and not db.query(GitHubProfile).filter(GitHubProfile.username == uname).first():
            db.add(
                GitHubProfile(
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
                    last_updated=ts,
                )
            )

        hr_data = entry.get("hr")
        if hr_data and not db.query(HackerRankProfile).filter(HackerRankProfile.username == uname).first():
            db.add(
                HackerRankProfile(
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
            )

        cf_data = entry.get("cf")
        if cf_data and not db.query(CodeforcesProfile).filter(CodeforcesProfile.username == uname).first():
            db.add(
                CodeforcesProfile(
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
            )

        res_data = entry.get("resume")
        if res_data and not db.query(StudentResume).filter(StudentResume.username == uname).first():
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
            db.add(
                StudentResume(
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
            )

        iv_data = entry.get("interview")
        if iv_data and db.query(MockInterview).filter(MockInterview.username == uname).count() == 0:
            db.add(
                MockInterview(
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
            )

        alert_data = entry.get("alert")
        if alert_data and not db.query(Alert).filter(Alert.username == uname).first():
            db.add(
                Alert(
                    username=uname,
                    student_name=entry["display_name"],
                    roll_number=entry["roll_number"],
                    alert_type=alert_data["type"],
                    severity=alert_data["severity"],
                    days_inactive=alert_data["days"],
                    last_activity=ts.strftime("%Y-%m-%d"),
                    platforms_affected=alert_data["platforms"],
                    status=alert_data["status"],
                )
            )

        sub_data = entry.get("submission")
        if sub_data and db.query(ProjectSubmission).filter(ProjectSubmission.username == uname).count() == 0:
            db.add(
                ProjectSubmission(
                    username=uname,
                    title=sub_data["title"],
                    description=sub_data["description"],
                    upload_method="text",
                    ai_caption=sub_data["caption"],
                    ai_posting_strategy=sub_data["strategy"],
                    created_at=ts,
                )
            )

    db.commit()
    return True
