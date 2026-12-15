from datetime import datetime
import io
import json
import os
import re
from typing import Optional

import httpx
import PyPDF2
from fastapi import APIRouter, Depends, File, Form, HTTPException, Response, UploadFile, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.auth import get_current_user, is_ephemeral_demo
from app.cache import scraper_cache
from app.demo_store import get_demo_store
from database import get_db
from models import (
    CodeforcesProfile,
    GitHubProfile,
    HackerRankProfile,
    LeetCodeProfile,
    StudentResume,
    User,
)
from scrapers import github_scraper

router = APIRouter(dependencies=[Depends(get_current_user)])

MAX_RESUME_BYTES = 5 * 1024 * 1024  # 5 MB
GITHUB_REPO_URL_RE = re.compile(r"https?://(?:www\.)?github\.com/([A-Za-z0-9_.-]+)/([A-Za-z0-9_.-]+)")


class ResumeChatRequest(BaseModel):
    question: str = Field(..., min_length=2, max_length=1000)
    target_role: Optional[str] = None


def _extract_pdf_text_and_github_links(pdf_bytes: bytes) -> tuple[str, list[tuple[str, str]]]:
    reader = PyPDF2.PdfReader(io.BytesIO(pdf_bytes))
    text_parts: list[str] = []
    repo_links: list[tuple[str, str]] = []
    seen_pairs: set[tuple[str, str]] = set()

    def _add_url(url: str) -> None:
        m = GITHUB_REPO_URL_RE.search(url)
        if m:
            owner, repo = m.group(1), m.group(2).rstrip(".,);")
            pair = (owner.lower(), repo.lower())
            if pair not in seen_pairs and owner.lower() not in {"topics", "orgs", "features", "settings"}:
                seen_pairs.add(pair)
                repo_links.append((owner, repo))

    for page in reader.pages:
        page_text = page.extract_text() or ""
        text_parts.append(page_text)
        _add_url(page_text)

        annots = page.get("/Annots")
        if annots:
            for annot_ref in annots:
                try:
                    annot = annot_ref.get_object()
                    action = annot.get("/A")
                    if action:
                        uri = action.get_object().get("/URI")
                        if uri:
                            _add_url(str(uri))
                except Exception:
                    continue

    return "\n".join(text_parts).strip(), repo_links[:10]


def _gather_platform_context(db: Session, username: str, use_demo_store: bool = False) -> tuple[dict, list[dict]]:
    if use_demo_store:
        store = get_demo_store()
        lc = store.lc.get(username)
        gh = store.gh.get(username)
        hr = store.hr.get(username)
        cf = store.cf.get(username)
    else:
        lc = db.query(LeetCodeProfile).filter(LeetCodeProfile.username == username).first()
        gh = db.query(GitHubProfile).filter(GitHubProfile.username == username).first()
        hr = db.query(HackerRankProfile).filter(HackerRankProfile.username == username).first()
        cf = db.query(CodeforcesProfile).filter(CodeforcesProfile.username == username).first()

    repos_summary: list[dict] = []
    if gh and isinstance(gh.full_data, dict):
        repos_summary = gh.full_data.get("repos_summary", []) or []

    context = {
        "leetcode": {
            "connected": lc is not None,
            "username": lc.leetcode_username if lc else None,
            "total_solved": lc.total_solved if lc else 0,
            "easy": lc.easy_solved if lc else 0,
            "medium": lc.medium_solved if lc else 0,
            "hard": lc.hard_solved if lc else 0,
            "contest_rating": lc.contest_rating if lc else None,
            "current_streak": lc.current_streak if lc else 0,
        },
        "github": {
            "connected": gh is not None,
            "username": gh.github_username if gh else None,
            "public_repos": gh.public_repos if gh else 0,
            "total_stars": gh.total_stars if gh else 0,
            "top_languages": gh.top_languages if gh else [],
            "repos_count_indexed": len(repos_summary),
        },
        "hackerrank": {
            "connected": hr is not None,
            "total_score": hr.total_score if hr else 0,
            "python_stars": hr.python_stars if hr else 0,
            "java_stars": hr.java_stars if hr else 0,
            "problem_solving_stars": hr.problem_solving_stars if hr else 0,
            "sql_stars": hr.sql_stars if hr else 0,
        },
        "codeforces": {
            "connected": cf is not None,
            "rating": cf.rating if cf else 0,
            "max_rating": cf.max_rating if cf else 0,
            "rank": cf.rank if cf else None,
            "problems_solved": cf.problems_solved if cf else 0,
        },
    }
    return context, repos_summary


