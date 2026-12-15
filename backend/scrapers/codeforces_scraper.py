import logging
import re
from urllib.parse import urlparse
import requests

logger = logging.getLogger(__name__)


def extract_username(url_or_username: str) -> str | None:
    """Extract Codeforces handle from a profile URL or bare handle."""
    if not url_or_username:
        return None

    cleaned = url_or_username.strip()
    if "/" not in cleaned and "." not in cleaned:
        return cleaned

    patterns = [
        r"codeforces\.com/profile/([^/\s?]+)",
        r"codeforces\.com/submissions/([^/\s?]+)",
    ]
    for pattern in patterns:
        match = re.search(pattern, cleaned, re.IGNORECASE)
        if match:
            handle = match.group(1).strip()
            if handle:
                return handle

    try:
        parsed = urlparse(cleaned)
        parts = [p for p in parsed.path.split("/") if p and p.lower() != "profile"]
        if parts:
            return parts[-1].strip()
    except Exception:
        pass

    return cleaned


def scrape_profile(url_or_username: str) -> dict:
    """Fetch Codeforces profile, rating history, and solved problem count via official API."""
    handle = extract_username(url_or_username)
    if not handle:
        raise ValueError("Invalid Codeforces handle or profile URL")

    headers = {
        "Accept": "application/json",
        "User-Agent": "OnlinePlatformMonitoringPortal/1.0",
    }

    try:
        info_resp = requests.get(
            f"https://codeforces.com/api/user.info?handles={handle}",
            headers=headers,
            timeout=10,
        )
        info_json = info_resp.json() if info_resp.headers.get("content-type", "").startswith("application/json") else {}

        if info_resp.status_code == 400 or info_json.get("status") == "FAILED":
            comment = info_json.get("comment", f"Codeforces user '{handle}' not found")
            raise ValueError(comment)
        if info_resp.status_code != 200:
            raise Exception(f"Codeforces API error: {info_resp.status_code}")

        users = info_json.get("result", [])
        if not users:
            raise ValueError(f"Codeforces user '{handle}' not found")

        user = users[0]
        canonical_handle = user.get("handle", handle)
        first_name = user.get("firstName") or ""
        last_name = user.get("lastName") or ""
        full_name = f"{first_name} {last_name}".strip() or canonical_handle

        contests_attended = 0
        try:
            rating_resp = requests.get(
                f"https://codeforces.com/api/user.rating?handle={canonical_handle}",
                headers=headers,
                timeout=10,
            )
            if rating_resp.status_code == 200:
                rating_json = rating_resp.json()
                if rating_json.get("status") == "OK":
                    contests_attended = len(rating_json.get("result", []))
        except Exception as e:
            logger.warning(f"Failed fetching Codeforces rating history for {canonical_handle}: {e}")

        solved_problems = set()
        try:
            status_resp = requests.get(
                f"https://codeforces.com/api/user.status?handle={canonical_handle}&from=1&count=1000",
                headers=headers,
                timeout=12,
            )
            if status_resp.status_code == 200:
                status_json = status_resp.json()
                if status_json.get("status") == "OK":
                    for sub in status_json.get("result", []):
                        if sub.get("verdict") == "OK":
                            problem = sub.get("problem", {})
                            key = (
                                problem.get("contestId"),
                                problem.get("index"),
                                problem.get("name"),
                            )
                            solved_problems.add(key)
        except Exception as e:
            logger.warning(f"Failed fetching Codeforces submissions for {canonical_handle}: {e}")

        return {
            "codeforces_username": canonical_handle,
            "profile_url": f"https://codeforces.com/profile/{canonical_handle}",
            "name": full_name,
            "avatar": user.get("titlePhoto") or user.get("avatar"),
            "country": user.get("country"),
            "organization": user.get("organization"),
            "rank": user.get("rank") or "unrated",
            "max_rank": user.get("maxRank") or "unrated",
            "rating": int(user.get("rating") or 0),
            "max_rating": int(user.get("maxRating") or 0),
            "problems_solved": len(solved_problems),
            "contests_attended": contests_attended,
            "contribution": int(user.get("contribution") or 0),
            "full_data": user,
        }
    except requests.exceptions.Timeout:
        raise Exception("Codeforces API request timed out. Please try again.")
    except requests.exceptions.ConnectionError as e:
        raise Exception(f"Failed to connect to Codeforces: {e}")
    except ValueError:
        raise
    except Exception as e:
        logger.error(f"Unexpected error scraping Codeforces profile for {handle}: {e}")
        raise
