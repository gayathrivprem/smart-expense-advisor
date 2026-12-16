"""
Application configuration loaded from .env file.
Checks backend/.env first, then falls back to the project root .env.
"""
import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
ROOT_DIR = BASE_DIR.parent

# Load .env from backend/ or project root
if (BASE_DIR / ".env").exists():
    load_dotenv(BASE_DIR / ".env")
elif (ROOT_DIR / ".env").exists():
    load_dotenv(ROOT_DIR / ".env")

SECRET_KEY = os.getenv("SECRET_KEY", "dev-secret-change-in-production")
ALGORITHM = os.getenv("ALGORITHM", "HS256")
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "1440"))

# Always resolve relative SQLite path inside backend/ so running from any folder uses the same DB
_raw_db_url = os.getenv("DATABASE_URL", "sqlite:///./expense_tracker.db").strip()
if _raw_db_url.startswith("sqlite:///./"):
    _db_file = _raw_db_url.replace("sqlite:///./", "")
    DATABASE_URL = f"sqlite:///{(BASE_DIR / _db_file).as_posix()}"
elif _raw_db_url.startswith("postgres://"):
    # SQLAlchemy 2.x requires the postgresql:// scheme
    DATABASE_URL = _raw_db_url.replace("postgres://", "postgresql://", 1)
else:
    DATABASE_URL = _raw_db_url

ADMIN_NAME = os.getenv("ADMIN_NAME", "System Admin")
ADMIN_EMAIL = os.getenv("ADMIN_EMAIL", "admin@expensetracker.com")
ADMIN_PASSWORD = os.getenv("ADMIN_PASSWORD", "Admin@12345")

# Web Push VAPID Configuration & Scheduler
VAPID_PUBLIC_KEY = os.getenv("VAPID_PUBLIC_KEY", "").strip()
VAPID_PRIVATE_KEY = os.getenv("VAPID_PRIVATE_KEY", "").strip()
VAPID_SUBJECT = os.getenv("VAPID_SUBJECT", f"mailto:{ADMIN_EMAIL}").strip()
ENABLE_SCHEDULER = os.getenv("ENABLE_SCHEDULER", "true").strip().lower() in ("1", "true", "yes")
FRONTEND_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "FRONTEND_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173",
    ).split(",")
    if origin.strip()
]

# The 12 standard expense categories required by the project specification
DEFAULT_CATEGORIES = [
    "Food",
    "Travel",
    "Shopping",
    "Education",
    "Healthcare",
    "Bills",
    "Entertainment",
    "Rent",
    "EMI",
    "Fuel",
    "Groceries",
    "Others",
]
