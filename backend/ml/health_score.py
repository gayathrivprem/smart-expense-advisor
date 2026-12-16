"""
Financial Health Score Module (0-100).
Calculated transparently from four 25-point pillars:
1. Savings Rate
2. Budget Adherence
3. Spending Stability
4. EMI Share of Income
"""
from datetime import date
import numpy as np

from ml.advisor import compute_budget_summary


def compute_financial_health_score(incomes: list, expenses: list, saved_budgets: dict, saved_goal: float | None) -> dict:
    today = date.today()
    cur_ym = today.strftime("%Y-%m")

    if not incomes and not expenses:
        return {
            "has_data": False,
            "total_score": 0,
            "grade": "No Data",
            "message": "Add income and expenses to calculate your Financial Health Score.",
            "breakdown": [],
            "tips": ["Start by recording your monthly income and expenses."],
        }

    # Monthly income reference (current month or historical monthly average)
    cur_income = sum(float(i.amount) for i in incomes if i.date.strftime("%Y-%m") == cur_ym)
    cur_expense = sum(float(e.amount) for e in expenses if e.date.strftime("%Y-%m") == cur_ym)

    inc_months = {i.date.strftime("%Y-%m") for i in incomes}
    exp_months = {e.date.strftime("%Y-%m") for e in expenses}
    avg_income = (sum(float(i.amount) for i in incomes) / len(inc_months)) if inc_months else 0.0
    avg_expense = (sum(float(e.amount) for e in expenses) / len(exp_months)) if exp_months else 0.0

    ref_income = cur_income if cur_income > 0 else avg_income
    ref_expense = cur_expense if cur_income > 0 else avg_expense

    tips = []

    # 1. Savings Rate (0-25): 30%+ savings rate -> full 25 points
    if ref_income > 0:
        savings_rate = max(0.0, ((ref_income - ref_expense) / ref_income) * 100.0)
        savings_score = round(min(25.0, (savings_rate / 30.0) * 25.0), 1)
    else:
        savings_rate = 0.0
        savings_score = 0.0
        tips.append("Record your monthly income so your savings rate can be scored accurately.")

    if savings_rate < 20.0 and ref_income > 0:
        tips.append(
            f"Increase your savings rate from {savings_rate:.1f}% toward 20–30% by trimming top discretionary categories."
        )

    # 2. Budget Adherence (0-25): % of budgeted categories within monthly limit
    budget_summary = compute_budget_summary(incomes, expenses, saved_budgets, saved_goal)
    active_cats = [c for c in budget_summary["categories"] if c["monthly_limit"] > 0]
    if active_cats:
        within_count = sum(1 for c in active_cats if not c["is_overspent"])
        adherence_pct = (within_count / len(active_cats)) * 100.0
        budget_score = round((within_count / len(active_cats)) * 25.0, 1)
        if budget_summary["overspent_categories"]:
            tips.append(
                f"Stay within limits for overspent categories: {', '.join(budget_summary['overspent_categories'])}."
            )
    else:
        adherence_pct = 0.0
        budget_score = 12.5
        tips.append("Set category limits on the Budget page to track budget adherence.")

    # 3. Spending Stability (0-25): lower monthly Coefficient of Variation = higher stability
    monthly_exp_totals = {}
    for e in expenses:
        ym = e.date.strftime("%Y-%m")
        monthly_exp_totals[ym] = monthly_exp_totals.get(ym, 0.0) + float(e.amount)
    vals = list(monthly_exp_totals.values())
    if len(vals) >= 2 and np.mean(vals) > 0:
        cv = float(np.std(vals, ddof=0) / np.mean(vals))
        stability_score = round(max(0.0, 25.0 * (1.0 - min(cv, 1.0))), 1)
        stability_metric = f"CV {cv:.2f} across {len(vals)} months"
        if cv > 0.25:
            tips.append("Your monthly spending fluctuates significantly; review unusual spikes and use budgets to smooth out costs.")
    else:
        stability_score = 15.0
        stability_metric = f"Baseline ({len(vals)} month of data)"

    # 4. EMI Share (0-25): EMI <= 10% of income -> 25 pts; 50%+ -> 0 pts
    cur_emi = sum(
        float(e.amount)
        for e in expenses
        if e.date.strftime("%Y-%m") == cur_ym and (e.category and e.category.name.lower() == "emi")
    )
    avg_emi = (
        sum(float(e.amount) for e in expenses if e.category and e.category.name.lower() == "emi")
        / max(1, len(exp_months))
    )
    ref_emi = cur_emi if cur_income > 0 else avg_emi
    if ref_income > 0:
        emi_share_pct = (ref_emi / ref_income) * 100.0
        if emi_share_pct <= 10.0:
            emi_score = 25.0
        elif emi_share_pct >= 50.0:
            emi_score = 0.0
        else:
            emi_score = round(25.0 * (1.0 - (emi_share_pct - 10.0) / 40.0), 1)
        if emi_share_pct > 25.0:
            tips.append(f"Your EMI burden is {emi_share_pct:.1f}% of income; try keeping total EMIs under 20–25%.")
    else:
        emi_share_pct = 0.0
        emi_score = 12.5

    total_score = int(round(savings_score + budget_score + stability_score + emi_score))
    total_score = max(0, min(100, total_score))

    if total_score >= 80:
        grade = "Excellent"
    elif total_score >= 60:
        grade = "Good"
    elif total_score >= 40:
        grade = "Fair"
    else:
        grade = "Needs Attention"

    if not tips:
        tips.append("Great job! Maintain your current savings rate and stay within your category budgets.")

    breakdown = [
        {
            "pillar": "Savings Rate",
            "score": savings_score,
            "max_score": 25,
            "metric": f"{savings_rate:.1f}% of income saved",
            "formula": "Full 25 pts at 30%+ monthly savings rate.",
        },
        {
            "pillar": "Budget Adherence",
            "score": budget_score,
            "max_score": 25,
            "metric": f"{adherence_pct:.0f}% of categories within limit" if active_cats else "No budgets set yet",
            "formula": "Proportion of budgeted categories staying within monthly limit.",
        },
        {
            "pillar": "Spending Stability",
            "score": stability_score,
            "max_score": 25,
            "metric": stability_metric,
            "formula": "Based on month-to-month Coefficient of Variation (lower variance = higher score).",
        },
        {
            "pillar": "EMI Share",
            "score": emi_score,
            "max_score": 25,
            "metric": f"{emi_share_pct:.1f}% of income goes to EMI",
            "formula": "Full 25 pts when EMI is 10% or less of monthly income.",
        },
    ]

    return {
        "has_data": True,
        "total_score": total_score,
        "grade": grade,
        "message": f"Your financial health score is {total_score}/100 ({grade}).",
        "breakdown": breakdown,
        "tips": tips,
    }
