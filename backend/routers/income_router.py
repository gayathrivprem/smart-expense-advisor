"""
Income CRUD routes scoped strictly to the authenticated user.
"""
from datetime import date
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from auth import get_current_regular_user
from database import get_db
from models import Income, User
from schemas import IncomeCreate, IncomeOut, IncomeUpdate

router = APIRouter(prefix="/api/incomes", tags=["Income"])


@router.get("", response_model=List[IncomeOut])
def list_incomes(
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_regular_user),
):
    """List all incomes belonging to the current user."""
    query = db.query(Income).filter(Income.user_id == current_user.id)
    if start_date:
        query = query.filter(Income.date >= start_date)
    if end_date:
        query = query.filter(Income.date <= end_date)
    return query.order_by(Income.date.desc(), Income.id.desc()).all()


@router.post("", response_model=IncomeOut, status_code=status.HTTP_201_CREATED)
def create_income(
    payload: IncomeCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_regular_user),
):
    """Add a new income entry for the current user."""
    income = Income(
        user_id=current_user.id,
        amount=round(payload.amount, 2),
        source=payload.source,
        description=(payload.description or "").strip(),
        date=payload.date,
    )
    db.add(income)
    db.commit()
    db.refresh(income)
    return income


@router.put("/{income_id}", response_model=IncomeOut)
def update_income(
    income_id: int,
    payload: IncomeUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_regular_user),
):
    """Edit an income entry owned by the current user."""
    income = (
        db.query(Income)
        .filter(Income.id == income_id, Income.user_id == current_user.id)
        .first()
    )
    if not income:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Income record not found.")

    if payload.amount is not None:
        income.amount = round(payload.amount, 2)
    if payload.source is not None:
        cleaned_source = payload.source.strip()
        if not cleaned_source:
            raise HTTPException(status_code=400, detail="Income source cannot be empty.")
        income.source = cleaned_source
    if payload.description is not None:
        income.description = payload.description.strip()
    if payload.date is not None:
        income.date = payload.date

    db.commit()
    db.refresh(income)
    return income


@router.delete("/{income_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_income(
    income_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_regular_user),
):
    """Delete an income entry owned by the current user."""
    income = (
        db.query(Income)
        .filter(Income.id == income_id, Income.user_id == current_user.id)
        .first()
    )
    if not income:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Income record not found.")

    db.delete(income)
    db.commit()
    return None
