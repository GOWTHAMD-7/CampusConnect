import logging
from apscheduler.schedulers.background import BackgroundScheduler

from app.routes.alerts import scan_and_generate_alerts
from app.routes.platforms import (
    apply_codeforces_data,
    apply_github_data,
    apply_hackerrank_data,
    apply_leetcode_data,
)
from database import SessionLocal
from models import CodeforcesProfile, GitHubProfile, HackerRankProfile, LeetCodeProfile, User
from scrapers import codeforces_scraper, github_scraper, hackerrank_scraper
from scrapers.leetcode_scraper import LeetCodeScraper

logger = logging.getLogger(__name__)
leetcode_scraper = LeetCodeScraper()


def update_all_leetcode_profiles():
    db = SessionLocal()
    try:
        profiles = (
            db.query(LeetCodeProfile)
            .join(User, User.username == LeetCodeProfile.username)
            .filter(User.is_demo == False)  # noqa: E712
            .all()
        )
        for profile in profiles:
            try:
                scraped = leetcode_scraper.scrape_profile(profile.profile_url)
                if "error" not in scraped:
                    apply_leetcode_data(profile, profile.username, profile.profile_url, scraped)
                    db.commit()
            except Exception as e:
                logger.warning(f"Failed LeetCode refresh for {profile.username}: {e}")
    finally:
        db.close()


def update_all_github_profiles():
    db = SessionLocal()
    try:
        profiles = (
            db.query(GitHubProfile)
            .join(User, User.username == GitHubProfile.username)
            .filter(User.is_demo == False)  # noqa: E712
            .all()
        )
        for profile in profiles:
            try:
                scraped = github_scraper.scrape_profile(profile.profile_url)
                if "error" not in scraped:
                    apply_github_data(profile, profile.username, scraped)
                    db.commit()
            except Exception as e:
                logger.warning(f"Failed GitHub refresh for {profile.username}: {e}")
    finally:
        db.close()


def update_all_hackerrank_profiles():
    db = SessionLocal()
    try:
        profiles = (
            db.query(HackerRankProfile)
            .join(User, User.username == HackerRankProfile.username)
            .filter(User.is_demo == False)  # noqa: E712
            .all()
        )
        for profile in profiles:
            try:
                scraped = hackerrank_scraper.scrape_profile(profile.profile_url)
                if "error" not in scraped:
                    apply_hackerrank_data(profile, profile.username, scraped)
                    db.commit()
            except Exception as e:
                logger.warning(f"Failed HackerRank refresh for {profile.username}: {e}")
    finally:
        db.close()


def update_all_codeforces_profiles():
    db = SessionLocal()
    try:
        profiles = (
            db.query(CodeforcesProfile)
            .join(User, User.username == CodeforcesProfile.username)
            .filter(User.is_demo == False)  # noqa: E712
            .all()
        )
        for profile in profiles:
            try:
                scraped = codeforces_scraper.scrape_profile(profile.profile_url)
                if "error" not in scraped:
                    apply_codeforces_data(profile, profile.username, scraped)
                    db.commit()
            except Exception as e:
                logger.warning(f"Failed Codeforces refresh for {profile.username}: {e}")
    finally:
        db.close()


def refresh_alerts_job():
    db = SessionLocal()
    try:
        scan_and_generate_alerts(db)
    finally:
        db.close()


def start_scheduler():
    scheduler = BackgroundScheduler()
    scheduler.add_job(update_all_leetcode_profiles, "interval", hours=1, id="update_leetcode_profiles", replace_existing=True)
    scheduler.add_job(update_all_github_profiles, "interval", hours=1, id="update_github_profiles", replace_existing=True)
    scheduler.add_job(update_all_hackerrank_profiles, "interval", hours=1, id="update_hackerrank_profiles", replace_existing=True)
    scheduler.add_job(update_all_codeforces_profiles, "interval", hours=1, id="update_codeforces_profiles", replace_existing=True)
    scheduler.add_job(refresh_alerts_job, "interval", hours=1, id="refresh_student_alerts", replace_existing=True)
    scheduler.start()
    logger.info("Scheduler started - platform sync and alert scan run every 1 hour")
    return scheduler
