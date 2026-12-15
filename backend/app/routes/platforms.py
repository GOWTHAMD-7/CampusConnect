from datetime import datetime
import os
from typing import Callable
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.auth import get_current_user, is_ephemeral_demo
from app.cache import scraper_cache
from app.demo_store import get_demo_store
from database import get_db
from models import CodeforcesProfile, GitHubProfile, HackerRankProfile, LeetCodeProfile, User
from scrapers import codeforces_scraper, github_scraper, hackerrank_scraper
from scrapers.leetcode_scraper import LeetCodeScraper

router = APIRouter(dependencies=[Depends(get_current_user)])
leetcode_scraper = LeetCodeScraper()


def _cooldown_seconds() -> int:
    return int(os.getenv("REFRESH_COOLDOWN_SECONDS", "900"))


class PlatformConnectRequest(BaseModel):
    username: str
    profile_url: str


def _scrape_with_cache(platform: str, profile_url: str, fetcher: Callable[[str], dict], force: bool = False) -> tuple[dict, bool]:
    cache_key = f"{platform}:{profile_url.strip().lower()}"
    if force:
        fresh = fetcher(profile_url)
        if isinstance(fresh, dict) and "error" not in fresh:
            scraper_cache.set(cache_key, fresh)
        return fresh, False
    return scraper_cache.get_or_fetch(cache_key, lambda: fetcher(profile_url))


def _cooldown_response(profile) -> dict | None:
    cooldown = _cooldown_seconds()
    if cooldown <= 0 or not profile.last_updated:
        return None
    elapsed = (datetime.utcnow() - profile.last_updated).total_seconds()
    if elapsed < cooldown:
        remaining = max(1, int(cooldown - elapsed))
        return {
            "message": f"Profile recently synced (using cached data; next live sync in {remaining}s)",
            "cached": True,
            "cooldown_seconds_remaining": remaining,
            "last_updated": profile.last_updated.isoformat(),
        }
    return None


def apply_leetcode_data(profile: LeetCodeProfile, username: str, profile_url: str, scraped: dict) -> None:
    profile.username = username
    profile.leetcode_username = scraped.get("username")
    profile.profile_url = profile_url
    pd = scraped.get("profile", {})
    profile.real_name = pd.get("real_name")
    profile.avatar = pd.get("avatar")
    profile.ranking = pd.get("ranking")
    profile.reputation = pd.get("reputation", 0)
    profile.country = pd.get("country")

    stats = scraped.get("statistics", {})
    solved = stats.get("problems_solved", {})
    profile.total_solved = solved.get("total", 0)
    profile.easy_solved = solved.get("easy", 0)
    profile.medium_solved = solved.get("medium", 0)
    profile.hard_solved = solved.get("hard", 0)
    profile.current_streak = stats.get("current_streak", 0)
    profile.max_streak = stats.get("max_streak", 0)
    profile.total_active_days = stats.get("total_active_days", 0)

    contests = scraped.get("contests") or {}
    if contests:
        profile.contest_rating = contests.get("rating")
        profile.contest_ranking = str(contests.get("global_ranking", "N/A"))
        profile.contests_attended = contests.get("attended_contests", 0)

    profile.full_data = scraped
    profile.last_updated = datetime.utcnow()


def apply_github_data(profile: GitHubProfile, username: str, scraped: dict) -> None:
    profile.username = username
    profile.github_username = scraped.get("github_username")
    profile.profile_url = scraped.get("profile_url")
    profile.name = scraped.get("name")
    profile.bio = scraped.get("bio")
    profile.avatar_url = scraped.get("avatar_url")
    profile.company = scraped.get("company")
    profile.location = scraped.get("location")
    profile.email = scraped.get("email")
    profile.blog = scraped.get("blog")
    profile.twitter_username = scraped.get("twitter_username")
    profile.public_repos = scraped.get("public_repos", 0)
    profile.public_gists = scraped.get("public_gists", 0)
    profile.followers = scraped.get("followers", 0)
    profile.following = scraped.get("following", 0)
    profile.total_stars = scraped.get("total_stars", 0)
    profile.total_forks = scraped.get("total_forks", 0)
    profile.top_languages = scraped.get("top_languages", [])
    profile.full_data = scraped.get("full_data") or scraped
    profile.last_updated = datetime.utcnow()


