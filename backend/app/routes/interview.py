from datetime import datetime
import json
import os
import re
from threading import Lock
from typing import Optional

import httpx
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.auth import get_current_user, is_ephemeral_demo
from app.demo_store import get_demo_store
from app.routes.resume import _gather_platform_context
from database import get_db
from models import MockInterview, StudentResume, User

router = APIRouter(dependencies=[Depends(get_current_user)])
_EPHEMERAL_LOCK = Lock()
_EPHEMERAL_SEQ = -1
_EPHEMERAL_INTERVIEWS: dict[int, MockInterview] = {}

STAGES = [
    "Project Deep Dive",
    "Core Stack & Architecture",
    "DSA & Problem Solving",
    "Adaptive Follow-Up",
    "Ownership & Behavioral",
]


class StartInterviewRequest(BaseModel):
    target_role: Optional[str] = None
    difficulty: str = Field(default="medium")
    total_questions: int = Field(default=5, ge=3, le=7)


class AnswerInterviewRequest(BaseModel):
    answer: str = Field(..., min_length=1, max_length=6000)


def _stage_for_index(idx: int) -> str:
    return STAGES[(idx - 1) % len(STAGES)]


def _to_interview_dto(item: MockInterview) -> dict:
    return {
        "id": item.id,
        "username": item.username,
        "target_role": item.target_role,
        "difficulty": item.difficulty,
        "total_questions": item.total_questions,
        "current_question_index": item.current_question_index,
        "status": item.status,
        "current_stage": item.current_stage,
        "current_question": item.current_question,
        "transcript": item.transcript or [],
        "overall_score": item.overall_score or 0,
        "technical_score": item.technical_score or 0,
        "communication_score": item.communication_score or 0,
        "strengths": item.strengths or [],
        "improvements": item.improvements or [],
        "summary": item.summary,
        "analysis_mode": item.analysis_mode or "ai",
        "created_at": item.created_at.isoformat() if item.created_at else "",
        "completed_at": item.completed_at.isoformat() if item.completed_at else None,
    }


def _build_candidate_snapshot(db: Session, username: str, use_demo_store: bool = False) -> dict:
    if use_demo_store:
        resume = get_demo_store().resumes.get(username)
    else:
        resume = db.query(StudentResume).filter(StudentResume.username == username).first()
    platform_context, repos_summary = _gather_platform_context(db, username, use_demo_store=use_demo_store)
    return {
        "has_resume": resume is not None,
        "summary": resume.summary if resume else None,
        "key_skills": (resume.key_skills or []) if resume else [],
        "recommended_roles": (resume.recommended_roles or []) if resume else [],
        "project_verifications": (resume.project_verifications or []) if resume else [],
        "resume_excerpt": (resume.extracted_text or "")[:3000] if resume else "",
        "platforms": platform_context,
        "github_repos": repos_summary[:10],
    }