def _verify_explicit_links(repo_links: list[tuple[str, str]]) -> list[dict]:
    results = []
    for owner, repo in repo_links:
        cache_key = f"github_repo:{owner.lower()}/{repo.lower()}"
        info, _ = scraper_cache.get_or_fetch(
            cache_key,
            lambda o=owner, r=repo: github_scraper.verify_repo_url(o, r),
        )
        results.append(info)
    return results


async def _call_gemini_resume_analysis(
    resume_text: str,
    platform_context: dict,
    repos_summary: list[dict],
    explicit_repo_checks: list[dict],
    target_role: str | None,
) -> dict:
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    model = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip()
    if not api_key:
        return _heuristic_resume_analysis(resume_text, platform_context, repos_summary, explicit_repo_checks, target_role)

    prompt = f"""You are a senior technical recruiter & career coach reviewing a student's resume alongside their VERIFIED coding platform profiles.

TARGET ROLE REQUESTED BY STUDENT: {target_role or "Auto-detect best matching software roles"}

RESUME TEXT:
{resume_text[:6000]}

VERIFIED CODING PLATFORM METRICS:
{json.dumps(platform_context, indent=2)}

CONNECTED GITHUB REPOSITORIES (up to 40):
{json.dumps(repos_summary[:40], indent=2)}

EXPLICIT GITHUB REPO LINKS FOUND IN RESUME PDF (live-checked):
{json.dumps(explicit_repo_checks, indent=2)}

TASKS:
1. Summarize the student's core technical background in 2-3 crisp sentences for a faculty/placement mentor.
2. Extract key technical skills found in the resume.
3. Recommend the TOP 3 suitable job roles with match_score (0-100) and concise reasoning referencing both resume projects and verified coding metrics.
4. Perform SOFT 3-tier verification on each project mentioned in the resume (do NOT reject private/internship projects—treat them fairly):
   - "verified": matched to a real public GitHub repo (via explicit link OR matching name/description/language in connected GitHub repos)
   - "unverified": no matching public repo found (note if it could be private/internship, or suggest linking repo)
   - "mismatch": matched repo exists or link is broken (404), OR repo language/content contradicts resume tech claims
5. List concrete skill_gaps (e.g. claims lacking platform proof OR strong platform stats omitted from resume) and 3 improved_bullets.
6. Compute proof_score (0-100) reflecting how strongly coding profiles + verifiable repos back up the resume.

Return ONLY valid JSON matching this exact structure:
{{
  "summary": "2-3 sentence overview",
  "key_skills": ["Skill1", "Skill2"],
  "recommended_roles": [
    {{"role": "Backend Engineer", "match_score": 82, "reasoning": "..."}}
  ],
  "project_verifications": [
    {{
      "project_title": "Project Name",
      "status": "verified",
      "matched_repo": "repo-name",
      "repo_url": "https://github.com/...",
      "reason": "..."
    }}
  ],
  "skill_gaps": ["..."],
  "improved_bullets": ["..."],
  "proof_score": 75
}}"""

    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
    async with httpx.AsyncClient(timeout=45.0) as client:
        resp = await client.post(
            url,
            headers={"Content-Type": "application/json"},
            json={
                "contents": [{"parts": [{"text": prompt}]}],
                "generationConfig": {"temperature": 0.3, "topP": 0.9, "maxOutputTokens": 4096},
            },
        )
    if resp.status_code != 200:
        raise HTTPException(status_code=500, detail=f"Gemini API error: status={resp.status_code} body={resp.text}")

    data = resp.json()
    text = data.get("candidates", [{}])[0].get("content", {}).get("parts", [{}])[0].get("text", "").strip()
    if text.startswith("```json"):
        text = text.split("```json", 1)[1].split("```", 1)[0].strip()
    elif text.startswith("```"):
        text = text.split("```", 1)[1].split("```", 1)[0].strip()

    try:
        parsed = json.loads(text)
    except json.JSONDecodeError:
        match = re.search(r"\{[\s\S]*\}", text)
        if not match:
            raise HTTPException(status_code=500, detail="Failed to parse AI resume analysis JSON")
        parsed = json.loads(match.group(0))

    parsed["analysis_mode"] = "ai"
    return parsed


