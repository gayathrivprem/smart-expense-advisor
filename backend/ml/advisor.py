"""
Rule-Based Financial Advisor Chatbot.
Matches user questions to intents and computes every figure directly from SQLite.
Provides general budgeting guidance only (never investment, tax, or legal advice).
"""
from datetime import date
import re
from typing import List

from ml.anomaly import detect_anomalies
from ml.predictor import predict_expenses

DISCLAIMER = (
    "General budgeting guidance only — not investment, tax, or legal advice."
)


def _fmt_inr(value: float) -> str:
    """Format a number in Indian Rupee grouping (e.g., ₹1,25,000)."""
    neg = value < 0
    val = abs(round(value))
    s = str(int(val))
    if len(s) <= 3:
        formatted = s
    else:
        last3 = s[-3:]
        rest = s[:-3]
        parts = []
        while len(rest) > 2:
            parts.append(rest[-2:])
            rest = rest[:-2]
        if rest:
            parts.append(rest)
        formatted = ",".join(reversed(parts)) + "," + last3
    return f"{'-' if neg else ''}₹{formatted}"


def compute_budget_summary(incomes: list, expenses: list, saved_budgets: dict, saved_goal: float | None) -> dict:
    """
    Compute suggested category limits, savings target, and current month usage %.
    Used by both the Budget endpoint and the Financial Advisor.
    """
    today = date.today()
    cur_ym = today.strftime("%Y-%m")

    # Current month totals
    month_income = sum(float(i.amount) for i in incomes if i.date.strftime("%Y-%m") == cur_ym)
    month_expenses = [e for e in expenses if e.date.strftime("%Y-%m") == cur_ym]
    month_spent = sum(float(e.amount) for e in month_expenses)

    # Active months count for historical averages
    expense_months = {e.date.strftime("%Y-%m") for e in expenses}
    income_months = {i.date.strftime("%Y-%m") for i in incomes}
    n_exp_months = max(1, len(expense_months))
    n_inc_months = max(1, len(income_months))

    avg_monthly_income = sum(float(i.amount) for i in incomes) / n_inc_months if incomes else 0.0
    effective_income = month_income if month_income > 0 else avg_monthly_income

    # Suggested savings target: 20% of monthly income (or user's saved target if set)
    suggested_savings = round(effective_income * 0.20, 2) if effective_income > 0 else 0.0
    active_savings_target = saved_goal if saved_goal is not None else suggested_savings

    # Category-wise historical averages and current month spending
    cat_totals = {}
    cat_current = {}
    all_cat_names = {}
    for e in expenses:
        cid = e.category_id
        cname = e.category.name if e.category else "Others"
        all_cat_names[cid] = cname
        cat_totals[cid] = cat_totals.get(cid, 0.0) + float(e.amount)
        if e.date.strftime("%Y-%m") == cur_ym:
            cat_current[cid] = cat_current.get(cid, 0.0) + float(e.amount)

    # Also include categories that have saved budgets even if no expenses yet
    for cid, info in saved_budgets.items():
        all_cat_names.setdefault(cid, info["category_name"])

    items = []
    overspent_categories = []
    for cid, cname in all_cat_names.items():
        hist_avg = cat_totals.get(cid, 0.0) / n_exp_months
        # Suggest a realistic limit: 95% of historical average (or current spend if brand new)
        suggested_limit = round(max(hist_avg * 0.95, 500.0 if hist_avg > 0 else 0.0), 2)
        if cid in saved_budgets:
            limit = float(saved_budgets[cid]["monthly_limit"])
        else:
            limit = suggested_limit

        spent = round(cat_current.get(cid, 0.0), 2)
        usage_pct = round((spent / limit) * 100, 1) if limit > 0 else (100.0 if spent > 0 else 0.0)
        is_over = limit > 0 and spent > limit
        if is_over:
            overspent_categories.append(cname)

        items.append({
            "category_id": cid,
            "category_name": cname,
            "suggested_limit": suggested_limit,
            "monthly_limit": round(limit, 2),
            "spent_this_month": spent,
            "usage_percent": usage_pct,
            "is_overspent": is_over,
        })

    items.sort(key=lambda x: x["spent_this_month"], reverse=True)
    total_budget = sum(x["monthly_limit"] for x in items)

    return {
        "month": today.strftime("%B %Y"),
        "month_income": round(month_income, 2),
        "month_spent": round(month_spent, 2),
        "total_budget": round(total_budget, 2),
        "suggested_savings_target": suggested_savings,
        "savings_target": round(active_savings_target, 2),
        "actual_savings_this_month": round(month_income - month_spent, 2),
        "overspent_categories": overspent_categories,
        "categories": items,
    }


