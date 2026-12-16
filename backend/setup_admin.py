"""
Setup script to create (or update) the single Admin account from .env credentials.
Usage: python setup_admin.py
"""
from auth import hash_password
from config import ADMIN_EMAIL, ADMIN_NAME, ADMIN_PASSWORD, DEFAULT_CATEGORIES
from database import Base, SessionLocal, engine
from models import Category, User


def ensure_default_categories(db):
    """Insert the 12 default categories if they do not exist yet."""
    for name in DEFAULT_CATEGORIES:
        exists = db.query(Category).filter(Category.name == name).first()
        if not exists:
            db.add(Category(name=name, is_default=True))
    db.commit()


def setup_admin():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        ensure_default_categories(db)
        email_lower = ADMIN_EMAIL.lower().strip()
        admin = db.query(User).filter(User.role == "admin").first()
        if admin:
            admin.name = ADMIN_NAME
            admin.email = email_lower
            admin.password_hash = hash_password(ADMIN_PASSWORD)
            admin.is_active = True
            print(f"Updated existing admin account: {email_lower}")
        else:
            admin = User(
                name=ADMIN_NAME,
                email=email_lower,
                password_hash=hash_password(ADMIN_PASSWORD),
                role="admin",
                is_active=True,
            )
            db.add(admin)
            print(f"Created admin account: {email_lower}")
        db.commit()
    finally:
        db.close()


if __name__ == "__main__":
    setup_admin()
