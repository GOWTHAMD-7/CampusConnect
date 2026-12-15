from datetime import datetime
from sqlalchemy import Boolean, Column, DateTime, Float, Integer, JSON, LargeBinary, String, Text
from database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(64), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    display_name = Column(String(120), nullable=False)
    roll_number = Column(String(32), nullable=True)
    email = Column(String(160), nullable=True)
    google_sub = Column(String(128), unique=True, index=True, nullable=True)
    role = Column(String(20), nullable=False, default="STUDENT")
    is_demo = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)


class LeetCodeProfile(Base):
    __tablename__ = "leetcode_profiles"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, index=True)
    leetcode_username = Column(String)
    profile_url = Column(String)

    real_name = Column(String, nullable=True)
    avatar = Column(String, nullable=True)
    ranking = Column(Integer, nullable=True)
    reputation = Column(Integer, default=0)
    country = Column(String, nullable=True)

    total_solved = Column(Integer, default=0)
    easy_solved = Column(Integer, default=0)
    medium_solved = Column(Integer, default=0)
    hard_solved = Column(Integer, default=0)
    acceptance_rate = Column(Float, default=0.0)
    total_active_days = Column(Integer, default=0)
    current_streak = Column(Integer, default=0)
    max_streak = Column(Integer, default=0)

    contest_rating = Column(Float, nullable=True)
    contest_ranking = Column(String, nullable=True)
    contests_attended = Column(Integer, default=0)

    full_data = Column(JSON, nullable=True)

    created_at = Column(DateTime, default=datetime.utcnow)
    last_updated = Column(DateTime, default=datetime.utcnow)


class GitHubProfile(Base):
    __tablename__ = "github_profiles"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, index=True)
    github_username = Column(String)
    profile_url = Column(String)

    name = Column(String, nullable=True)
    bio = Column(String, nullable=True)
    avatar_url = Column(String, nullable=True)
    company = Column(String, nullable=True)
    location = Column(String, nullable=True)
    email = Column(String, nullable=True)
    blog = Column(String, nullable=True)
    twitter_username = Column(String, nullable=True)

    public_repos = Column(Integer, default=0)
    public_gists = Column(Integer, default=0)
    followers = Column(Integer, default=0)
    following = Column(Integer, default=0)
    total_stars = Column(Integer, default=0)
    total_forks = Column(Integer, default=0)
    top_languages = Column(JSON, nullable=True)

    full_data = Column(JSON, nullable=True)

    created_at = Column(DateTime, default=datetime.utcnow)
    last_updated = Column(DateTime, default=datetime.utcnow)


class HackerRankProfile(Base):
    __tablename__ = "hackerrank_profiles"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, index=True)
    hackerrank_username = Column(String)
    profile_url = Column(String)

    name = Column(String, nullable=True)
    country = Column(String, nullable=True)
    avatar = Column(String, nullable=True)
    school = Column(String, nullable=True)
    level = Column(Integer, default=0)

    total_score = Column(Float, default=0.0)
    total_badges = Column(Integer, default=0)

    python_score = Column(Float, default=0.0)
    java_score = Column(Float, default=0.0)
    cpp_score = Column(Float, default=0.0)
    problem_solving_score = Column(Float, default=0.0)
    algorithms_score = Column(Float, default=0.0)
    data_structures_score = Column(Float, default=0.0)

    python_stars = Column(Integer, default=0)
    java_stars = Column(Integer, default=0)
    problem_solving_stars = Column(Integer, default=0)
    sql_stars = Column(Integer, default=0)

    full_data = Column(JSON, nullable=True)

    created_at = Column(DateTime, default=datetime.utcnow)
    last_updated = Column(DateTime, default=datetime.utcnow)


class CodeforcesProfile(Base):
    __tablename__ = "codeforces_profiles"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, index=True)
    codeforces_username = Column(String)
    profile_url = Column(String)

    name = Column(String, nullable=True)
    avatar = Column(String, nullable=True)
    country = Column(String, nullable=True)
    organization = Column(String, nullable=True)
    rank = Column(String, nullable=True)
    max_rank = Column(String, nullable=True)

    rating = Column(Integer, default=0)
    max_rating = Column(Integer, default=0)
    problems_solved = Column(Integer, default=0)
    contests_attended = Column(Integer, default=0)
    contribution = Column(Integer, default=0)

    full_data = Column(JSON, nullable=True)

    created_at = Column(DateTime, default=datetime.utcnow)
    last_updated = Column(DateTime, default=datetime.utcnow)


class Alert(Base):
    __tablename__ = "student_alerts"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(64), index=True, nullable=False)
    student_name = Column(String(120), nullable=False)
    roll_number = Column(String(32), nullable=True)
    alert_type = Column(String(80), nullable=False)
    severity = Column(String(20), nullable=False)
    days_inactive = Column(Integer, default=0)
    last_activity = Column(String(80), nullable=True)
    platforms_affected = Column(String(255), nullable=True)
    status = Column(String(20), nullable=False, default="active")
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow)


class ProjectSubmission(Base):
    __tablename__ = "project_submissions"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(64), index=True, nullable=False)
    title = Column(String(200), nullable=False)
    description = Column(Text, nullable=True)
    upload_method = Column(String(20), nullable=False)
    pdf_filename = Column(String(255), nullable=True)
    ai_caption = Column(Text, nullable=True)
    ai_posting_strategy = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)


class StudentResume(Base):
    __tablename__ = "student_resumes"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(64), unique=True, index=True, nullable=False)
    original_filename = Column(String(255), nullable=False)
    file_size = Column(Integer, nullable=False)
    pdf_data = Column(LargeBinary, nullable=False)
    extracted_text = Column(Text, nullable=True)
    target_role = Column(String(120), nullable=True)
    summary = Column(Text, nullable=True)
    key_skills = Column(JSON, nullable=True)
    recommended_roles = Column(JSON, nullable=True)
    project_verifications = Column(JSON, nullable=True)
    skill_gaps = Column(JSON, nullable=True)
    improved_bullets = Column(JSON, nullable=True)
    proof_score = Column(Integer, default=0)
    analysis_mode = Column(String(20), default="ai")
    uploaded_at = Column(DateTime, default=datetime.utcnow)


class MockInterview(Base):
    __tablename__ = "mock_interviews"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(64), index=True, nullable=False)
    target_role = Column(String(120), nullable=False)
    difficulty = Column(String(30), nullable=False, default="medium")
    total_questions = Column(Integer, nullable=False, default=5)
    current_question_index = Column(Integer, nullable=False, default=1)
    status = Column(String(20), nullable=False, default="in_progress")

    current_stage = Column(String(80), nullable=True)
    current_question = Column(Text, nullable=True)
    transcript = Column(JSON, nullable=True)

    overall_score = Column(Integer, default=0)
    technical_score = Column(Integer, default=0)
    communication_score = Column(Integer, default=0)
    strengths = Column(JSON, nullable=True)
    improvements = Column(JSON, nullable=True)
    summary = Column(Text, nullable=True)
    analysis_mode = Column(String(20), default="ai")

    created_at = Column(DateTime, default=datetime.utcnow)
    completed_at = Column(DateTime, nullable=True)