def apply_hackerrank_data(profile: HackerRankProfile, username: str, scraped: dict) -> None:
    profile.username = username
    profile.hackerrank_username = scraped.get("hackerrank_username")
    profile.profile_url = scraped.get("profile_url")
    profile.name = scraped.get("name")
    profile.country = scraped.get("country")
    profile.avatar = scraped.get("avatar")
    profile.school = scraped.get("school")
    profile.level = scraped.get("level", 0)
    profile.total_score = scraped.get("total_score", 0.0)
    profile.total_badges = scraped.get("total_badges", 0)
    profile.python_score = scraped.get("python_score", 0.0)
    profile.java_score = scraped.get("java_score", 0.0)
    profile.cpp_score = scraped.get("cpp_score", 0.0)
    profile.problem_solving_score = scraped.get("problem_solving_score", 0.0)
    profile.algorithms_score = scraped.get("algorithms_score", 0.0)
    profile.data_structures_score = scraped.get("data_structures_score", 0.0)
    profile.python_stars = scraped.get("python_stars", 0)
    profile.java_stars = scraped.get("java_stars", 0)
    profile.problem_solving_stars = scraped.get("problem_solving_stars", 0)
    profile.sql_stars = scraped.get("sql_stars", 0)
    profile.full_data = scraped.get("full_data") or scraped
    profile.last_updated = datetime.utcnow()


def apply_codeforces_data(profile: CodeforcesProfile, username: str, scraped: dict) -> None:
    profile.username = username
    profile.codeforces_username = scraped.get("codeforces_username")
    profile.profile_url = scraped.get("profile_url")
    profile.name = scraped.get("name")
    profile.avatar = scraped.get("avatar")
    profile.country = scraped.get("country")
    profile.organization = scraped.get("organization")
    profile.rank = scraped.get("rank", "unrated")
    profile.max_rank = scraped.get("max_rank", "unrated")
    profile.rating = scraped.get("rating", 0)
    profile.max_rating = scraped.get("max_rating", 0)
    profile.problems_solved = scraped.get("problems_solved", 0)
    profile.contests_attended = scraped.get("contests_attended", 0)
    profile.contribution = scraped.get("contribution", 0)
    profile.full_data = scraped.get("full_data") or scraped
    profile.last_updated = datetime.utcnow()


def _leetcode_dto(p: LeetCodeProfile) -> dict:
    return {
        "leetcode_username": p.leetcode_username,
        "profile_url": p.profile_url,
        "real_name": p.real_name,
        "avatar": p.avatar,
        "ranking": p.ranking,
        "total_solved": p.total_solved or 0,
        "easy_solved": p.easy_solved or 0,
        "medium_solved": p.medium_solved or 0,
        "hard_solved": p.hard_solved or 0,
        "current_streak": p.current_streak or 0,
        "max_streak": p.max_streak or 0,
        "total_active_days": p.total_active_days or 0,
        "contest_rating": p.contest_rating,
        "contest_ranking": p.contest_ranking,
        "contests_attended": p.contests_attended or 0,
        "last_updated": p.last_updated.isoformat() if p.last_updated else "",
    }


def _github_dto(p: GitHubProfile) -> dict:
    return {
        "github_username": p.github_username,
        "profile_url": p.profile_url,
        "name": p.name,
        "bio": p.bio,
        "avatar_url": p.avatar_url,
        "company": p.company,
        "location": p.location,
        "public_repos": p.public_repos or 0,
        "public_gists": p.public_gists or 0,
        "followers": p.followers or 0,
        "following": p.following or 0,
        "total_stars": p.total_stars or 0,
        "total_forks": p.total_forks or 0,
        "top_languages": p.top_languages or [],
        "last_updated": p.last_updated.isoformat() if p.last_updated else "",
    }


