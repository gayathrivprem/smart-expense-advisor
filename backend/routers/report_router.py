"""
Dashboard summary and Financial Reports routes (Monthly Summary, CSV export, PDF download).
"""
import csv
from datetime import date
import io
from typing import Optional

from fastapi import APIRouter, Depends, Query
from fastapi.responses import Response, StreamingResponse
from fpdf import FPDF
from sqlalchemy.orm import Session, joinedload

from auth import get_current_regular_user
from database import get_db
from ml.predictor import predict_expenses
from models import Expense, Income, User
from routers.recurring_router import get_upcoming_dues, process_due_recurring_expenses

router = APIRouter(prefix="/api", tags=["Dashboard & Reports"])


def _ym_label(ym: str) -> str:
    y, m = map(int, ym.split("-"))
    return date(y, m, 1).strftime("%b %Y")


def _fmt_inr_ascii(val: float) -> str:
    """Format INR for standard PDF fonts (which do not support the Unicode ₹ glyph)."""
    neg = val < 0
    s = str(int(abs(round(val))))
    if len(s) <= 3:
        grouped = s
    else:
        last3 = s[-3:]
        rest = s[:-3]
        parts = []
        while len(rest) > 2:
            parts.append(rest[-2:])
            rest = rest[:-2]
        if rest:
            parts.append(rest)
        grouped = ",".join(reversed(parts)) + "," + last3
    return f"{'-' if neg else ''}Rs. {grouped}"


@router.get("/dashboard")
def get_dashboard(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_regular_user),
):
    """Return all KPIs and chart series for the user dashboard."""
    process_due_recurring_expenses(db, current_user.id)
    incomes = db.query(Income).filter(Income.user_id == current_user.id).all()
    expenses = (
        db.query(Expense)
        .options(joinedload(Expense.category))
        .filter(Expense.user_id == current_user.id)
        .order_by(Expense.date.asc())
        .all()
    )

    today = date.today()
    cur_ym = today.strftime("%Y-%m")

    month_income = sum(float(i.amount) for i in incomes if i.date.strftime("%Y-%m") == cur_ym)
    month_expenses = [e for e in expenses if e.date.strftime("%Y-%m") == cur_ym]
    month_expense = sum(float(e.amount) for e in month_expenses)
    balance = month_income - month_expense
    savings_pct = round((balance / month_income) * 100, 1) if month_income > 0 else 0.0

    # Category breakdown for this month
    cat_map = {}
    for e in month_expenses:
        cname = e.category.name if e.category else "Others"
        cat_map[cname] = cat_map.get(cname, 0.0) + float(e.amount)
    category_breakdown = [
        {"name": k, "value": round(v, 2)}
        for k, v in sorted(cat_map.items(), key=lambda x: x[1], reverse=True)
    ]
    top_category = category_breakdown[0] if category_breakdown else None

    # Prediction for next month
    pred = predict_expenses(expenses)

    # Last 6 months Income vs Expense chart
    last_6_yms = []
    y, m = today.year, today.month
    for _ in range(6):
        last_6_yms.append(f"{y:04d}-{m:02d}")
        if m == 1:
            y -= 1
            m = 12
        else:
            m -= 1
    last_6_yms.reverse()

    inc_by_ym = {}
    for i in incomes:
        ym = i.date.strftime("%Y-%m")
        inc_by_ym[ym] = inc_by_ym.get(ym, 0.0) + float(i.amount)
    exp_by_ym = {}
    for e in expenses:
        ym = e.date.strftime("%Y-%m")
        exp_by_ym[ym] = exp_by_ym.get(ym, 0.0) + float(e.amount)

    income_vs_expense = [
        {
            "month": _ym_label(ym),
            "income": round(inc_by_ym.get(ym, 0.0), 2),
            "expense": round(exp_by_ym.get(ym, 0.0), 2),
        }
        for ym in last_6_yms
    ]

    return {
        "current_month": today.strftime("%B %Y"),
        "month_income": round(month_income, 2),
        "month_expense": round(month_expense, 2),
        "balance": round(balance, 2),
        "savings_percent": savings_pct,
        "top_category": top_category,
        "predicted_next_month": pred["predicted_total"],
        "prediction_model": pred["model_used"],
        "category_breakdown": category_breakdown,
        "income_vs_expense": income_vs_expense,
        "upcoming_dues": get_upcoming_dues(db, current_user.id),
    }


