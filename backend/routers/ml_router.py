"""
ML & Advisory routes: Smart Entry parsing, Expense Prediction, Anomaly Detection,
Smart Budgeting, and Rule-Based Financial Advisor Chat.
"""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload

from auth import get_current_regular_user
from database import get_db
from ml.advisor import _fmt_inr, answer_question, compute_budget_summary
from ml.anomaly import detect_anomalies
from ml.categorizer import parse_smart_entry
from ml.health_score import compute_financial_health_score
from ml.predictor import predict_expenses
from models import Budget, Category, Expense, FinancialGoal, Income, SavingsGoal, User
from routers.goals_router import compute_avg_monthly_savings, evaluate_goal
from routers.recurring_router import get_upcoming_dues, process_due_recurring_expenses
from schemas import (
    AdvisorRequest,
    AdvisorResponse,
    BudgetBulkUpdate,
    SmartEntryRequest,
    SmartEntryResponse,
)

router = APIRouter(prefix="/api", tags=["ML & Advisor"])


def _load_user_budget_context(db: Session, user_id: int):
    incomes = db.query(Income).filter(Income.user_id == user_id).all()
    expenses = (
        db.query(Expense)
        .options(joinedload(Expense.category))
        .filter(Expense.user_id == user_id)
        .order_by(Expense.date.asc())
        .all()
    )
    budget_rows = (
        db.query(Budget)
        .options(joinedload(Budget.category))
        .filter(Budget.user_id == user_id)
        .all()
    )
    saved_budgets = {
        b.category_id: {
            "category_name": b.category.name if b.category else "Others",
            "monthly_limit": b.monthly_limit,
        }
        for b in budget_rows
    }
    goal_row = db.query(SavingsGoal).filter(SavingsGoal.user_id == user_id).first()
    saved_goal = goal_row.target_amount if goal_row else None
    return incomes, expenses, saved_budgets, saved_goal


@router.post("/smart-entry/parse", response_model=SmartEntryResponse)
def smart_entry_parse(
    payload: SmartEntryRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_regular_user),
):
    """Extract amount, date, description and predict category from natural language text."""
    categories = db.query(Category).all()
    category_map = {c.name: c.id for c in categories}
    if not category_map:
        raise HTTPException(status_code=500, detail="No expense categories configured.")
    result = parse_smart_entry(payload.text, category_map)
    return SmartEntryResponse(**result)


@router.get("/predictions")
def get_predictions(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_regular_user),
):
    """Predict next month's total and category-wise expenses using ML regression comparison."""
    expenses = (
        db.query(Expense)
        .options(joinedload(Expense.category))
        .filter(Expense.user_id == current_user.id)
        .order_by(Expense.date.asc())
        .all()
    )
    return predict_expenses(expenses)


@router.get("/anomalies")
def get_anomalies(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_regular_user),
):
    """Detect unusual spending transactions using Isolation Forest."""
    expenses = (
        db.query(Expense)
        .options(joinedload(Expense.category))
        .filter(Expense.user_id == current_user.id)
        .order_by(Expense.date.desc())
        .all()
    )
    return detect_anomalies(expenses)


@router.get("/budgets")
def get_budgets(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_regular_user),
):
    """Return suggested and saved category budget limits, usage %, and savings target."""
    incomes, expenses, saved_budgets, saved_goal = _load_user_budget_context(db, current_user.id)
    return compute_budget_summary(incomes, expenses, saved_budgets, saved_goal)


@router.put("/budgets")
def update_budgets(
    payload: BudgetBulkUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_regular_user),
):
    """Save or update custom category monthly limits and savings target for the user."""
    valid_cat_ids = {c.id for c in db.query(Category.id).all()}
    for item in payload.budgets:
        if item.category_id not in valid_cat_ids:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Category ID {item.category_id} does not exist.",
            )
        existing = (
            db.query(Budget)
            .filter(Budget.user_id == current_user.id, Budget.category_id == item.category_id)
            .first()
        )
        if existing:
            existing.monthly_limit = round(item.monthly_limit, 2)
        else:
            db.add(Budget(
                user_id=current_user.id,
                category_id=item.category_id,
                monthly_limit=round(item.monthly_limit, 2),
            ))

    if payload.savings_target is not None:
        goal = db.query(SavingsGoal).filter(SavingsGoal.user_id == current_user.id).first()
        if goal:
            goal.target_amount = round(payload.savings_target, 2)
        else:
            db.add(SavingsGoal(user_id=current_user.id, target_amount=round(payload.savings_target, 2)))

    db.commit()
    incomes, expenses, saved_budgets, saved_goal = _load_user_budget_context(db, current_user.id)
    return compute_budget_summary(incomes, expenses, saved_budgets, saved_goal)


@router.post("/advisor/chat", response_model=AdvisorResponse)
def advisor_chat(
    payload: AdvisorRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_regular_user),
):
    """Answer financial questions using rule-based intent matching and DB calculations."""
    incomes, expenses, saved_budgets, saved_goal = _load_user_budget_context(db, current_user.id)
    result = answer_question(payload.question, incomes, expenses, saved_budgets, saved_goal)
    return AdvisorResponse(**result)


@router.get("/health-score")
def get_health_score(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_regular_user),
):
    """Calculate the 0-100 Financial Health Score and transparent breakdown."""
    incomes, expenses, saved_budgets, saved_goal = _load_user_budget_context(db, current_user.id)
    return compute_financial_health_score(incomes, expenses, saved_budgets, saved_goal)


