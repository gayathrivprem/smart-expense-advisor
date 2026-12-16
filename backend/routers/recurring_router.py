"""
Recurring Expenses routes and automatic monthly recording (duplicate-free).
"""
from datetime import date
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload

from auth import get_current_regular_user
from database import get_db
from models import Category, Expense, RecurringExpense, RecurringExpenseLog, User
from schemas import RecurringExpenseCreate, RecurringExpenseOut, RecurringExpenseUpdate

router = APIRouter(prefix="/api/recurring", tags=["Recurring Expenses"])


def _compute_next_due_date(rec: RecurringExpense, today: date | None = None) -> date | None:
    if not rec.is_active:
        return None
    today = today or date.today()
    cur_ym = today.strftime("%Y-%m")
    # Due later this month if not yet recorded this month and due day >= today
    if rec.last_recorded_month != cur_ym and rec.day_of_month >= today.day:
        return date(today.year, today.month, rec.day_of_month)
    # Otherwise due next month
    if today.month == 12:
        return date(today.year + 1, 1, rec.day_of_month)
    return date(today.year, today.month + 1, rec.day_of_month)


def process_due_recurring_expenses(db: Session, user_id: int) -> int:
    """
    Record any active recurring expenses whose due day has arrived this month,
    using RecurringExpenseLog to guarantee zero duplicate entries per month.
    """
    today = date.today()
    cur_ym = today.strftime("%Y-%m")

    active_items = (
        db.query(RecurringExpense)
        .filter(RecurringExpense.user_id == user_id, RecurringExpense.is_active.is_(True))
        .all()
    )
    created_count = 0
    for rec in active_items:
        if rec.day_of_month > today.day:
            continue
        already_logged = (
            db.query(RecurringExpenseLog)
            .filter(
                RecurringExpenseLog.recurring_id == rec.id,
                RecurringExpenseLog.month_key == cur_ym,
            )
            .first()
        )
        if already_logged:
            if rec.last_recorded_month != cur_ym:
                rec.last_recorded_month = cur_ym
            continue

        expense = Expense(
            user_id=user_id,
            category_id=rec.category_id,
            amount=rec.amount,
            description=f"{rec.description} (Recurring)",
            date=date(today.year, today.month, rec.day_of_month),
            is_anomaly_reviewed=False,
        )
        db.add(expense)
        db.flush()

        log = RecurringExpenseLog(
            recurring_id=rec.id,
            month_key=cur_ym,
            expense_id=expense.id,
        )
        db.add(log)
        rec.last_recorded_month = cur_ym
        created_count += 1

    if created_count > 0:
        db.commit()
    return created_count


def get_upcoming_dues(db: Session, user_id: int) -> list:
    """Return active recurring expenses sorted by next due date."""
    today = date.today()
    items = (
        db.query(RecurringExpense)
        .options(joinedload(RecurringExpense.category))
        .filter(RecurringExpense.user_id == user_id, RecurringExpense.is_active.is_(True))
        .all()
    )
    dues = []
    for rec in items:
        due = _compute_next_due_date(rec, today)
        if due is None:
            continue
        dues.append({
            "id": rec.id,
            "description": rec.description,
            "category_name": rec.category.name if rec.category else "Others",
            "amount": round(float(rec.amount), 2),
            "day_of_month": rec.day_of_month,
            "due_date": due.isoformat(),
            "days_until_due": (due - today).days,
        })
    dues.sort(key=lambda x: x["due_date"])
    return dues


def _serialize_recurring(rec: RecurringExpense) -> RecurringExpenseOut:
    today = date.today()
    due = _compute_next_due_date(rec, today)
    return RecurringExpenseOut(
        id=rec.id,
        amount=rec.amount,
        category_id=rec.category_id,
        category_name=rec.category.name if rec.category else "Others",
        description=rec.description,
        day_of_month=rec.day_of_month,
        is_active=rec.is_active,
        last_recorded_month=rec.last_recorded_month,
        next_due_date=due,
        days_until_due=(due - today).days if due else None,
        created_at=rec.created_at,
    )


@router.get("", response_model=List[RecurringExpenseOut])
def list_recurring_expenses(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_regular_user),
):
    """Auto-record any due recurring expenses for this month and list all templates."""
    process_due_recurring_expenses(db, current_user.id)
    items = (
        db.query(RecurringExpense)
        .options(joinedload(RecurringExpense.category))
        .filter(RecurringExpense.user_id == current_user.id)
        .order_by(RecurringExpense.day_of_month.asc(), RecurringExpense.id.desc())
        .all()
    )
    return [_serialize_recurring(item) for item in items]


@router.post("", response_model=RecurringExpenseOut, status_code=status.HTTP_201_CREATED)
def create_recurring_expense(
    payload: RecurringExpenseCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_regular_user),
):
    """Add a recurring expense (e.g., Rent, EMI, Bills) and auto-record if due today/earlier this month."""
    category = db.query(Category).filter(Category.id == payload.category_id).first()
    if not category:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid category selected.")

    rec = RecurringExpense(
        user_id=current_user.id,
        category_id=payload.category_id,
        amount=round(payload.amount, 2),
        description=payload.description,
        day_of_month=payload.day_of_month,
        is_active=payload.is_active,
    )
    db.add(rec)
    db.commit()
    db.refresh(rec)

    if rec.is_active:
        process_due_recurring_expenses(db, current_user.id)
        db.refresh(rec)

    rec.category = category
    return _serialize_recurring(rec)


@router.put("/{recurring_id}", response_model=RecurringExpenseOut)
def update_recurring_expense(
    recurring_id: int,
    payload: RecurringExpenseUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_regular_user),
):
    """Update or pause/resume a recurring expense owned by the current user."""
    rec = (
        db.query(RecurringExpense)
        .options(joinedload(RecurringExpense.category))
        .filter(RecurringExpense.id == recurring_id, RecurringExpense.user_id == current_user.id)
        .first()
    )
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Recurring expense not found.")

    if payload.category_id is not None:
        category = db.query(Category).filter(Category.id == payload.category_id).first()
        if not category:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid category selected.")
        rec.category_id = payload.category_id
        rec.category = category
    if payload.amount is not None:
        rec.amount = round(payload.amount, 2)
    if payload.description is not None:
        cleaned = payload.description.strip()
        if not cleaned:
            raise HTTPException(status_code=400, detail="Description cannot be empty.")
        rec.description = cleaned
    if payload.day_of_month is not None:
        rec.day_of_month = payload.day_of_month
    if payload.is_active is not None:
        rec.is_active = payload.is_active

    db.commit()
    db.refresh(rec)
    return _serialize_recurring(rec)


@router.delete("/{recurring_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_recurring_expense(
    recurring_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_regular_user),
):
    """Delete a recurring expense template (past recorded expenses remain in history)."""
    rec = (
        db.query(RecurringExpense)
        .filter(RecurringExpense.id == recurring_id, RecurringExpense.user_id == current_user.id)
        .first()
    )
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Recurring expense not found.")

    db.delete(rec)
    db.commit()
    return None
