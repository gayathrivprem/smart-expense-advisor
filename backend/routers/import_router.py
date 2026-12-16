"""
CSV Import (Preview + Confirm) and Receipt OCR Scan routes.
"""
from datetime import date, datetime
import io
import re
from typing import List

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
import pandas as pd
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from auth import get_current_regular_user
from database import get_db
from ml.categorizer import get_categorizer_model
from models import Category, Expense, User

router = APIRouter(prefix="/api/expenses/import", tags=["CSV Import"])


class CsvImportRow(BaseModel):
    date: date
    description: str = Field(..., min_length=1, max_length=255)
    amount: float = Field(..., gt=0)
    category_id: int = Field(..., gt=0)


class CsvConfirmRequest(BaseModel):
    rows: List[CsvImportRow]


def _pick_column(columns: list[str], candidates: list[str]) -> str | None:
    lower_map = {c.strip().lower(): c for c in columns}
    for cand in candidates:
        if cand in lower_map:
            return lower_map[cand]
    for col_lower, orig in lower_map.items():
        if any(cand in col_lower for cand in candidates):
            return orig
    return None


def _parse_flexible_date(val) -> date | None:
    if pd.isna(val):
        return None
    s = str(val).strip()
    if not s:
        return None
    for fmt in ("%d-%m-%Y", "%d/%m/%Y", "%Y-%m-%d", "%Y/%m/%d", "%d-%b-%Y", "%d %b %Y"):
        try:
            return datetime.strptime(s[:16], fmt).date()
        except ValueError:
            continue
    try:
        parsed = pd.to_datetime(s, dayfirst=True, errors="coerce")
        if pd.notna(parsed):
            return parsed.date()
    except Exception:
        pass
    return None


def _parse_amount(val) -> float | None:
    if pd.isna(val):
        return None
    s = re.sub(r"[₹,\s]|rs\.?|inr", "", str(val), flags=re.IGNORECASE).strip()
    if not s or s == "-":
        return None
    try:
        num = float(s)
        return round(num, 2) if num > 0 else None
    except ValueError:
        return None


def _norm_key(d: date, amount: float, desc: str) -> tuple:
    clean_desc = re.sub(r"\s+", " ", desc.strip().lower())
    return (d.isoformat(), round(float(amount), 2), clean_desc)


@router.post("/preview")
async def preview_csv_import(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_regular_user),
):
    """Parse an uploaded CSV, auto-categorize rows with TF-IDF + Logistic Regression, and flag duplicates."""
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Please upload a valid .csv file.")

    raw = await file.read()
    if not raw:
        raise HTTPException(status_code=400, detail="Uploaded CSV file is empty.")

    try:
        df = pd.read_csv(io.BytesIO(raw))
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Could not parse CSV: {exc}")

    if df.empty:
        raise HTTPException(status_code=400, detail="CSV file contains no rows.")

    cols = list(df.columns)
    date_col = _pick_column(cols, ["date", "txn date", "transaction date", "value date", "posted date"])
    desc_col = _pick_column(cols, ["description", "narration", "particulars", "remarks", "details", "merchant", "title"])
    amt_col = _pick_column(cols, ["amount (inr)", "amount", "debit", "withdrawal", "spent", "dr"])

    if not date_col or not desc_col or not amt_col:
        raise HTTPException(
            status_code=400,
            detail=(
                "CSV must contain Date, Description (or Narration/Particulars), and Amount (or Debit) columns."
            ),
        )

    categories = db.query(Category).all()
    category_map = {c.name: c.id for c in categories}
    others_id = category_map.get("Others") or categories[0].id
    model = get_categorizer_model()

    existing_expenses = db.query(Expense).filter(Expense.user_id == current_user.id).all()
    existing_keys = {_norm_key(e.date, e.amount, e.description) for e in existing_expenses}
    seen_in_file = set()

    preview_rows = []
    valid_count = 0
    dup_count = 0
    invalid_count = 0

    for idx, row in df.head(300).iterrows():
        parsed_date = _parse_flexible_date(row[date_col])
        desc = "" if pd.isna(row[desc_col]) else str(row[desc_col]).strip()
        amt = _parse_amount(row[amt_col])

        if not parsed_date or not desc or amt is None:
            invalid_count += 1
            preview_rows.append({
                "row_index": int(idx) + 1,
                "date": parsed_date.isoformat() if parsed_date else None,
                "description": desc or "(missing)",
                "amount": amt,
                "predicted_category_id": others_id,
                "predicted_category": "Others",
                "confidence": 0.0,
                "is_duplicate": False,
                "is_valid": False,
                "reason": "Missing or invalid date, description, or positive amount.",
            })
            continue

        probs = model.predict_proba([desc])[0]
        best_idx = int(probs.argmax())
        pred_name = str(model.classes_[best_idx])
        conf = float(probs[best_idx])
        if conf < 0.20 or pred_name not in category_map:
            pred_name = "Others" if "Others" in category_map else next(iter(category_map.keys()))
        pred_id = category_map.get(pred_name, others_id)

        key = _norm_key(parsed_date, amt, desc)
        is_dup = key in existing_keys or key in seen_in_file
        if is_dup:
            dup_count += 1
        else:
            seen_in_file.add(key)
            valid_count += 1

        preview_rows.append({
            "row_index": int(idx) + 1,
            "date": parsed_date.isoformat(),
            "description": desc[:255],
            "amount": amt,
            "predicted_category_id": pred_id,
            "predicted_category": pred_name,
            "confidence": round(conf, 4),
            "is_duplicate": is_dup,
            "is_valid": not is_dup,
            "reason": "Already exists (duplicate skipped)" if is_dup else "Ready to import",
        })

    return {
        "total_rows": len(preview_rows),
        "valid_rows": valid_count,
        "duplicate_count": dup_count,
        "invalid_count": invalid_count,
        "rows": preview_rows,
    }


@router.post("/confirm")
def confirm_csv_import(
    payload: CsvConfirmRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_regular_user),
):
    """Save confirmed CSV rows into SQLite while skipping duplicates."""
    valid_cat_ids = {c.id for c in db.query(Category.id).all()}
    existing_expenses = db.query(Expense).filter(Expense.user_id == current_user.id).all()
    existing_keys = {_norm_key(e.date, e.amount, e.description) for e in existing_expenses}

    imported = 0
    skipped = 0
    for row in payload.rows:
        if row.category_id not in valid_cat_ids:
            raise HTTPException(status_code=400, detail=f"Invalid category ID: {row.category_id}")
        key = _norm_key(row.date, row.amount, row.description)
        if key in existing_keys:
            skipped += 1
            continue
        existing_keys.add(key)
        db.add(Expense(
            user_id=current_user.id,
            category_id=row.category_id,
            amount=round(row.amount, 2),
            description=row.description.strip(),
            date=row.date,
            is_anomaly_reviewed=False,
        ))
        imported += 1

    db.commit()
    return {"imported_count": imported, "skipped_duplicates": skipped}