def answer_question(question: str, incomes: list, expenses: list, saved_budgets: dict, saved_goal: float | None) -> dict:
    """Match user's question to an intent and generate a DB-grounded answer."""
    q = question.lower().strip()
    today = date.today()
    cur_ym = today.strftime("%Y-%m")

    month_income = sum(float(i.amount) for i in incomes if i.date.strftime("%Y-%m") == cur_ym)
    month_expenses = [e for e in expenses if e.date.strftime("%Y-%m") == cur_ym]
    month_spent = sum(float(e.amount) for e in month_expenses)

    # 1. Restricted domain check (investment / tax / legal)
    if re.search(r"\b(stock|mutual fund|crypto|bitcoin|share market|tax|itr|legal|lawyer|invest|etf|fd|sip)\b", q):
        return {
            "intent": "out_of_scope",
            "answer": (
                "I can only help with general personal budgeting and expense tracking based on your recorded "
                "income and expenses. I cannot provide investment, tax, or legal advice."
            ),
            "disclaimer": DISCLAIMER,
        }

    # 2. Predicted expense
    if re.search(r"(predict|forecast|next month|estimate|future)", q):
        pred = predict_expenses(expenses)
        if pred["months_count"] == 0:
            ans = "You don't have any expenses recorded yet, so I cannot predict next month's spending."
        else:
            top_cats = pred["category_predictions"][:3]
            cat_str = ", ".join(f"{c['category']} ({_fmt_inr(c['predicted_amount'])})" for c in top_cats)
            ans = (
                f"Your predicted expense for {pred['next_month']} is {_fmt_inr(pred['predicted_total'])} "
                f"(using {pred['model_used']}). Top projected categories: {cat_str}."
            )
        return {"intent": "predicted_expense", "answer": ans, "disclaimer": DISCLAIMER}

    # 3. Highest category
    if re.search(r"(highest|top|most|biggest|largest).*(categor|spend|spent)|which category", q):
        target_expenses = month_expenses if month_expenses else expenses
        label = "this month" if month_expenses else "overall"
        if not target_expenses:
            ans = "No expenses have been recorded yet."
        else:
            by_cat = {}
            for e in target_expenses:
                cname = e.category.name if e.category else "Others"
                by_cat[cname] = by_cat.get(cname, 0.0) + float(e.amount)
            top_cat, top_val = max(by_cat.items(), key=lambda x: x[1])
            total_ref = sum(by_cat.values())
            share = (top_val / total_ref * 100) if total_ref > 0 else 0
            ans = (
                f"Your highest spending category {label} is {top_cat} at {_fmt_inr(top_val)} "
                f"({share:.1f}% of your {_fmt_inr(total_ref)} total)."
            )
        return {"intent": "highest_category", "answer": ans, "disclaimer": DISCLAIMER}

    # 4. How much can I save?
    if re.search(r"(how much.*save|can i save|savings|balance|leftover)", q):
        if month_income == 0 and month_spent == 0:
            ans = "Add your income and expenses for this month so I can calculate your savings capacity."
        else:
            balance = month_income - month_spent
            rate = (balance / month_income * 100) if month_income > 0 else 0.0
            suggested_target = round(month_income * 0.20, 2)
            if balance >= 0:
                ans = (
                    f"This month you earned {_fmt_inr(month_income)} and spent {_fmt_inr(month_spent)}, "
                    f"leaving {_fmt_inr(balance)} ({rate:.1f}% savings rate). "
                    f"A healthy 20% savings target on your income is {_fmt_inr(suggested_target)}."
                )
            else:
                ans = (
                    f"This month your expenses ({_fmt_inr(month_spent)}) exceed your recorded income "
                    f"({_fmt_inr(month_income)}) by {_fmt_inr(abs(balance))}. Consider reviewing discretionary categories."
                )
        return {"intent": "savings_capacity", "answer": ans, "disclaimer": DISCLAIMER}

    # 5. How can I reduce expenses?
    if re.search(r"(reduce|cut|lower|control|save more|tips|advice|overspend)", q):
        budget_info = compute_budget_summary(incomes, expenses, saved_budgets, saved_goal)
        if not expenses:
            ans = "Record a few weeks of expenses first so I can spot where you can cut back."
        else:
            discretionary = [
                c for c in budget_info["categories"]
                if c["category_name"] in {"Food", "Shopping", "Entertainment", "Travel", "Others"}
                and c["spent_this_month"] > 0
            ]
            over = budget_info["overspent_categories"]
            tips = []
            if over:
                tips.append(f"You are currently over budget in: {', '.join(over)}.")
            if discretionary:
                top_disc = discretionary[0]
                cut_15 = top_disc["spent_this_month"] * 0.15
                tips.append(
                    f"Your biggest discretionary spend this month is {top_disc['category_name']} "
                    f"({_fmt_inr(top_disc['spent_this_month'])}). Trimming it by 15% would save {_fmt_inr(cut_15)}."
                )
            if not tips:
                top_any = budget_info["categories"][0] if budget_info["categories"] else None
                if top_any:
                    tips.append(
                        f"Your largest category is {top_any['category_name']} "
                        f"({_fmt_inr(top_any['spent_this_month'])} this month). Setting a strict monthly cap can help."
                    )
            tips.append("Review flagged unusual transactions and compare weekly totals before non-essential purchases.")
            ans = " ".join(tips)
        return {"intent": "reduce_expenses", "answer": ans, "disclaimer": DISCLAIMER}

    # 6. Unusual spending
    if re.search(r"(unusual|anomal|abnormal|flag|weird|spike)", q):
        anom = detect_anomalies(expenses)
        if anom["insufficient_data"]:
            ans = anom["message"]
        else:
            unreviewed = [a for a in anom["anomalies"] if not a["is_reviewed"]]
            ans = (
                f"Isolation Forest found {len(anom['anomalies'])} unusual transaction(s), "
                f"with {len(unreviewed)} still awaiting review."
            )
        return {"intent": "unusual_spending", "answer": ans, "disclaimer": DISCLAIMER}

    # 7. How much did I spend this month?
    if re.search(r"(spend|spent|expense|total).*(this month|month)|how much did i spend", q):
        ans = (
            f"This month ({today.strftime('%B %Y')}) you have spent {_fmt_inr(month_spent)} "
            f"across {len(month_expenses)} transaction(s), against {_fmt_inr(month_income)} in recorded income."
        )
        return {"intent": "total_spent_this_month", "answer": ans, "disclaimer": DISCLAIMER}

    # 8. Budget status
    if re.search(r"(budget|limit)", q):
        b = compute_budget_summary(incomes, expenses, saved_budgets, saved_goal)
        ans = (
            f"Your total monthly budget limit is {_fmt_inr(b['total_budget'])}, and you have spent "
            f"{_fmt_inr(b['month_spent'])} this month. Overspent categories: "
            f"{', '.join(b['overspent_categories']) if b['overspent_categories'] else 'None'}."
        )
        return {"intent": "budget_status", "answer": ans, "disclaimer": DISCLAIMER}

    # Default help response
    return {
        "intent": "help",
        "answer": (
            "I can answer questions from your financial records, such as: "
            "'How much did I spend this month?', 'Which category is highest?', "
            "'How much can I save?', 'What is my predicted expense?', or 'How can I reduce expenses?'."
        ),
        "disclaimer": DISCLAIMER,
    }
