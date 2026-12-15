import logging
import os
import re
import requests

logger = logging.getLogger(__name__)


def _github_headers() -> dict:
    headers = {
        "Accept": "application/vnd.github.v3+json",
        "User-Agent": "OnlinePlatformMonitoringPortal/1.0",
    }
    github_token = os.getenv("GITHUB_TOKEN")
    if github_token:
        headers["Authorization"] = f"token {github_token}"
    return headers


def extract_username(url_or_username):
    """Extract GitHub username from URL or return username as-is."""
    if not url_or_username:
        return None

    if "/" not in url_or_username and "." not in url_or_username:
        return url_or_username.strip()

    patterns = [
        r"github\.com/([^/\s]+)",
        r"github\.com/u/([^/\s]+)",
    ]

    for pattern in patterns:
        match = re.search(pattern, url_or_username)
        if match:
            return match.group(1).strip()

    return url_or_username.strip()


def verify_repo_url(owner: str, repo: str) -> dict:
    """Verify a specific GitHub repository referenced on a resume."""
    clean_repo = repo.rstrip(".git").strip("/")
    url = f"https://api.github.com/repos/{owner}/{clean_repo}"
    try:
        resp = requests.get(url, headers=_github_headers(), timeout=8)
        if resp.status_code == 404:
            return {"exists": False, "owner": owner, "repo": clean_repo, "url": f"https://github.com/{owner}/{clean_repo}"}
        if resp.status_code != 200:
            return {"exists": None, "owner": owner, "repo": clean_repo, "status_code": resp.status_code}
        data = resp.json()
        return {
            "exists": True,
            "owner": owner,
            "repo": data.get("name", clean_repo),
            "full_name": data.get("full_name"),
            "url": data.get("html_url"),
            "description": data.get("description") or "",
            "language": data.get("language"),
            "stars": data.get("stargazers_count", 0),
            "fork": bool(data.get("fork", False)),
            "pushed_at": data.get("pushed_at"),
        }
    except Exception as e:
        logger.warning(f"Failed verifying GitHub repo {owner}/{clean_repo}: {e}")
        return {"exists": None, "owner": owner, "repo": clean_repo}


def scrape_profile(url_or_username):
    """Scrape GitHub profile and public repository summaries using GitHub API."""
    username = extract_username(url_or_username)
    if not username:
        raise ValueError("Invalid GitHub username or URL")

    user_url = f"https://api.github.com/users/{username}"
    repos_url = f"https://api.github.com/users/{username}/repos?per_page=100&sort=updated"
    headers = _github_headers()

    try:
        user_response = requests.get(user_url, headers=headers, timeout=10)

        if user_response.status_code == 404:
            raise ValueError(f"GitHub user '{username}' not found")
        elif user_response.status_code == 403:
            logger.error(
                f"GitHub API rate limit exceeded. X-RateLimit-Remaining: {user_response.headers.get('X-RateLimit-Remaining', 'N/A')}"
            )
            raise Exception("GitHub API rate limit exceeded. Please try again later or set GITHUB_TOKEN environment variable.")
        elif user_response.status_code != 200:
            logger.error(f"GitHub API error: {user_response.status_code} - {user_response.text}")
            raise Exception(f"GitHub API error: {user_response.status_code}")

        user_data = user_response.json()

        repos_response = requests.get(repos_url, headers=headers, timeout=10)
        repos_data = repos_response.json() if repos_response.status_code == 200 else []
        if repos_response.status_code == 403:
            logger.warning("Could not fetch repos due to rate limit, using empty list")
            repos_data = []

        total_repos = user_data.get("public_repos", 0)
        total_gists = user_data.get("public_gists", 0)
        followers = user_data.get("followers", 0)
        following = user_data.get("following", 0)

        total_stars = 0
        total_forks = 0
        languages = {}
        repos_summary = []

        for repo in repos_data:
            stars = repo.get("stargazers_count", 0)
            forks = repo.get("forks_count", 0)
            total_stars += stars
            total_forks += forks
            lang = repo.get("language")
            if lang:
                languages[lang] = languages.get(lang, 0) + 1
            repos_summary.append(
                {
                    "name": repo.get("name"),
                    "description": repo.get("description") or "",
                    "language": lang,
                    "stars": stars,
                    "fork": bool(repo.get("fork", False)),
                    "url": repo.get("html_url"),
                    "pushed_at": repo.get("pushed_at"),
                }
            )

        top_languages = sorted(languages.items(), key=lambda x: x[1], reverse=True)[:5]
        top_languages_list = [lang for lang, _ in top_languages]

        return {
            "github_username": username,
            "profile_url": f"https://github.com/{username}",
            "name": user_data.get("name"),
            "bio": user_data.get("bio"),
            "avatar_url": user_data.get("avatar_url"),
            "company": user_data.get("company"),
            "location": user_data.get("location"),
            "email": user_data.get("email"),
            "blog": user_data.get("blog"),
            "twitter_username": user_data.get("twitter_username"),
            "public_repos": total_repos,
            "public_gists": total_gists,
            "followers": followers,
            "following": following,
            "total_stars": total_stars,
            "total_forks": total_forks,
            "top_languages": top_languages_list,
            "full_data": {
                "user": user_data,
                "repos_summary": repos_summary,
            },
        }

    except requests.exceptions.Timeout:
        raise Exception("GitHub API request timed out. Please try again.")
    except requests.exceptions.ConnectionError as e:
        raise Exception(f"Failed to connect to GitHub: {str(e)}")
    except requests.exceptions.RequestException as e:
        raise Exception(f"Failed to fetch GitHub profile: {str(e)}")
    except ValueError:
        raise
    except Exception as e:
        logger.error(f"Unexpected error scraping GitHub profile for {username}: {str(e)}")
        raise