def _build_monthly_summary(incomes: list, expenses: list):
    months_set = {i.date.strftime("%Y-%m") for i in incomes} | {e.date.strftime("%Y-%m") for e in expenses}
    summaries = []
    for ym in sorted(months_set, reverse=True):
        m_inc = sum(float(i.amount) for i in incomes if i.date.strftime("%Y-%m") == ym)
        m_exps = [e for e in expenses if e.date.strftime("%Y-%m") == ym]
        m_exp_total = sum(float(e.amount) for e in m_exps)
        savings = m_inc - m_exp_total
        savings_pct = round((savings / m_inc) * 100, 1) if m_inc > 0 else 0.0
        cat_totals = {}
        for e in m_exps:
            cname = e.category.name if e.category else "Others"
            cat_totals[cname] = cat_totals.get(cname, 0.0) + float(e.amount)
        top_cat = max(cat_totals.items(), key=lambda x: x[1])[0] if cat_totals else "-"
        summaries.append({
            "ym": ym,
            "month": _ym_label(ym),
            "income": round(m_inc, 2),
            "expense": round(m_exp_total, 2),
            "savings": round(savings, 2),
            "savings_percent": savings_pct,
            "top_category": top_cat,
            "transaction_count": len(m_exps),
        })
    return summaries


@router.get("/reports/summary")
def get_reports_summary(
    month: Optional[str] = Query(default=None, pattern=r"^\d{4}-\d{2}$"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_regular_user),
):
    """Return monthly summary rows and category breakdown for optional YYYY-MM filter."""
    incomes = db.query(Income).filter(Income.user_id == current_user.id).all()
    expenses = (
        db.query(Expense)
        .options(joinedload(Expense.category))
        .filter(Expense.user_id == current_user.id)
        .order_by(Expense.date.desc())
        .all()
    )

    monthly_summaries = _build_monthly_summary(incomes, expenses)

    filtered_expenses = [e for e in expenses if not month or e.date.strftime("%Y-%m") == month]
    cat_totals = {}
    for e in filtered_expenses:
        cname = e.category.name if e.category else "Others"
        cat_totals[cname] = cat_totals.get(cname, 0.0) + float(e.amount)
    category_summary = [
        {"category": k, "total": round(v, 2)}
        for k, v in sorted(cat_totals.items(), key=lambda x: x[1], reverse=True)
    ]

    return {
        "selected_month": month,
        "monthly_summaries": monthly_summaries,
        "category_summary": category_summary,
    }


@router.get("/reports/compare")
def compare_months(
    month1: Optional[str] = Query(default=None, pattern=r"^\d{4}-\d{2}$"),
    month2: Optional[str] = Query(default=None, pattern=r"^\d{4}-\d{2}$"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_regular_user),
):
    """Compare income, expenses, savings, and category spending across any two months."""
    incomes = db.query(Income).filter(Income.user_id == current_user.id).all()
    expenses = (
        db.query(Expense)
        .options(joinedload(Expense.category))
        .filter(Expense.user_id == current_user.id)
        .all()
    )

    months_sorted = sorted(
        {i.date.strftime("%Y-%m") for i in incomes} | {e.date.strftime("%Y-%m") for e in expenses},
        reverse=True,
    )
    available_months = [{"ym": ym, "label": _ym_label(ym)} for ym in months_sorted]

    if not months_sorted:
        return {
            "available_months": [],
            "month1": None,
            "month2": None,
            "summary": None,
            "categories": [],
        }

    m2 = month2 or months_sorted[0]
    m1 = month1 or (months_sorted[1] if len(months_sorted) > 1 else months_sorted[0])

    def _month_stats(target_ym: str):
        inc = sum(float(i.amount) for i in incomes if i.date.strftime("%Y-%m") == target_ym)
        exps = [e for e in expenses if e.date.strftime("%Y-%m") == target_ym]
        exp_total = sum(float(e.amount) for e in exps)
        cats = {}
        for e in exps:
            cname = e.category.name if e.category else "Others"
            cats[cname] = cats.get(cname, 0.0) + float(e.amount)
        return {
            "ym": target_ym,
            "label": _ym_label(target_ym),
            "income": round(inc, 2),
            "expense": round(exp_total, 2),
            "savings": round(inc - exp_total, 2),
            "cats": cats,
        }

    s1 = _month_stats(m1)
    s2 = _month_stats(m2)
    all_cats = sorted(set(s1["cats"].keys()) | set(s2["cats"].keys()))

    cat_rows = []
    for cname in all_cats:
        v1 = round(s1["cats"].get(cname, 0.0), 2)
        v2 = round(s2["cats"].get(cname, 0.0), 2)
        diff = round(v2 - v1, 2)
        pct = round((diff / v1) * 100, 1) if v1 > 0 else (100.0 if v2 > 0 else 0.0)
        cat_rows.append({
            "category": cname,
            "month1_amount": v1,
            "month2_amount": v2,
            "difference": diff,
            "percent_change": pct,
        })
    cat_rows.sort(key=lambda x: max(x["month1_amount"], x["month2_amount"]), reverse=True)

    return {
        "available_months": available_months,
        "month1": {"ym": s1["ym"], "label": s1["label"]},
        "month2": {"ym": s2["ym"], "label": s2["label"]},
        "summary": {
            "month1_income": s1["income"],
            "month2_income": s2["income"],
            "month1_expense": s1["expense"],
            "month2_expense": s2["expense"],
            "expense_diff": round(s2["expense"] - s1["expense"], 2),
            "month1_savings": s1["savings"],
            "month2_savings": s2["savings"],
        },
        "categories": cat_rows,
    }


