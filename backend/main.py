"""
FastAPI entry point for AI-Based Smart Expense Prediction and Financial Advisor.
"""
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from config import DEFAULT_CATEGORIES, ENABLE_SCHEDULER
from database import Base, SessionLocal, engine, ensure_sqlite_migrations
from models import Category
from routers import admin_router, auth_router, expense_router, goals_router, import_router, income_router, ml_router, push_router, recurring_router, report_router
from scheduler import start_scheduler, stop_scheduler


def seed_default_categories():
    """Ensure the 12 default categories exist in SQLite on startup."""
    db = SessionLocal()
    try:
        for name in DEFAULT_CATEGORIES:
            if not db.query(Category).filter(Category.name == name).first():
                db.add(Category(name=name, is_default=True))
        db.commit()
    finally:
        db.close()


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    ensure_sqlite_migrations()
    seed_default_categories()
    if ENABLE_SCHEDULER:
        start_scheduler()
    yield
    stop_scheduler()


app = FastAPI(
    title="AI-Based Smart Expense Prediction and Financial Advisor",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router.router)
app.include_router(income_router.router)
app.include_router(expense_router.router)
app.include_router(ml_router.router)
app.include_router(report_router.router)
app.include_router(recurring_router.router)
app.include_router(goals_router.router)
app.include_router(import_router.router)
app.include_router(push_router.router)
app.include_router(admin_router.router)


@app.get("/api/health")
def health_check():
    return {"status": "ok"}
