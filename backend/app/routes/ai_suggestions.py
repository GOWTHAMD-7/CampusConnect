from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from fastapi.responses import JSONResponse
from pydantic import BaseModel
import httpx
import json
import os
import re
import PyPDF2
import io

from app.auth import get_current_user

router = APIRouter(dependencies=[Depends(get_current_user)])


def _gemini_url() -> tuple[str, str]:
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    model = os.environ.get("GEMINI_MODEL", "gemini-3.5-flash-lite").strip()
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    return api_key, url


class AIRequest(BaseModel):
    project_title: str
    project_description: str


class AIResponse(BaseModel):
    caption: str
    hashtags: list[str]
    tagging_suggestions: dict
    reach_tips: list[str]
    media_recommendations: dict
    posting_strategy: str


def extract_text_from_pdf(pdf_file: bytes) -> str:
    """Extract text content from a PDF file."""
    pdf_reader = PyPDF2.PdfReader(io.BytesIO(pdf_file))
    text = ""
    for page in pdf_reader.pages:
        text += (page.extract_text() or "") + "\n"
    return text.strip()


async def _call_gemini(prompt: str, timeout: float = 30.0) -> dict:
    api_key, url = _gemini_url()
    if not api_key:
        raise HTTPException(
            status_code=500,
            detail="Gemini API key is not configured. Set GEMINI_API_KEY in environment.",
        )

    async with httpx.AsyncClient(timeout=timeout) as client:
        response = await client.post(
            f"{url}?key={api_key}",
            headers={"Content-Type": "application/json"},
            json={
                "contents": [{"parts": [{"text": prompt}]}],
                "generationConfig": {
                    "temperature": 0.7,
                    "topK": 40,
                    "topP": 0.95,
                    "maxOutputTokens": 8192,
                },
            },
        )

    if response.status_code != 200:
        raise HTTPException(status_code=500, detail=f"Gemini API error: status={response.status_code} body={response.text}")

    data = response.json()
    candidates = data.get("candidates", [])
    ai_response_text = None
    if candidates:
        finish_reason = candidates[0].get("finishReason")
        if finish_reason == "MAX_TOKENS":
            raise HTTPException(
                status_code=500,
                detail="AI response was cut off due to token limit. Please try with a shorter project description.",
            )
        parts = candidates[0].get("content", {}).get("parts", [])
        if parts:
            ai_response_text = parts[0].get("text")
        if not ai_response_text:
            ai_response_text = candidates[0].get("output")

    if not ai_response_text:
        ai_response_text = data.get("output") or data.get("result")

    if not ai_response_text:
        raise HTTPException(status_code=500, detail="Unexpected Gemini response shape")

    cleaned = ai_response_text.strip()
    if cleaned.startswith("```json"):
        cleaned = cleaned[7:]
    elif cleaned.startswith("```"):
        cleaned = cleaned[3:]
    if cleaned.endswith("```"):
        cleaned = cleaned[:-3]
    cleaned = cleaned.strip()

    try:
        suggestions = json.loads(cleaned)
    except json.JSONDecodeError:
        match = re.search(r"\{[\s\S]*\}", cleaned)
        if not match:
            raise HTTPException(status_code=500, detail="Failed to parse AI response as JSON")
        try:
            suggestions = json.loads(match.group(0))
        except json.JSONDecodeError:
            raise HTTPException(status_code=500, detail="Failed to parse AI response JSON fragment")

    return {
        "caption": suggestions.get("caption") or suggestions.get("Caption") or "No caption generated",
        "hashtags": suggestions.get("hashtags") or suggestions.get("Hashtags") or [],
        "tagging_suggestions": suggestions.get("taggingSuggestions") or suggestions.get("TaggingSuggestions") or {},
        "reach_tips": suggestions.get("reachTips") or suggestions.get("ReachTips") or [],
        "media_recommendations": suggestions.get("mediaRecommendations") or suggestions.get("MediaRecommendations") or {},
        "posting_strategy": suggestions.get("postingStrategy") or suggestions.get("PostingStrategy") or "No posting strategy generated",
    }


