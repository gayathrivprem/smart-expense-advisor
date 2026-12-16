"""
Pydantic schemas for request validation and response serialization.
"""
from datetime import date, datetime
from typing import List, Optional
from pydantic import BaseModel, EmailStr, Field, field_validator


# --- Auth Schemas ---
class UserRegister(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)

    @field_validator("name")
    @classmethod
    def strip_name(cls, v: str) -> str:
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("Name must be at least 2 characters.")
        return cleaned


class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1)


class UserOut(BaseModel):
    id: int
    name: str
    email: EmailStr
    role: str
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# --- Category Schemas ---
class CategoryCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=80)

    @field_validator("name")
    @classmethod
    def clean_name(cls, v: str) -> str:
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("Category name must be at least 2 characters.")
        return cleaned


class CategoryOut(BaseModel):
    id: int
    name: str
    is_default: bool

    model_config = {"from_attributes": True}


# --- Income Schemas ---
class IncomeCreate(BaseModel):
    amount: float = Field(..., gt=0, description="Income amount in INR")
    source: str = Field(..., min_length=1, max_length=120)
    description: Optional[str] = Field(default="", max_length=255)
    date: date

    @field_validator("source")
    @classmethod
    def clean_source(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Income source cannot be empty.")
        return cleaned


class IncomeUpdate(BaseModel):
    amount: Optional[float] = Field(default=None, gt=0)
    source: Optional[str] = Field(default=None, min_length=1, max_length=120)
    description: Optional[str] = Field(default=None, max_length=255)
    date: Optional[date] = None


class IncomeOut(BaseModel):
    id: int
    amount: float
    source: str
    description: str
    date: date
    created_at: datetime

    model_config = {"from_attributes": True}


# --- Expense Schemas ---
class ExpenseCreate(BaseModel):
    amount: float = Field(..., gt=0, description="Expense amount in INR")
    category_id: int = Field(..., gt=0)
    description: str = Field(..., min_length=1, max_length=255)
    date: date
    client_request_id: Optional[str] = Field(default=None, max_length=64)

    @field_validator("description")
    @classmethod
    def clean_description(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Description cannot be empty.")
        return cleaned


class ExpenseUpdate(BaseModel):
    amount: Optional[float] = Field(default=None, gt=0)
    category_id: Optional[int] = Field(default=None, gt=0)
    description: Optional[str] = Field(default=None, min_length=1, max_length=255)
    date: Optional[date] = None


class ExpenseOut(BaseModel):
    id: int
    amount: float
    category_id: int
    category_name: str
    description: str
    date: date
    is_anomaly_reviewed: bool
    created_at: datetime


# --- Smart Entry Schemas ---
class SmartEntryRequest(BaseModel):
    text: str = Field(..., min_length=2, max_length=500)


class SmartEntryResponse(BaseModel):
    amount: Optional[float] = None
    amount_missing: bool
    date: date
    description: str
    predicted_category: str
    predicted_category_id: int
    confidence: float
    needs_confirmation: bool
    message: str


# --- Budget Schemas ---
class BudgetUpdateItem(BaseModel):
    category_id: int = Field(..., gt=0)
    monthly_limit: float = Field(..., ge=0)


class BudgetBulkUpdate(BaseModel):
    budgets: List[BudgetUpdateItem]
    savings_target: Optional[float] = Field(default=None, ge=0)


# --- Advisor Chat Schemas ---
class AdvisorRequest(BaseModel):
    question: str = Field(..., min_length=1, max_length=500)


class AdvisorResponse(BaseModel):
    intent: str
    answer: str
    disclaimer: str


# --- Recurring Expense Schemas ---
class RecurringExpenseCreate(BaseModel):
    amount: float = Field(..., gt=0)
    category_id: int = Field(..., gt=0)
    description: str = Field(..., min_length=1, max_length=255)
    day_of_month: int = Field(..., ge=1, le=28)
    is_active: bool = True

    @field_validator("description")
    @classmethod
    def clean_rec_desc(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Description cannot be empty.")
        return cleaned


class RecurringExpenseUpdate(BaseModel):
    amount: Optional[float] = Field(default=None, gt=0)
    category_id: Optional[int] = Field(default=None, gt=0)
    description: Optional[str] = Field(default=None, min_length=1, max_length=255)
    day_of_month: Optional[int] = Field(default=None, ge=1, le=28)
    is_active: Optional[bool] = None


class RecurringExpenseOut(BaseModel):
    id: int
    amount: float
    category_id: int
    category_name: str
    description: str
    day_of_month: int
    is_active: bool
    last_recorded_month: Optional[str] = None
    next_due_date: Optional[date] = None
    days_until_due: Optional[int] = None
    created_at: datetime


# --- Financial Goals Schemas ---
class FinancialGoalCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    target_amount: float = Field(..., gt=0)
    saved_amount: float = Field(default=0.0, ge=0)
    deadline: date

    @field_validator("name")
    @classmethod
    def clean_goal_name(cls, v: str) -> str:
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("Goal name must be at least 2 characters.")
        return cleaned


class FinancialGoalUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    target_amount: Optional[float] = Field(default=None, gt=0)
    saved_amount: Optional[float] = Field(default=None, ge=0)
    deadline: Optional[date] = None


class GoalContributeRequest(BaseModel):
    amount: float = Field(..., gt=0)


# --- Profile Schemas ---
class ProfileUpdate(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)

    @field_validator("name")
    @classmethod
    def clean_profile_name(cls, v: str) -> str:
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("Name must be at least 2 characters.")
        return cleaned


class PasswordChangeRequest(BaseModel):
    current_password: str = Field(..., min_length=1)
    new_password: str = Field(..., min_length=6, max_length=128)


class DeleteAccountRequest(BaseModel):
    password: str = Field(..., min_length=1)


# --- Web Push & Notification Preference Schemas ---
class PushSubscriptionKeys(BaseModel):
    p256dh: str = Field(..., min_length=1)
    auth: str = Field(..., min_length=1)


class PushSubscriptionIn(BaseModel):
    endpoint: str = Field(..., min_length=10, max_length=1024)
    keys: PushSubscriptionKeys
    user_agent: Optional[str] = Field(default="", max_length=255)


class NotificationPreferenceOut(BaseModel):
    budget_alerts: bool
    unusual_alerts: bool
    bill_due_alerts: bool
    goal_alerts: bool
    daily_reminder: bool
    monthly_summary: bool
    reminder_time: str
    timezone: str
    subscription_count: int = 0


class NotificationPreferenceUpdate(BaseModel):
    budget_alerts: Optional[bool] = None
    unusual_alerts: Optional[bool] = None
    bill_due_alerts: Optional[bool] = None
    goal_alerts: Optional[bool] = None
    daily_reminder: Optional[bool] = None
    monthly_summary: Optional[bool] = None
    reminder_time: Optional[str] = Field(default=None, pattern=r"^([01]\d|2[0-3]):[0-5]\d$")
    timezone: Optional[str] = Field(default=None, min_length=2, max_length=64)