def _hackerrank_dto(p: HackerRankProfile) -> dict:
    return {
        "hackerrank_username": p.hackerrank_username,
        "profile_url": p.profile_url,
        "name": p.name,
        "country": p.country,
        "avatar": p.avatar,
        "level": p.level or 0,
        "total_score": float(p.total_score or 0.0),
        "total_badges": p.total_badges or 0,
        "python_score": float(p.python_score or 0.0),
        "java_score": float(p.java_score or 0.0),
        "problem_solving_score": float(p.problem_solving_score or 0.0),
        "python_stars": p.python_stars or 0,
        "java_stars": p.java_stars or 0,
        "problem_solving_stars": p.problem_solving_stars or 0,
        "sql_stars": p.sql_stars or 0,
        "last_updated": p.last_updated.isoformat() if p.last_updated else "",
    }


def _codeforces_dto(p: CodeforcesProfile) -> dict:
    return {
        "codeforces_username": p.codeforces_username,
        "profile_url": p.profile_url,
        "name": p.name,
        "avatar": p.avatar,
        "country": p.country,
        "organization": p.organization,
        "rank": p.rank or "unrated",
        "max_rank": p.max_rank or "unrated",
        "rating": p.rating or 0,
        "max_rating": p.max_rating or 0,
        "problems_solved": p.problems_solved or 0,
        "contests_attended": p.contests_attended or 0,
        "contribution": p.contribution or 0,
        "last_updated": p.last_updated.isoformat() if p.last_updated else "",
    }


def _ensure_write_access(current_user: User, target_username: str) -> None:
    if current_user.username != target_username and current_user.role != "TEACHER":
        raise HTTPException(status_code=403, detail="Access denied")


def _load_profile_for_read(
    db: Session,
    current_user: User,
    platform: str,
    model_cls,
    username: str,
    not_found_msg: str,
):
    if current_user.role != "TEACHER" and current_user.username != username:
        raise HTTPException(status_code=403, detail="Access denied")
    if is_ephemeral_demo(current_user):
        store = get_demo_store()
        if current_user.role == "TEACHER" and username not in store.users:
            raise HTTPException(status_code=403, detail="Access denied")
        profile = store.platform_map(platform).get(username)
        if not profile:
            raise HTTPException(status_code=404, detail=not_found_msg)
        return profile
    if current_user.role == "TEACHER":
        target = db.query(User).filter(User.username == username).first()
        if target and bool(target.is_demo) != bool(current_user.is_demo):
            raise HTTPException(status_code=403, detail="Access denied")
    profile = db.query(model_cls).filter(model_cls.username == username).first()
    if not profile:
        raise HTTPException(status_code=404, detail=not_found_msg)
    return profile


def _load_profile_for_update(db: Session, current_user: User, platform: str, model_cls, username: str, not_found_msg: str):
    if is_ephemeral_demo(current_user):
        profile = get_demo_store().platform_map(platform).get(username)
    else:
        profile = db.query(model_cls).filter(model_cls.username == username).first()
    if not profile:
        raise HTTPException(status_code=404, detail=not_found_msg)
    return profile


def _preview_or_persist(
    db: Session,
    current_user: User,
    model_cls,
    username: str,
    apply_fn,
    dto_fn,
) -> dict:
    if is_ephemeral_demo(current_user):
        temp = model_cls()
        apply_fn(temp)
        dto = dto_fn(temp)
        dto["ephemeral"] = True
        return dto

    profile = db.query(model_cls).filter(model_cls.username == username).first()
    if not profile:
        profile = model_cls()
        db.add(profile)

    apply_fn(profile)
    db.commit()
    db.refresh(profile)
    return dto_fn(profile)


# ==================== LEETCODE ====================