@router.get("/reports/csv")
def export_csv(
    month: Optional[str] = Query(default=None, pattern=r"^\d{4}-\d{2}$"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_regular_user),
):
    """Download expenses (and summary) as a CSV file."""
    expenses = (
        db.query(Expense)
        .options(joinedload(Expense.category))
        .filter(Expense.user_id == current_user.id)
        .order_by(Expense.date.desc(), Expense.id.desc())
        .all()
    )
    if month:
        expenses = [e for e in expenses if e.date.strftime("%Y-%m") == month]

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Date (DD-MM-YYYY)", "Category", "Description", "Amount (INR)"])
    for e in expenses:
        writer.writerow([
            e.date.strftime("%d-%m-%Y"),
            e.category.name if e.category else "Others",
            e.description,
            f"{e.amount:.2f}",
        ])

    filename = f"expense_report_{month or 'all'}.csv"
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/reports/pdf")
def export_pdf(
    month: Optional[str] = Query(default=None, pattern=r"^\d{4}-\d{2}$"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_regular_user),
):
    """Generate and download a PDF financial summary report."""
    incomes = db.query(Income).filter(Income.user_id == current_user.id).all()
    expenses = (
        db.query(Expense)
        .options(joinedload(Expense.category))
        .filter(Expense.user_id == current_user.id)
        .order_by(Expense.date.desc(), Expense.id.desc())
        .all()
    )

    summaries = _build_monthly_summary(incomes, expenses)
    if month:
        summaries = [s for s in summaries if s["ym"] == month]
        filtered_expenses = [e for e in expenses if e.date.strftime("%Y-%m") == month]
    else:
        filtered_expenses = expenses

    pdf = FPDF()
    pdf.set_auto_page_break(auto=True, margin=15)
    pdf.add_page()

    # Title
    pdf.set_font("Helvetica", "B", 16)
    pdf.cell(0, 10, "Smart Expense Advisor - Financial Report", ln=True)
    pdf.set_font("Helvetica", "", 10)
    period_label = _ym_label(month) if month else "All Recorded Months"
    pdf.cell(0, 6, f"User: {current_user.name} ({current_user.email})  |  Period: {period_label}", ln=True)
    pdf.cell(0, 6, f"Generated on: {date.today().strftime('%d-%m-%Y')}", ln=True)
    pdf.ln(5)

    # Monthly Summary Table
    pdf.set_font("Helvetica", "B", 12)
    pdf.cell(0, 8, "Monthly Summary", ln=True)
    pdf.set_font("Helvetica", "B", 9)
    col_widths = [30, 35, 35, 35, 25, 30]
    headers = ["Month", "Income", "Expense", "Savings", "Rate %", "Top Category"]
    for w, h in zip(col_widths, headers):
        pdf.cell(w, 8, h, border=1)
    pdf.ln()

    pdf.set_font("Helvetica", "", 9)
    if not summaries:
        pdf.cell(sum(col_widths), 8, "No monthly records found for the selected period.", border=1, ln=True)
    else:
        for row in summaries[:12]:
            vals = [
                row["month"],
                _fmt_inr_ascii(row["income"]),
                _fmt_inr_ascii(row["expense"]),
                _fmt_inr_ascii(row["savings"]),
                f"{row['savings_percent']}%",
                row["top_category"][:16],
            ]
            for w, v in zip(col_widths, vals):
                pdf.cell(w, 7, v, border=1)
            pdf.ln()

    pdf.ln(6)

    # Recent / Filtered Expenses Table
    pdf.set_font("Helvetica", "B", 12)
    pdf.cell(0, 8, f"Expense Transactions ({len(filtered_expenses)} total, showing up to 40)", ln=True)
    pdf.set_font("Helvetica", "B", 9)
    exp_widths = [28, 35, 92, 35]
    for w, h in zip(exp_widths, ["Date", "Category", "Description", "Amount"]):
        pdf.cell(w, 8, h, border=1)
    pdf.ln()

    pdf.set_font("Helvetica", "", 9)
    if not filtered_expenses:
        pdf.cell(sum(exp_widths), 8, "No expense records found.", border=1, ln=True)
    else:
        for e in filtered_expenses[:40]:
            cname = e.category.name if e.category else "Others"
            desc = (e.description[:44] + "...") if len(e.description) > 47 else e.description
            # Strip non-latin1 characters safely for standard Helvetica
            desc_safe = desc.encode("latin-1", "replace").decode("latin-1")
            vals = [
                e.date.strftime("%d-%m-%Y"),
                cname[:18],
                desc_safe,
                _fmt_inr_ascii(e.amount),
            ]
            for w, v in zip(exp_widths, vals):
                pdf.cell(w, 7, v, border=1)
            pdf.ln()

    pdf_bytes = bytes(pdf.output())
    filename = f"financial_report_{month or 'all'}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
