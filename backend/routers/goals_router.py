"""
Savings Goals routes: create, edit, contribute, delete, and calculate progress / on-track status.
"""
from datetime import date
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from auth import get_current_regular_user
from database import get_db
from models import Expense, FinancialGoal, Income, User
from schemas import FinancialGoalCreate, FinancialGoalUpdate, GoalContributeRequest

router = APIRouter(prefix="/api/goals", tags=["Savings Goals"])


def compute_avg_monthly_savings(db: Session, user_id: int) -> float:
    """Compute average monthly savings from the user's recorded incomes and expenses."""
    incomes = db.query(Income).filter(Income.user_id == user_id).all()
    expenses = db.query(Expense).filter(Expense.user_id == user_id).all()

    inc_months = {i.date.strftime("%Y-%m") for i in incomes}
    exp_months = {e.date.strftime("%Y-%m") for e in expenses}

    avg_inc = (sum(float(i.amount) for i in incomes) / len(inc_months)) if inc_months else 0.0
    avg_exp = (sum(float(e.amount) for e in expenses) / len(exp_months)) if exp_months else 0.0
    return round(avg_inc - avg_exp, 2)


def evaluate_goal(goal: FinancialGoal, avg_monthly_savings: float) -> dict:
    today = date.today()
    target = float(goal.target_amount)
    saved = float(goal.saved_amount)
    remaining = max(0.0, round(target - saved, 2))
    progress_pct = min(100.0, round((saved / target) * 100, 1)) if target > 0 else 0.0

    if goal.deadline < today:
        months_left = 0
    else:
        months_left = (goal.deadline.year - today.year) * 12 + (goal.deadline.month - today.month)
        if goal.deadline.day >= today.day:
            months_left += 1
        months_left = max(1, months_left)

    monthly_needed = round(remaining / max(1, months_left), 2) if remaining > 0 else 0.0

    if remaining == 0:
        on_track = True
        status_label = "Completed"
        status_reason = "Goal target reached!"
    elif goal.deadline < today:
        on_track = False
        status_label = "Overdue"
        status_reason = f"Deadline passed with ₹{remaining:,.0f} remaining."
    elif avg_monthly_savings >= monthly_needed:
        on_track = True
        status_label = "On Track"
        status_reason = (
            f"Your avg monthly savings (₹{avg_monthly_savings:,.0f}) covers the "
            f"₹{monthly_needed:,.0f}/month needed."
        )
    else:
        on_track = False
        status_label = "Behind Pace"
        status_reason = (
            f"Need ₹{monthly_needed:,.0f}/month, while your avg monthly savings is "
            f"₹{max(0.0, avg_monthly_savings):,.0f}."
        )

    return {
        "id": goal.id,
        "name": goal.name,
        "target_amount": round(target, 2),
        "saved_amount": round(saved, 2),
        "remaining_amount": remaining,
        "deadline": goal.deadline.isoformat(),
        "progress_percent": progress_pct,
        "months_remaining": months_left,
        "monthly_saving_needed": monthly_needed,
        "avg_monthly_savings": avg_monthly_savings,
        "on_track": on_track,
        "status_label": status_label,
        "status_reason": status_reason,
    }


@router.get("")
def list_goals(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_regular_user),
):
    avg_savings = compute_avg_monthly_savings(db, current_user.id)
    goals = (
        db.query(FinancialGoal)
        .filter(FinancialGoal.user_id == current_user.id)
        .order_by(FinancialGoal.deadline.asc(), FinancialGoal.id.desc())
        .all()
    )
    return {
        "avg_monthly_savings": avg_savings,
        "goals": [evaluate_goal(g, avg_savings) for g in goals],
    }


@router.post("", status_code=status.HTTP_201_CREATED)
def create_goal(
    payload: FinancialGoalCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_regular_user),
):
    goal = FinancialGoal(
        user_id=current_user.id,
        name=payload.name,
        target_amount=round(payload.target_amount, 2),
        saved_amount=round(payload.saved_amount, 2),
        deadline=payload.deadline,
    )
    db.add(goal)
    db.commit()
    db.refresh(goal)
    avg_savings = compute_avg_monthly_savings(db, current_user.id)
    return evaluate_goal(goal, avg_savings)


@router.put("/{goal_id}")
def update_goal(
    goal_id: int,
    payload: FinancialGoalUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_regular_user),
):
    goal = (
        db.query(FinancialGoal)
        .filter(FinancialGoal.id == goal_id, FinancialGoal.user_id == current_user.id)
        .first()
    )
    if not goal:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Goal not found.")

    if payload.name is not None:
        cleaned = payload.name.strip()
        if len(cleaned) < 2:
            raise HTTPException(status_code=400, detail="Goal name must be at least 2 characters.")
        goal.name = cleaned
    if payload.target_amount is not None:
        goal.target_amount = round(payload.target_amount, 2)
    if payload.saved_amount is not None:
        goal.saved_amount = round(payload.saved_amount, 2)
    if payload.deadline is not None:
        goal.deadline = payload.deadline

    db.commit()
    db.refresh(goal)
    avg_savings = compute_avg_monthly_savings(db, current_user.id)
    return evaluate_goal(goal, avg_savings)


@router.post("/{goal_id}/contribute")
def contribute_to_goal(
    goal_id: int,
    payload: GoalContributeRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_regular_user),
):
    goal = (
        db.query(FinancialGoal)
        .filter(FinancialGoal.id == goal_id, FinancialGoal.user_id == current_user.id)
        .first()
    )
    if not goal:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Goal not found.")

    goal.saved_amount = round(float(goal.saved_amount) + payload.amount, 2)
    db.commit()
    db.refresh(goal)
    avg_savings = compute_avg_monthly_savings(db, current_user.id)
    return evaluate_goal(goal, avg_savings)


@router.delete("/{goal_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_goal(
    goal_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_regular_user),
):
    goal = (
        db.query(FinancialGoal)
        .filter(FinancialGoal.id == goal_id, FinancialGoal.user_id == current_user.id)
        .first()
    )
    if not goal:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Goal not found.")

    db.delete(goal)
    db.commit()
    return None
