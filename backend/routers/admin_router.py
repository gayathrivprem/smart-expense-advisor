"""
Admin routes: aggregate platform stats, user activation/deactivation, and category management.
Privacy rule: Admin NEVER has access to any individual user's transactions.
"""
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import func
from sqlalchemy.orm import Session

from auth import get_current_admin
from database import get_db
from models import Category, Expense, Income, User
from schemas import CategoryCreate, CategoryOut, UserOut

router = APIRouter(prefix="/api/admin", tags=["Admin"])


class UserStatusUpdate(BaseModel):
    is_active: bool


@router.get("/stats")
def get_admin_stats(
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    """Aggregate platform statistics without exposing any individual user's transactions."""
    total_users = db.query(func.count(User.id)).filter(User.role == "user").scalar() or 0
    active_users = (
        db.query(func.count(User.id))
        .filter(User.role == "user", User.is_active.is_(True))
        .scalar()
        or 0
    )
    total_expenses = db.query(func.count(Expense.id)).scalar() or 0
    total_incomes = db.query(func.count(Income.id)).scalar() or 0

    cat_rows = (
        db.query(
            Category.id,
            Category.name,
            func.count(Expense.id).label("expense_count"),
            func.coalesce(func.sum(Expense.amount), 0.0).label("total_amount"),
        )
        .outerjoin(Expense, Expense.category_id == Category.id)
        .group_by(Category.id, Category.name)
        .order_by(func.count(Expense.id).desc())
        .all()
    )

    category_usage = [
        {
            "category_id": r.id,
            "category_name": r.name,
            "expense_count": int(r.expense_count),
            "total_amount": round(float(r.total_amount), 2),
        }
        for r in cat_rows
    ]

    return {
        "total_users": int(total_users),
        "active_users": int(active_users),
        "total_transactions": int(total_expenses + total_incomes),
        "total_expenses_count": int(total_expenses),
        "total_incomes_count": int(total_incomes),
        "category_usage": category_usage,
    }


@router.get("/users", response_model=List[UserOut])
def list_users(
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    """List all regular user accounts (no transaction details)."""
    return (
        db.query(User)
        .filter(User.role == "user")
        .order_by(User.created_at.desc())
        .all()
    )


@router.patch("/users/{user_id}/status", response_model=UserOut)
def update_user_status(
    user_id: int,
    payload: UserStatusUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    """Activate or deactivate a user account."""
    user = db.query(User).filter(User.id == user_id, User.role == "user").first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

    user.is_active = payload.is_active
    db.commit()
    db.refresh(user)
    return user


@router.get("/categories")
def admin_list_categories(
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    """List all expense categories along with total usage counts."""
    rows = (
        db.query(
            Category.id,
            Category.name,
            Category.is_default,
            func.count(Expense.id).label("usage_count"),
        )
        .outerjoin(Expense, Expense.category_id == Category.id)
        .group_by(Category.id, Category.name, Category.is_default)
        .order_by(Category.id.asc())
        .all()
    )
    return [
        {
            "id": r.id,
            "name": r.name,
            "is_default": r.is_default,
            "usage_count": int(r.usage_count),
        }
        for r in rows
    ]


@router.post("/categories", response_model=CategoryOut, status_code=status.HTTP_201_CREATED)
def admin_create_category(
    payload: CategoryCreate,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    """Add a new expense category."""
    existing = (
        db.query(Category)
        .filter(func.lower(Category.name) == payload.name.lower())
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A category with this name already exists.",
        )
    cat = Category(name=payload.name, is_default=False)
    db.add(cat)
    db.commit()
    db.refresh(cat)
    return cat


@router.put("/categories/{category_id}", response_model=CategoryOut)
def admin_update_category(
    category_id: int,
    payload: CategoryCreate,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    """Rename an existing expense category."""
    cat = db.query(Category).filter(Category.id == category_id).first()
    if not cat:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found.")

    dup = (
        db.query(Category)
        .filter(func.lower(Category.name) == payload.name.lower(), Category.id != category_id)
        .first()
    )
    if dup:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Another category already uses this name.",
        )

    cat.name = payload.name
    db.commit()
    db.refresh(cat)
    return cat


@router.delete("/categories/{category_id}", status_code=status.HTTP_204_NO_CONTENT)
def admin_delete_category(
    category_id: int,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    """Delete a category only if it is not 'Others' and has no linked expenses."""
    cat = db.query(Category).filter(Category.id == category_id).first()
    if not cat:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found.")

    if cat.name.lower() == "others":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The fallback 'Others' category cannot be deleted.",
        )

    used_count = db.query(func.count(Expense.id)).filter(Expense.category_id == category_id).scalar() or 0
    if used_count > 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot delete '{cat.name}' because {used_count} expense(s) reference it.",
        )

    db.delete(cat)
    db.commit()
    return None