@router.post("/generate-linkedin-suggestions", response_model=AIResponse)
async def generate_linkedin_suggestions(request: AIRequest):
    prompt = f"""You are a LinkedIn marketing expert. Analyze this student project and provide detailed LinkedIn posting suggestions.

Project Title: {request.project_title}
Project Description: {request.project_description}

Provide a comprehensive LinkedIn posting strategy in the following JSON format:
{{
  "caption": "An engaging, professional LinkedIn post caption (3-4 sentences) that highlights the key achievements and impact of this project",
  "hashtags": ["10-15 relevant hashtags including trending tech hashtags, project-specific tags, and general professional hashtags"],
  "taggingSuggestions": {{
    "companies": ["5-8 relevant companies that work in this domain or might be interested in this project"],
    "ministries": ["2-3 relevant government ministries or organizations if applicable"],
    "influencers": ["3-5 tech influencers or thought leaders in this field"]
  }},
  "reachTips": ["5-7 specific, actionable tips to maximize post reach and engagement on LinkedIn"],
  "mediaRecommendations": {{
    "images": ["3-4 specific types of images/screenshots to include with descriptions"],
    "videos": ["2-3 specific video content suggestions with duration and content details"]
  }},
  "postingStrategy": "A detailed paragraph about the best time to post, how to structure the post, engagement strategies, and follow-up actions"
}}

Return ONLY valid JSON, no additional text."""
    try:
        return await _call_gemini(prompt, timeout=30.0)
    except httpx.TimeoutException:
        raise HTTPException(status_code=504, detail="Request to Gemini API timed out")


@router.get("/list-models")
async def list_gemini_models():
    api_key, _ = _gemini_url()
    if not api_key:
        raise HTTPException(status_code=500, detail="Gemini API key not configured")
    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.get(f"https://generativelanguage.googleapis.com/v1beta/models?key={api_key}")
    try:
        body = resp.json()
    except Exception:
        body = resp.text
    return JSONResponse(content={"status": resp.status_code, "body": body})


@router.post("/generate-linkedin-suggestions-from-pdf", response_model=AIResponse)
async def generate_linkedin_suggestions_from_pdf(file: UploadFile = File(...)):
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are allowed")

    pdf_content = await file.read()
    try:
        pdf_text = extract_text_from_pdf(pdf_content)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Error reading PDF: {str(e)}")

    if not pdf_text or len(pdf_text) < 50:
        raise HTTPException(
            status_code=400,
            detail="Could not extract enough text from PDF. Please ensure the PDF contains readable text.",
        )

    prompt = f"""You are a LinkedIn marketing expert. I have extracted project details from a PDF document. Analyze this content and provide detailed LinkedIn posting suggestions.

PROJECT CONTENT FROM PDF:
{pdf_text[:6000]}

Provide a comprehensive LinkedIn posting strategy in the following JSON format:
{{
  "caption": "An engaging, professional LinkedIn post caption (3-4 sentences)",
  "hashtags": ["10-15 relevant hashtags"],
  "taggingSuggestions": {{
    "companies": ["5-8 relevant companies"],
    "ministries": ["2-3 relevant organizations"],
    "influencers": ["3-5 tech influencers"]
  }},
  "reachTips": ["5-7 specific, actionable tips"],
  "mediaRecommendations": {{
    "images": ["3-4 image ideas"],
    "videos": ["2-3 video ideas"]
  }},
  "postingStrategy": "Detailed posting strategy paragraph"
}}

Return ONLY valid JSON, no additional text."""
    try:
        return await _call_gemini(prompt, timeout=60.0)
    except httpx.TimeoutException:
        raise HTTPException(status_code=504, detail="Request to Gemini API timed out. Please try again.")