@router.get("/simulator/baseline")
def get_simulator_baseline(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_regular_user),
):
    """Return average monthly income and category-wise spending baseline for the what-if simulator."""
    incomes, expenses, _, _ = _load_user_budget_context(db, current_user.id)
    inc_months = {i.date.strftime("%Y-%m") for i in incomes}
    exp_months = {e.date.strftime("%Y-%m") for e in expenses}
    n_inc_months = max(1, len(inc_months))
    n_exp_months = max(1, len(exp_months))

    monthly_income = round(sum(float(i.amount) for i in incomes) / n_inc_months, 2) if incomes else 0.0
    cat_sums = {}
    cat_names = {}
    for e in expenses:
        cid = e.category_id
        cat_names[cid] = e.category.name if e.category else "Others"
        cat_sums[cid] = cat_sums.get(cid, 0.0) + float(e.amount)

    categories = []
    for cid, total in cat_sums.items():
        categories.append({
            "category_id": cid,
            "category_name": cat_names[cid],
            "monthly_spend": round(total / n_exp_months, 2),
        })
    categories.sort(key=lambda x: x["monthly_spend"], reverse=True)

    monthly_expense = round(sum(c["monthly_spend"] for c in categories), 2)
    return {
        "monthly_income": monthly_income,
        "monthly_expense": monthly_expense,
        "current_monthly_savings": round(monthly_income - monthly_expense, 2),
        "categories": categories,
    }


@router.get("/notifications")
def get_notifications(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_regular_user),
):
    """Generate live in-app alerts for budgets (80%/100%), anomalies, upcoming dues, and goals."""
    process_due_recurring_expenses(db, current_user.id)
    incomes, expenses, saved_budgets, saved_goal = _load_user_budget_context(db, current_user.id)
    alerts = []

    # 1. Budget alerts at 80% and 100%
    budget_summary = compute_budget_summary(incomes, expenses, saved_budgets, saved_goal)
    for cat in budget_summary["categories"]:
        if cat["monthly_limit"] <= 0:
            continue
        if cat["usage_percent"] >= 100:
            alerts.append({
                "id": f"budget_100_{cat['category_id']}",
                "type": "budget_100",
                "severity": "critical",
                "title": f"{cat['category_name']} budget reached {cat['usage_percent']}%",
                "message": (
                    f"Spent {_fmt_inr(cat['spent_this_month'])} against your "
                    f"{_fmt_inr(cat['monthly_limit'])} monthly limit."
                ),
                "link": "/budget",
            })
        elif cat["usage_percent"] >= 80:
            alerts.append({
                "id": f"budget_80_{cat['category_id']}",
                "type": "budget_80",
                "severity": "warning",
                "title": f"{cat['category_name']} budget at {cat['usage_percent']}%",
                "message": (
                    f"Spent {_fmt_inr(cat['spent_this_month'])} of "
                    f"{_fmt_inr(cat['monthly_limit'])} limit."
                ),
                "link": "/budget",
            })

    # 2. Unreviewed unusual expenses
    anom = detect_anomalies(expenses)
    if not anom["insufficient_data"]:
        for item in anom["anomalies"]:
            if not item["is_reviewed"]:
                alerts.append({
                    "id": f"anomaly_{item['expense_id']}",
                    "type": "anomaly",
                    "severity": "warning",
                    "title": f"Unusual {item['category_name']} expense: {_fmt_inr(item['amount'])}",
                    "message": f"{item['description']} — {item['reason']}",
                    "link": "/anomalies",
                })

    # 3. Upcoming recurring dues (within next 7 days)
    for due in get_upcoming_dues(db, current_user.id):
        if due["days_until_due"] <= 7:
            when = "today" if due["days_until_due"] == 0 else f"in {due['days_until_due']} day(s)"
            alerts.append({
                "id": f"due_{due['id']}",
                "type": "upcoming_due",
                "severity": "info",
                "title": f"Upcoming due {when}: {due['description']} ({_fmt_inr(due['amount'])})",
                "message": f"Category: {due['category_name']} · Scheduled for {due['due_date']}.",
                "link": "/recurring",
            })

    # 4. Savings goal progress alerts
    goals = db.query(FinancialGoal).filter(FinancialGoal.user_id == current_user.id).all()
    if goals:
        avg_savings = compute_avg_monthly_savings(db, current_user.id)
        for g in goals:
            info = evaluate_goal(g, avg_savings)
            if info["remaining_amount"] == 0:
                alerts.append({
                    "id": f"goal_{g.id}",
                    "type": "goal_complete",
                    "severity": "positive",
                    "title": f"Goal achieved: {info['name']}",
                    "message": f"You reached your target of {_fmt_inr(info['target_amount'])}!",
                    "link": "/goals",
                })
            elif not info["on_track"]:
                alerts.append({
                    "id": f"goal_{g.id}",
                    "type": "goal_behind",
                    "severity": "warning",
                    "title": f"Goal behind pace: {info['name']} ({info['progress_percent']}%)",
                    "message": info["status_reason"],
                    "link": "/goals",
                })
            else:
                alerts.append({
                    "id": f"goal_{g.id}",
                    "type": "goal_progress",
                    "severity": "info",
                    "title": f"Goal on track: {info['name']} ({info['progress_percent']}%)",
                    "message": info["status_reason"],
                    "link": "/goals",
                })

    return {"count": len(alerts), "alerts": alerts}
