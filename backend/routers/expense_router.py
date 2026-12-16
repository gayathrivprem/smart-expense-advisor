"""
Expense CRUD, search/filter, category listing, and anomaly-review routes.
"""
from datetime import date
from typing import List, Optional
from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from sqlalchemy.orm import Session, joinedload

from auth import get_current_regular_user, get_current_user
from database import get_db
from ml.receipt_ocr import scan_receipt_image
from models import Category, Expense, User
from routers.recurring_router import process_due_recurring_expenses
from schemas import CategoryOut, ExpenseCreate, ExpenseOut, ExpenseUpdate

router = APIRouter(prefix="/api", tags=["Expenses"])


def _serialize_expense(exp: Expense) -> ExpenseOut:
    return ExpenseOut(
        id=exp.id,
        amount=exp.amount,
        category_id=exp.category_id,
        category_name=exp.category.name if exp.category else "Others",
        description=exp.description,
        date=exp.date,
        is_anomaly_reviewed=exp.is_anomaly_reviewed,
        created_at=exp.created_at,
    )


@router.get("/categories", response_model=List[CategoryOut])
def list_categories(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Return all expense categories for dropdowns and filters."""
    return db.query(Category).order_by(Category.id.asc()).all()


@router.get("/expenses", response_model=List[ExpenseOut])
def list_expenses(
    search: Optional[str] = Query(default=None),
    category_id: Optional[int] = Query(default=None),
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_regular_user),
):
    """List expenses belonging to the current user with optional search, category, and date filters."""
    process_due_recurring_expenses(db, current_user.id)
    query = (
        db.query(Expense)
        .options(joinedload(Expense.category))
        .filter(Expense.user_id == current_user.id)
    )

    if category_id is not None:
        query = query.filter(Expense.category_id == category_id)
    if start_date is not None:
        query = query.filter(Expense.date >= start_date)
    if end_date is not None:
        query = query.filter(Expense.date <= end_date)
    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.join(Category).filter(
            (Expense.description.ilike(term)) | (Category.name.ilike(term))
        )

    items = query.order_by(Expense.date.desc(), Expense.id.desc()).all()
    return [_serialize_expense(item) for item in items]


@router.post("/expenses", response_model=ExpenseOut, status_code=status.HTTP_201_CREATED)
def create_expense(
    payload: ExpenseCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_regular_user),
):
    """Create a new expense entry for the current user (idempotent when client_request_id is set)."""
    if payload.client_request_id:
        existing = (
            db.query(Expense)
            .options(joinedload(Expense.category))
            .filter(
                Expense.user_id == current_user.id,
                Expense.client_request_id == payload.client_request_id,
            )
            .first()
        )
        if existing:
            return _serialize_expense(existing)

    category = db.query(Category).filter(Category.id == payload.category_id).first()
    if not category:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid category selected.")

    expense = Expense(
        user_id=current_user.id,
        category_id=payload.category_id,
        amount=round(payload.amount, 2),
        description=payload.description,
        date=payload.date,
        is_anomaly_reviewed=False,
        client_request_id=payload.client_request_id,
    )
    db.add(expense)
    db.commit()
    db.refresh(expense)
    # Reload category relationship cleanly
    expense.category = category
    return _serialize_expense(expense)


@router.put("/expenses/{expense_id}", response_model=ExpenseOut)
def update_expense(
    expense_id: int,
    payload: ExpenseUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_regular_user),
):
    """Update an expense entry owned by the current user."""
    expense = (
        db.query(Expense)
        .options(joinedload(Expense.category))
        .filter(Expense.id == expense_id, Expense.user_id == current_user.id)
        .first()
    )
    if not expense:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Expense record not found.")

    if payload.category_id is not None:
        category = db.query(Category).filter(Category.id == payload.category_id).first()
        if not category:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid category selected.")
        expense.category_id = payload.category_id
        expense.category = category
    if payload.amount is not None:
        expense.amount = round(payload.amount, 2)
    if payload.description is not None:
        cleaned = payload.description.strip()
        if not cleaned:
            raise HTTPException(status_code=400, detail="Description cannot be empty.")
        expense.description = cleaned
    if payload.date is not None:
        expense.date = payload.date

    db.commit()
    db.refresh(expense)
    return _serialize_expense(expense)


@router.delete("/expenses/{expense_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_expense(
    expense_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_regular_user),
):
    """Delete an expense entry owned by the current user."""
    expense = (
        db.query(Expense)
        .filter(Expense.id == expense_id, Expense.user_id == current_user.id)
        .first()
    )
    if not expense:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Expense record not found.")

    db.delete(expense)
    db.commit()
    return None


@router.patch("/expenses/{expense_id}/review", response_model=ExpenseOut)
def mark_expense_reviewed(
    expense_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_regular_user),
):
    """Mark a flagged unusual expense as reviewed by the user."""
    expense = (
        db.query(Expense)
        .options(joinedload(Expense.category))
        .filter(Expense.id == expense_id, Expense.user_id == current_user.id)
        .first()
    )
    if not expense:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Expense record not found.")

    expense.is_anomaly_reviewed = True
    db.commit()
    db.refresh(expense)
    return _serialize_expense(expense)


@router.post("/expenses/scan-receipt")
async def scan_receipt(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_regular_user),
):
    """Run Tesseract OCR on an uploaded receipt photo and return extracted fields for confirmation."""
    allowed_ext = (".png", ".jpg", ".jpeg", ".webp", ".bmp")
    filename = (file.filename or "").lower()
    if not filename.endswith(allowed_ext):
        raise HTTPException(
            status_code=400,
            detail="Please upload a bill image (.png, .jpg, .jpeg, .webp, or .bmp).",
        )

    image_bytes = await file.read()
    if not image_bytes:
        raise HTTPException(status_code=400, detail="Uploaded image file is empty.")

    categories = db.query(Category).all()
    category_map = {c.name: c.id for c in categories}
    try:
        return scan_receipt_image(image_bytes, category_map)
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Could not read receipt image: {exc}")