def _heuristic_resume_analysis(
    resume_text: str,
    platform_context: dict,
    repos_summary: list[dict],
    explicit_repo_checks: list[dict],
    target_role: str | None,
) -> dict:
    """Deterministic fallback when GEMINI_API_KEY is not configured locally."""
    lower = resume_text.lower()
    known_skills = [
        "Python", "Java", "JavaScript", "TypeScript", "React", "FastAPI", "Spring Boot",
        "SQL", "PostgreSQL", "Docker", "Kubernetes", "AWS", "C++", "Node.js", "Machine Learning",
    ]
    extracted_skills = [s for s in known_skills if s.lower() in lower]
    if not extracted_skills:
        extracted_skills = list(platform_context["github"].get("top_languages") or ["Problem Solving"])

    lc_solved = platform_context["leetcode"]["total_solved"]
    cf_rating = platform_context["codeforces"]["rating"]
    gh_repos = platform_context["github"]["public_repos"]

    backend_score = min(95, 45 + (15 if "Python" in extracted_skills or "Java" in extracted_skills else 0) + (15 if "SQL" in extracted_skills or "PostgreSQL" in extracted_skills else 0) + min(20, lc_solved // 10))
    fullstack_score = min(95, 40 + (20 if "React" in extracted_skills or "JavaScript" in extracted_skills else 0) + min(20, gh_repos * 2))
    sde_score = min(95, 40 + min(30, lc_solved // 5) + min(25, cf_rating // 80))

    recommended_roles = sorted(
        [
            {"role": "Backend Software Engineer", "match_score": backend_score, "reasoning": "Based on backend languages, database keywords, and problem-solving activity."},
            {"role": "Full-Stack Developer", "match_score": fullstack_score, "reasoning": "Based on frontend/API stack keywords and connected GitHub repositories."},
            {"role": "SDE-1 / Competitive Programmer", "match_score": sde_score, "reasoning": f"Supported by {lc_solved} LeetCode solved and {cf_rating} Codeforces rating."},
        ],
        key=lambda r: r["match_score"],
        reverse=True,
    )

    verifications = []
    for check in explicit_repo_checks:
        if check.get("exists") is True:
            lang = check.get("language")
            mismatch = bool(lang and lang.lower() not in lower and len(extracted_skills) > 0)
            verifications.append(
                {
                    "project_title": check.get("repo"),
                    "status": "mismatch" if mismatch else "verified",
                    "matched_repo": check.get("full_name") or check.get("repo"),
                    "repo_url": check.get("url"),
                    "reason": (
                        f"Repo exists ({lang}), but primary language '{lang}' wasn't emphasized in resume text."
                        if mismatch
                        else f"Verified live GitHub repository ({lang or 'code'}, {check.get('stars', 0)} stars)."
                    ),
                }
            )
        elif check.get("exists") is False:
            verifications.append(
                {
                    "project_title": check.get("repo"),
                    "status": "mismatch",
                    "matched_repo": f"{check.get('owner')}/{check.get('repo')}",
                    "repo_url": check.get("url"),
                    "reason": "GitHub repository URL in resume returned 404 Not Found.",
                }
            )

    if not verifications and repos_summary:
        for repo in repos_summary[:3]:
            name = repo.get("name") or ""
            if name and (name.lower() in lower or (repo.get("language") or "").lower() in lower):
                verifications.append(
                    {
                        "project_title": name,
                        "status": "verified",
                        "matched_repo": name,
                        "repo_url": repo.get("url"),
                        "reason": f"Matched connected GitHub repository ({repo.get('language') or 'Repository'}).",
                    }
                )

    if not verifications:
        verifications.append(
            {
                "project_title": "Resume Projects",
                "status": "unverified",
                "matched_repo": None,
                "repo_url": None,
                "reason": "No explicit GitHub repository links matched in resume. Add public repo links for personal projects (skip private/internship work).",
            }
        )

    gaps = []
    if not platform_context["github"]["connected"]:
        gaps.append("Connect your GitHub profile so projects mentioned on your resume can be automatically verified.")
    if lc_solved > 50 and "leetcode" not in lower:
        gaps.append(f"You solved {lc_solved} LeetCode problems—quantify this achievement on your resume.")
    if not explicit_repo_checks:
        gaps.append("Include clickable GitHub repository links next to your personal projects.")

    verified_count = sum(1 for v in verifications if v["status"] == "verified")
    proof_score = min(
        100,
        30
        + (20 if platform_context["github"]["connected"] else 0)
        + (15 if platform_context["leetcode"]["connected"] else 0)
        + (10 if platform_context["codeforces"]["connected"] else 0)
        + min(25, verified_count * 15),
    )

    role_label = target_role or recommended_roles[0]["role"]
    return {
        "summary": f"Candidate highlights {', '.join(extracted_skills[:5])}. Best aligned with {role_label} ({recommended_roles[0]['match_score']}% fit).",
        "key_skills": extracted_skills,
        "recommended_roles": recommended_roles,
        "project_verifications": verifications,
        "skill_gaps": gaps or ["Resume aligns well with connected coding profiles."],
        "improved_bullets": [
            "Quantify impact with concrete metrics (latency reduction, users served, or test coverage).",
            "Add live GitHub repository and deployment links for your top 2 technical projects.",
            "Include verified coding milestones (LeetCode problem count, Codeforces rating, or open-source stars).",
        ],
        "proof_score": proof_score,
        "analysis_mode": "heuristic",
    }


def _to_resume_dto(record: StudentResume) -> dict:
    return {
        "username": record.username,
        "original_filename": record.original_filename,
        "file_size": record.file_size,
        "target_role": record.target_role,
        "summary": record.summary,
        "key_skills": record.key_skills or [],
        "recommended_roles": record.recommended_roles or [],
        "project_verifications": record.project_verifications or [],
        "skill_gaps": record.skill_gaps or [],
        "improved_bullets": record.improved_bullets or [],
        "proof_score": record.proof_score or 0,
        "analysis_mode": record.analysis_mode or "ai",
        "uploaded_at": record.uploaded_at.isoformat() if record.uploaded_at else "",
    }


def _authorize_resume_access(current_user: User, target_username: str, db: Session) -> None:
    if current_user.username == target_username:
        return
    if current_user.role != "TEACHER":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
    if is_ephemeral_demo(current_user):
        if target_username not in get_demo_store().users:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
        return
    target = db.query(User).filter(User.username == target_username).first()
    if target and bool(target.is_demo) != bool(current_user.is_demo):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")


def _load_resume_record(db: Session, current_user: User, username: str):
    if is_ephemeral_demo(current_user):
        return get_demo_store().resumes.get(username)
    return db.query(StudentResume).filter(StudentResume.username == username).first()


@router.post("/upload")
async def upload_and_analyze_resume(
    file: UploadFile = File(...),
    target_role: Optional[str] = Form(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF resumes are allowed")

    pdf_bytes = await file.read()
    if len(pdf_bytes) > MAX_RESUME_BYTES:
        raise HTTPException(status_code=400, detail="Resume PDF must be 5 MB or smaller")
    if not pdf_bytes.startswith(b"%PDF-"):
        raise HTTPException(status_code=400, detail="Invalid PDF file content")

    try:
        resume_text, repo_links = _extract_pdf_text_and_github_links(pdf_bytes)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Could not read PDF file: {e}")

    if len(resume_text) < 40:
        raise HTTPException(status_code=400, detail="Could not extract readable text from the PDF resume")

    platform_context, repos_summary = _gather_platform_context(
        db, current_user.username, use_demo_store=is_ephemeral_demo(current_user)
    )
    explicit_repo_checks = _verify_explicit_links(repo_links)

    analysis = await _call_gemini_resume_analysis(
        resume_text=resume_text,
        platform_context=platform_context,
        repos_summary=repos_summary,
        explicit_repo_checks=explicit_repo_checks,
        target_role=target_role.strip() if target_role else None,
    )

    now = datetime.utcnow()
    if is_ephemeral_demo(current_user):
        return {
            "username": current_user.username,
            "original_filename": file.filename,
            "file_size": len(pdf_bytes),
            "target_role": target_role.strip() if target_role else None,
            "summary": analysis.get("summary", ""),
            "key_skills": analysis.get("key_skills", []),
            "recommended_roles": analysis.get("recommended_roles", []),
            "project_verifications": analysis.get("project_verifications", []),
            "skill_gaps": analysis.get("skill_gaps", []),
            "improved_bullets": analysis.get("improved_bullets", []),
            "proof_score": int(analysis.get("proof_score", 0)),
            "analysis_mode": analysis.get("analysis_mode", "ai"),
            "uploaded_at": now.isoformat(),
            "ephemeral": True,
        }

    record = db.query(StudentResume).filter(StudentResume.username == current_user.username).first()
    if not record:
        record = StudentResume(username=current_user.username)
        db.add(record)

    record.original_filename = file.filename
    record.file_size = len(pdf_bytes)
    record.pdf_data = pdf_bytes
    record.extracted_text = resume_text[:12000]
    record.target_role = target_role.strip() if target_role else None
    record.summary = analysis.get("summary", "")
    record.key_skills = analysis.get("key_skills", [])
    record.recommended_roles = analysis.get("recommended_roles", [])
    record.project_verifications = analysis.get("project_verifications", [])
    record.skill_gaps = analysis.get("skill_gaps", [])
    record.improved_bullets = analysis.get("improved_bullets", [])
    record.proof_score = int(analysis.get("proof_score", 0))
    record.analysis_mode = analysis.get("analysis_mode", "ai")
    record.uploaded_at = now

    db.commit()
    db.refresh(record)
    return _to_resume_dto(record)


@router.get("/my")
def get_my_resume(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    record = _load_resume_record(db, current_user, current_user.username)
    if not record:
        raise HTTPException(status_code=404, detail="No resume uploaded yet")
    return _to_resume_dto(record)


@router.get("/{username}")
def get_student_resume(
    username: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _authorize_resume_access(current_user, username, db)
    record = _load_resume_record(db, current_user, username)
    if not record:
        raise HTTPException(status_code=404, detail="Student has not uploaded a resume yet")
    return _to_resume_dto(record)


@router.get("/{username}/file")
def download_student_resume(
    username: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _authorize_resume_access(current_user, username, db)
    record = _load_resume_record(db, current_user, username)
    if not record:
        raise HTTPException(status_code=404, detail="Student resume file not found")

    safe_name = re.sub(r"[^A-Za-z0-9._-]", "_", record.original_filename or f"{username}_resume.pdf")
    return Response(
        content=record.pdf_data,
        media_type="application/pdf",
        headers={"Content-Disposition": f'inline; filename="{safe_name}"'},
    )


@router.post("/chat")
async def chat_with_resume_bot(
    request: ResumeChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    use_demo = is_ephemeral_demo(current_user)
    record = _load_resume_record(db, current_user, current_user.username)
    if not record:
        raise HTTPException(status_code=400, detail="Please upload your resume PDF first before chatting with the bot")

    platform_context, _ = _gather_platform_context(db, current_user.username, use_demo_store=use_demo)
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    model = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip()

    if not api_key:
        top_role = (record.recommended_roles or [{}])[0].get("role", "Software Engineer")
        return {
            "answer": (
                f"Based on your uploaded resume ({record.original_filename}) and verified profiles "
                f"(Proof Score: {record.proof_score}/100, Top Fit: {request.target_role or top_role}), "
                f"focus on addressing: {'; '.join(record.skill_gaps or ['adding quantified project impact'])}."
            ),
            "analysis_mode": "heuristic",
        }

    prompt = f"""You are a helpful, honest technical career coach bot. Answer the student's question concisely using their uploaded resume and verified coding profiles.

TARGET ROLE: {request.target_role or record.target_role or "Best fit role"}
RESUME SUMMARY: {record.summary}
KEY SKILLS: {record.key_skills}
PROJECT VERIFICATIONS: {json.dumps(record.project_verifications or [])}
VERIFIED CODING PROFILES: {json.dumps(platform_context)}
RESUME EXCERPT:
{(record.extracted_text or '')[:3500]}

STUDENT QUESTION: {request.question}

Give specific, actionable advice grounded in their actual resume and GitHub/LeetCode/Codeforces/HackerRank numbers."""

    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
    async with httpx.AsyncClient(timeout=30.0) as client:
        resp = await client.post(
            url,
            headers={"Content-Type": "application/json"},
            json={
                "contents": [{"parts": [{"text": prompt}]}],
                "generationConfig": {"temperature": 0.5, "maxOutputTokens": 1024},
            },
        )
    if resp.status_code != 200:
        raise HTTPException(status_code=500, detail=f"Gemini API error: {resp.text}")

    data = resp.json()
    answer = data.get("candidates", [{}])[0].get("content", {}).get("parts", [{}])[0].get("text", "").strip()
    if not answer:
        raise HTTPException(status_code=500, detail="Empty response from Gemini API")

    return {"answer": answer, "analysis_mode": "ai"}