@router.post("/leetcode/connect")
def connect_leetcode(
    request: PlatformConnectRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _ensure_write_access(current_user, request.username)
    scraped, _ = _scrape_with_cache("leetcode", request.profile_url, leetcode_scraper.scrape_profile)
    if "error" in scraped:
        raise HTTPException(status_code=400, detail=scraped["error"])

    return _preview_or_persist(
        db,
        current_user,
        LeetCodeProfile,
        request.username,
        lambda p: apply_leetcode_data(p, request.username, request.profile_url, scraped),
        _leetcode_dto,
    )


@router.get("/leetcode/profile/{username}")
def get_leetcode_profile(
    username: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = _load_profile_for_read(db, current_user, "leetcode", LeetCodeProfile, username, "LeetCode profile not connected")
    return _leetcode_dto(profile)


@router.delete("/leetcode/disconnect/{username}")
def disconnect_leetcode(
    username: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _ensure_write_access(current_user, username)
    if is_ephemeral_demo(current_user):
        return {"message": "LeetCode account disconnected in demo session", "ephemeral": True}
    profile = db.query(LeetCodeProfile).filter(LeetCodeProfile.username == username).first()
    if not profile:
        raise HTTPException(status_code=404, detail="LeetCode profile not found")
    db.delete(profile)
    db.commit()
    return {"message": "LeetCode account disconnected successfully"}


@router.put("/leetcode/update/{username}")
def update_leetcode_profile(
    username: str,
    force: bool = Query(False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _ensure_write_access(current_user, username)
    profile = _load_profile_for_update(db, current_user, "leetcode", LeetCodeProfile, username, "LeetCode profile not found")

    if not force:
        cached_notice = _cooldown_response(profile)
        if cached_notice:
            return cached_notice

    scraped, from_cache = _scrape_with_cache("leetcode", profile.profile_url, leetcode_scraper.scrape_profile, force=force)
    if "error" in scraped:
        raise HTTPException(status_code=400, detail=scraped["error"])

    if is_ephemeral_demo(current_user):
        return {
            "message": "Profile refreshed in demo session",
            "cached": from_cache,
            "last_updated": datetime.utcnow().isoformat(),
            "ephemeral": True,
        }

    apply_leetcode_data(profile, profile.username, profile.profile_url, scraped)
    db.commit()
    db.refresh(profile)
    return {
        "message": "Profile updated successfully",
        "cached": from_cache,
        "last_updated": profile.last_updated.isoformat(),
    }


# ==================== GITHUB ====================

@router.post("/github/connect")
def connect_github(
    request: PlatformConnectRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _ensure_write_access(current_user, request.username)
    try:
        scraped, _ = _scrape_with_cache("github", request.profile_url, github_scraper.scrape_profile)
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

    return _preview_or_persist(
        db,
        current_user,
        GitHubProfile,
        request.username,
        lambda p: apply_github_data(p, request.username, scraped),
        _github_dto,
    )


@router.get("/github/profile/{username}")
def get_github_profile(
    username: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = _load_profile_for_read(db, current_user, "github", GitHubProfile, username, "GitHub profile not connected")
    return _github_dto(profile)


@router.delete("/github/disconnect/{username}")
def disconnect_github(
    username: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _ensure_write_access(current_user, username)
    if is_ephemeral_demo(current_user):
        return {"message": "GitHub account disconnected in demo session", "ephemeral": True}
    profile = db.query(GitHubProfile).filter(GitHubProfile.username == username).first()
    if not profile:
        raise HTTPException(status_code=404, detail="GitHub profile not found")
    db.delete(profile)
    db.commit()
    return {"message": "GitHub account disconnected successfully"}


@router.put("/github/update/{username}")
def update_github_profile(
    username: str,
    force: bool = Query(False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _ensure_write_access(current_user, username)
    profile = _load_profile_for_update(db, current_user, "github", GitHubProfile, username, "GitHub profile not found")

    if not force:
        cached_notice = _cooldown_response(profile)
        if cached_notice:
            return cached_notice

    try:
        scraped, from_cache = _scrape_with_cache("github", profile.profile_url, github_scraper.scrape_profile, force=force)
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

    if is_ephemeral_demo(current_user):
        return {
            "message": "Profile refreshed in demo session",
            "cached": from_cache,
            "last_updated": datetime.utcnow().isoformat(),
            "ephemeral": True,
        }

    apply_github_data(profile, profile.username, scraped)
    db.commit()
    db.refresh(profile)
    return {
        "message": "Profile updated successfully",
        "cached": from_cache,
        "last_updated": profile.last_updated.isoformat(),
    }


# ==================== HACKERRANK ====================

@router.post("/hackerrank/connect")
def connect_hackerrank(
    request: PlatformConnectRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _ensure_write_access(current_user, request.username)
    try:
        scraped, _ = _scrape_with_cache("hackerrank", request.profile_url, hackerrank_scraper.scrape_profile)
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

    return _preview_or_persist(
        db,
        current_user,
        HackerRankProfile,
        request.username,
        lambda p: apply_hackerrank_data(p, request.username, scraped),
        _hackerrank_dto,
    )


@router.get("/hackerrank/profile/{username}")
def get_hackerrank_profile(
    username: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = _load_profile_for_read(db, current_user, "hackerrank", HackerRankProfile, username, "HackerRank profile not connected")
    return _hackerrank_dto(profile)


@router.delete("/hackerrank/disconnect/{username}")
def disconnect_hackerrank(
    username: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _ensure_write_access(current_user, username)
    if is_ephemeral_demo(current_user):
        return {"message": "HackerRank account disconnected in demo session", "ephemeral": True}
    profile = db.query(HackerRankProfile).filter(HackerRankProfile.username == username).first()
    if not profile:
        raise HTTPException(status_code=404, detail="HackerRank profile not found")
    db.delete(profile)
    db.commit()
    return {"message": "HackerRank account disconnected successfully"}


@router.put("/hackerrank/update/{username}")
def update_hackerrank_profile(
    username: str,
    force: bool = Query(False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _ensure_write_access(current_user, username)
    profile = _load_profile_for_update(db, current_user, "hackerrank", HackerRankProfile, username, "HackerRank profile not found")

    if not force:
        cached_notice = _cooldown_response(profile)
        if cached_notice:
            return cached_notice

    try:
        scraped, from_cache = _scrape_with_cache("hackerrank", profile.profile_url, hackerrank_scraper.scrape_profile, force=force)
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

    if is_ephemeral_demo(current_user):
        return {
            "message": "Profile refreshed in demo session",
            "cached": from_cache,
            "last_updated": datetime.utcnow().isoformat(),
            "ephemeral": True,
        }

    apply_hackerrank_data(profile, profile.username, scraped)
    db.commit()
    db.refresh(profile)
    return {
        "message": "Profile updated successfully",
        "cached": from_cache,
        "last_updated": profile.last_updated.isoformat(),
    }


# ==================== CODEFORCES ====================

@router.post("/codeforces/connect")
def connect_codeforces(
    request: PlatformConnectRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _ensure_write_access(current_user, request.username)
    try:
        scraped, _ = _scrape_with_cache("codeforces", request.profile_url, codeforces_scraper.scrape_profile)
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

    return _preview_or_persist(
        db,
        current_user,
        CodeforcesProfile,
        request.username,
        lambda p: apply_codeforces_data(p, request.username, scraped),
        _codeforces_dto,
    )


@router.get("/codeforces/profile/{username}")
def get_codeforces_profile(
    username: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = _load_profile_for_read(db, current_user, "codeforces", CodeforcesProfile, username, "Codeforces profile not connected")
    return _codeforces_dto(profile)


@router.delete("/codeforces/disconnect/{username}")
def disconnect_codeforces(
    username: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _ensure_write_access(current_user, username)
    if is_ephemeral_demo(current_user):
        return {"message": "Codeforces account disconnected in demo session", "ephemeral": True}
    profile = db.query(CodeforcesProfile).filter(CodeforcesProfile.username == username).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Codeforces profile not found")
    db.delete(profile)
    db.commit()
    return {"message": "Codeforces account disconnected successfully"}


@router.put("/codeforces/update/{username}")
def update_codeforces_profile(
    username: str,
    force: bool = Query(False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _ensure_write_access(current_user, username)
    profile = _load_profile_for_update(db, current_user, "codeforces", CodeforcesProfile, username, "Codeforces profile not found")

    if not force:
        cached_notice = _cooldown_response(profile)
        if cached_notice:
            return cached_notice

    try:
        scraped, from_cache = _scrape_with_cache("codeforces", profile.profile_url, codeforces_scraper.scrape_profile, force=force)
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

    if is_ephemeral_demo(current_user):
        return {
            "message": "Profile refreshed in demo session",
            "cached": from_cache,
            "last_updated": datetime.utcnow().isoformat(),
            "ephemeral": True,
        }

    apply_codeforces_data(profile, profile.username, scraped)
    db.commit()
    db.refresh(profile)
    return {
        "message": "Profile updated successfully",
        "cached": from_cache,
        "last_updated": profile.last_updated.isoformat(),
    }