async def _call_gemini_json(prompt: str, max_tokens: int = 1024) -> dict:
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    model = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip()
    if not api_key:
        raise RuntimeError("NO_GEMINI_KEY")

    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
    async with httpx.AsyncClient(timeout=35.0) as client:
        resp = await client.post(
            url,
            headers={"Content-Type": "application/json"},
            json={
                "contents": [{"parts": [{"text": prompt}]}],
                "generationConfig": {"temperature": 0.4, "topP": 0.9, "maxOutputTokens": max_tokens},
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
        return json.loads(text)
    except json.JSONDecodeError:
        match = re.search(r"\{[\s\S]*\}", text)
        if not match:
            raise HTTPException(status_code=500, detail="Failed to parse AI interview JSON")
        return json.loads(match.group(0))


def _heuristic_first_question(snapshot: dict, target_role: str) -> tuple[str, str]:
    skills = snapshot.get("key_skills") or []
    repos = snapshot.get("github_repos") or []
    if repos:
        repo_name = repos[0].get("name", "your latest GitHub project")
        return (
            f"Looking at your resume and your GitHub repository '{repo_name}', walk me through the core architecture and one tough engineering trade-off you made for a {target_role} workflow.",
            "heuristic",
        )
    if skills:
        return (
            f"You highlight {', '.join(skills[:3])} on your profile. Tell me about a technical project where you applied those skills and how you tested and scaled it for {target_role} responsibilities.",
            "heuristic",
        )
    return (
        f"To kick off this {target_role} interview, walk me through the most challenging software project you have built so far and the key design decisions you made.",
        "heuristic",
    )


def _heuristic_next_step(
    interview: MockInterview,
    snapshot: dict,
    answer: str,
    is_final: bool,
) -> dict:
    words = len(answer.split())
    score = 8 if words >= 25 else 6 if words >= 10 else 4
    feedback = (
        "Clear explanation with good technical detail."
        if words >= 25
        else "Good start; try adding concrete metrics, edge cases, and architectural trade-offs."
    )

    if is_final:
        all_scores = [item.get("score", 6) for item in (interview.transcript or [])] + [score]
        avg_10 = sum(all_scores) / len(all_scores)
        overall = min(100, int(round(avg_10 * 10)))
        return {
            "score": score,
            "feedback": feedback,
            "overall_score": overall,
            "technical_score": min(100, overall + 2),
            "communication_score": max(40, overall - 2),
            "strengths": [
                "Engaged clearly across the interview stages",
                "Connected answers to practical engineering concepts",
            ],
            "improvements": [
                "Quantify system impact (latency, throughput, or test coverage) in project deep dives",
                "Explicitly mention failure modes and time/space complexity trade-offs",
            ],
            "summary": f"Completed {interview.total_questions}-question {interview.target_role} mock interview with an overall score of {overall}/100.",
        }

    next_idx = interview.current_question_index + 1
    next_stage = _stage_for_index(next_idx)
    lc_solved = snapshot["platforms"]["leetcode"]["total_solved"]
    skills = snapshot.get("key_skills") or ["your primary backend stack"]

    if next_stage == "Core Stack & Architecture":
        next_q = f"In {', '.join(skills[:2])}, how would you structure authentication, input validation, and database indexing to keep latency low under load?"
    elif next_stage == "DSA & Problem Solving":
        next_q = f"With {lc_solved} LeetCode problems solved, explain how you would detect and handle rate limiting or sliding-window bursts efficiently in O(1) amortized time."
    elif next_stage == "Adaptive Follow-Up":
        next_q = "Thinking back to your previous answer, what happens if an external dependency or database times out mid-request, and how would you make that flow resilient?"
    else:
        next_q = "Tell me about a time a bug or production/demo failure caught you off guard—how did you debug it and prevent it from recurring?"

    return {
        "score": score,
        "feedback": feedback,
        "next_stage": next_stage,
        "next_question": next_q,
    }


@router.post("/start", status_code=status.HTTP_201_CREATED)
async def start_interview(
    request: StartInterviewRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    difficulty = request.difficulty.lower().strip()
    if difficulty not in {"easy", "medium", "hard"}:
        raise HTTPException(status_code=400, detail="Difficulty must be easy, medium, or hard")

    snapshot = _build_candidate_snapshot(db, current_user.username, use_demo_store=is_ephemeral_demo(current_user))
    inferred_role = (
        (snapshot["recommended_roles"][0].get("role") if snapshot["recommended_roles"] else None)
        or "Software Engineer"
    )
    target_role = (request.target_role or "").strip() or inferred_role

    stage = _stage_for_index(1)
    mode = "ai"

    prompt = f"""You are a realistic senior technical interviewer conducting a spoken mock interview for a {target_role} candidate (difficulty: {difficulty}).
Ask ONLY Question 1 (Stage: {stage}). Keep it conversational, concise (1-2 sentences so it sounds natural when read aloud by text-to-speech), and grounded in the candidate's actual resume/projects/GitHub repos below.

CANDIDATE CONTEXT:
{json.dumps(snapshot, indent=2)}

Return ONLY valid JSON:
{{"question": "Your spoken interview question here"}}"""

    try:
        res = await _call_gemini_json(prompt, max_tokens=300)
        first_question = (res.get("question") or "").strip()
        if not first_question:
            first_question, mode = _heuristic_first_question(snapshot, target_role)
    except RuntimeError:
        first_question, mode = _heuristic_first_question(snapshot, target_role)

    interview = MockInterview(
        username=current_user.username,
        target_role=target_role,
        difficulty=difficulty,
        total_questions=request.total_questions,
        current_question_index=1,
        status="in_progress",
        current_stage=stage,
        current_question=first_question,
        transcript=[],
        analysis_mode=mode,
        created_at=datetime.utcnow(),
    )
    if is_ephemeral_demo(current_user):
        global _EPHEMERAL_SEQ
        with _EPHEMERAL_LOCK:
            interview.id = _EPHEMERAL_SEQ
            _EPHEMERAL_SEQ -= 1
            if len(_EPHEMERAL_INTERVIEWS) >= 200:
                _EPHEMERAL_INTERVIEWS.pop(next(iter(_EPHEMERAL_INTERVIEWS)))
            _EPHEMERAL_INTERVIEWS[interview.id] = interview
        return {**_to_interview_dto(interview), "ephemeral": True}

    db.add(interview)
    db.commit()
    db.refresh(interview)
    return _to_interview_dto(interview)


@router.post("/{interview_id}/answer")
async def submit_answer(
    interview_id: int,
    request: AnswerInterviewRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if interview_id < 0:
        if not is_ephemeral_demo(current_user):
            raise HTTPException(status_code=404, detail="Mock interview not found")
        with _EPHEMERAL_LOCK:
            interview = _EPHEMERAL_INTERVIEWS.get(interview_id)
    elif is_ephemeral_demo(current_user):
        interview = get_demo_store().interviews_by_id.get(interview_id)
    else:
        interview = db.query(MockInterview).filter(MockInterview.id == interview_id).first()

    if not interview:
        raise HTTPException(status_code=404, detail="Mock interview not found")
    if interview.username != current_user.username:
        raise HTTPException(status_code=403, detail="Access denied")
    if interview.status != "in_progress":
        raise HTTPException(status_code=400, detail="This interview is already completed")

    answer_text = request.answer.strip()
    snapshot = _build_candidate_snapshot(db, current_user.username, use_demo_store=is_ephemeral_demo(current_user))
    is_final = interview.current_question_index >= interview.total_questions
    next_idx = interview.current_question_index + 1
    next_stage = _stage_for_index(next_idx)

    if is_final:
        prompt = f"""You are a senior technical interviewer concluding a {interview.target_role} mock interview ({interview.difficulty}).

PREVIOUS TRANSCRIPT:
{json.dumps(interview.transcript or [], indent=2)}

FINAL QUESTION ({interview.current_stage}): {interview.current_question}
CANDIDATE ANSWER: {answer_text}

CANDIDATE CONTEXT:
{json.dumps(snapshot, indent=2)}

Evaluate the final answer AND generate the complete interview scorecard.
Return ONLY valid JSON:
{{
  "score": 8,
  "feedback": "1-2 sentence constructive feedback on this answer",
  "overall_score": 78,
  "technical_score": 80,
  "communication_score": 76,
  "strengths": ["2-3 specific strengths"],
  "improvements": ["2-3 specific areas to improve"],
  "summary": "2-3 sentence overall evaluation for the student and faculty mentor"
}}"""
    else:
        prompt = f"""You are a realistic senior technical interviewer conducting a spoken {interview.target_role} mock interview ({interview.difficulty}).

PREVIOUS TRANSCRIPT:
{json.dumps(interview.transcript or [], indent=2)}

CURRENT QUESTION ({interview.current_stage}): {interview.current_question}
CANDIDATE ANSWER: {answer_text}

CANDIDATE CONTEXT:
{json.dumps(snapshot, indent=2)}

1. Score this answer (1-10) and give brief 1-2 sentence feedback.
2. Ask Question {next_idx} of {interview.total_questions} (Target Stage: {next_stage}). Probe deeper if their answer was vague or interesting, and keep the question natural to hear aloud (1-2 sentences).

Return ONLY valid JSON:
{{
  "score": 7,
  "feedback": "Brief feedback on the answer",
  "next_stage": "{next_stage}",
  "next_question": "Next spoken interview question"
}}"""

    try:
        ai_res = await _call_gemini_json(prompt, max_tokens=900)
    except RuntimeError:
        ai_res = _heuristic_next_step(interview, snapshot, answer_text, is_final)
        interview.analysis_mode = "heuristic"

    score_val = max(1, min(10, int(ai_res.get("score", 6))))
    entry = {
        "question_no": interview.current_question_index,
        "stage": interview.current_stage,
        "question": interview.current_question,
        "answer": answer_text,
        "score": score_val,
        "feedback": ai_res.get("feedback", "Good response."),
    }
    interview.transcript = [*(interview.transcript or []), entry]

    if is_final:
        interview.status = "completed"
        interview.current_question = None
        interview.overall_score = max(0, min(100, int(ai_res.get("overall_score", score_val * 10))))
        interview.technical_score = max(0, min(100, int(ai_res.get("technical_score", interview.overall_score))))
        interview.communication_score = max(0, min(100, int(ai_res.get("communication_score", interview.overall_score))))
        interview.strengths = ai_res.get("strengths", [])
        interview.improvements = ai_res.get("improvements", [])
        interview.summary = ai_res.get("summary", "")
        interview.completed_at = datetime.utcnow()
    else:
        interview.current_question_index = next_idx
        interview.current_stage = ai_res.get("next_stage") or next_stage
        interview.current_question = ai_res.get("next_question") or _heuristic_next_step(
            interview, snapshot, answer_text, False
        )["next_question"]

    if is_ephemeral_demo(current_user):
        dto = {**_to_interview_dto(interview), "ephemeral": True}
        if interview_id > 0:
            db.rollback()
        return dto

    db.commit()
    db.refresh(interview)
    return _to_interview_dto(interview)


@router.get("/my")
def get_my_interviews(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if is_ephemeral_demo(current_user):
        items = get_demo_store().interviews.get(current_user.username, [])
        return [_to_interview_dto(item) for item in items]

    items = (
        db.query(MockInterview)
        .filter(MockInterview.username == current_user.username)
        .order_by(MockInterview.created_at.desc())
        .all()
    )
    return [_to_interview_dto(item) for item in items]


@router.get("/student/{username}")
def get_student_interviews(
    username: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role != "TEACHER" and current_user.username != username:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
    if is_ephemeral_demo(current_user):
        store = get_demo_store()
        if current_user.role == "TEACHER" and username not in store.users:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student not found")
        return [_to_interview_dto(item) for item in store.interviews.get(username, [])]
    if current_user.role == "TEACHER":
        target = db.query(User).filter(User.username == username).first()
        if target and bool(target.is_demo) != bool(current_user.is_demo):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student not found")
    items = (
        db.query(MockInterview)
        .filter(MockInterview.username == username)
        .order_by(MockInterview.created_at.desc())
        .all()
    )
    return [_to_interview_dto(item) for item in items]
