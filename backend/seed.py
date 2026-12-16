"""
Database seed script.
Creates the admin account (from .env), ensures default categories exist,
and creates a demo user with 8 months of clearly labelled sample income,
expenses, budgets, and a savings target.

Usage: python seed.py
"""
from datetime import date, timedelta
import random

from auth import hash_password
from database import Base, SessionLocal, engine
from models import (
    Budget,
    Category,
    Expense,
    FinancialGoal,
    Income,
    RecurringExpense,
    RecurringExpenseLog,
    SavingsGoal,
    User,
)
from setup_admin import setup_admin

DEMO_EMAIL = "demo@expensetracker.com"
DEMO_PASSWORD = "Demo@12345"
DEMO_NAME = "Demo User"


def _subtract_months(year: int, month: int, back: int):
    total = year * 12 + (month - 1) - back
    return total // 12, (total % 12) + 1


def seed_demo_data():
    setup_admin()
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    rng = random.Random(42)

    try:
        # Remove existing demo user if re-seeding so script is idempotent
        existing = db.query(User).filter(User.email == DEMO_EMAIL).first()
        if existing:
            db.delete(existing)
            db.commit()

        demo_user = User(
            name=DEMO_NAME,
            email=DEMO_EMAIL,
            password_hash=hash_password(DEMO_PASSWORD),
            role="user",
            is_active=True,
        )
        db.add(demo_user)
        db.commit()
        db.refresh(demo_user)

        cats = {c.name: c.id for c in db.query(Category).all()}
        today = date.today()

        # Generate 8 months (7 months back through current month)
        for m_back in range(7, -1, -1):
            y, m = _subtract_months(today.year, today.month, m_back)
            month_tag = date(y, m, 1).strftime("%b %Y")
            max_day = today.day if m_back == 0 else 28

            # Monthly Salary
            db.add(Income(
                user_id=demo_user.id,
                amount=65000.0 if m_back >= 3 else 68000.0,
                source="Monthly Salary",
                description=f"[Sample] Salary credit for {month_tag}",
                date=date(y, m, 1),
            ))

            # Occasional freelance income
            if m_back in (6, 4, 2, 0):
                db.add(Income(
                    user_id=demo_user.id,
                    amount=float(rng.choice([7500, 9000, 12000])),
                    source="Freelance Project",
                    description=f"[Sample] Side project payout ({month_tag})",
                    date=date(y, m, min(14, max_day)),
                ))

            # Recurring fixed & variable monthly expenses
            monthly_items = [
                ("Rent", 14000.0, "Apartment monthly rent", 2),
                ("EMI", 5500.0, "Laptop and bike EMI installment", 5),
                ("Groceries", 4200.0 + rng.randint(-300, 600), "Supermarket vegetables and provisions", 7),
                ("Bills", 2400.0 + rng.randint(-200, 500), "Electricity, broadband wifi and mobile bill", 9),
                ("Fuel", 1800.0 + rng.randint(-250, 450), "IndianOil petrol tank refill", 11),
                ("Food", 1600.0 + rng.randint(-200, 500), "Restaurant lunch and cafe snacks", 13),
                ("Travel", 1200.0 + rng.randint(-200, 400), "Metro pass and cab rides", 15),
                ("Entertainment", 900.0 + rng.randint(-150, 350), "Movie tickets and OTT subscription", 18),
                ("Education", 1100.0 + rng.randint(0, 400), "Online course and technical books", 20),
                ("Healthcare", 800.0 + rng.randint(-150, 300), "Pharmacy medicines and vitamins", 22),
                ("Shopping", 2100.0 + rng.randint(-300, 700), "Apparel and household accessories", 24),
                ("Others", 600.0 + rng.randint(-100, 250), "Laundry and miscellaneous expenses", 26),
            ]

            for cat_name, amt, desc, day in monthly_items:
                exp_day = min(day, max_day)
                db.add(Expense(
                    user_id=demo_user.id,
                    category_id=cats[cat_name],
                    amount=round(float(amt), 2),
                    description=f"[Sample] {desc} ({month_tag})",
                    date=date(y, m, exp_day),
                    is_anomaly_reviewed=False,
                ))

        # Add 2 clear unusual spending spikes for Isolation Forest demonstration
        spike_month_y, spike_month_m = _subtract_months(today.year, today.month, 1)
        db.add(Expense(
            user_id=demo_user.id,
            category_id=cats["Shopping"],
            amount=18500.0,
            description="[Sample] Emergency smartphone replacement purchase",
            date=date(spike_month_y, spike_month_m, 19),
            is_anomaly_reviewed=False,
        ))
        db.add(Expense(
            user_id=demo_user.id,
            category_id=cats["Food"],
            amount=9200.0,
            description="[Sample] Family celebration banquet dinner",
            date=date(today.year, today.month, max(1, min(today.day, 10))),
            is_anomaly_reviewed=False,
        ))

        # Set a realistic savings goal and a few category budgets (making Food tight so overspending shows)
        db.add(SavingsGoal(user_id=demo_user.id, target_amount=15000.0))
        budget_presets = {
            "Food": 2500.0,
            "Shopping": 3000.0,
            "Fuel": 2200.0,
            "Groceries": 5000.0,
            "Entertainment": 1200.0,
        }
        for cname, limit in budget_presets.items():
            db.add(Budget(
                user_id=demo_user.id,
                category_id=cats[cname],
                monthly_limit=limit,
            ))

        # Add sample Recurring Expenses (1 already due this month, 2 upcoming later this month)
        cur_ym = today.strftime("%Y-%m")
        rec_rent = RecurringExpense(
            user_id=demo_user.id,
            category_id=cats["Rent"],
            amount=14000.0,
            description="[Sample] Apartment Monthly Rent",
            day_of_month=2,
            is_active=True,
            last_recorded_month=cur_ym if today.day >= 2 else None,
        )
        db.add(rec_rent)
        db.flush()
        if today.day >= 2:
            # Link to existing current-month Rent expense if present so no duplicate is created
            cur_rent_exp = (
                db.query(Expense)
                .filter(
                    Expense.user_id == demo_user.id,
                    Expense.category_id == cats["Rent"],
                    Expense.date >= date(today.year, today.month, 1),
                )
                .first()
            )
            db.add(RecurringExpenseLog(
                recurring_id=rec_rent.id,
                month_key=cur_ym,
                expense_id=cur_rent_exp.id if cur_rent_exp else None,
            ))

        upcoming_day_1 = min(28, today.day + 3) if today.day < 25 else 28
        upcoming_day_2 = min(28, today.day + 6) if today.day < 22 else 27
        db.add(RecurringExpense(
            user_id=demo_user.id,
            category_id=cats["Bills"],
            amount=1499.0,
            description="[Sample] Fiber Broadband Plan",
            day_of_month=upcoming_day_1,
            is_active=True,
        ))
        db.add(RecurringExpense(
            user_id=demo_user.id,
            category_id=cats["EMI"],
            amount=3200.0,
            description="[Sample] Two-Wheeler Monthly EMI",
            day_of_month=upcoming_day_2,
            is_active=True,
        ))

        # Add sample Savings Goals (one on track, one behind pace)
        db.add(FinancialGoal(
            user_id=demo_user.id,
            name="Emergency Fund",
            target_amount=100000.0,
            saved_amount=65000.0,
            deadline=today + timedelta(days=150),
        ))
        db.add(FinancialGoal(
            user_id=demo_user.id,
            name="Laptop Upgrade",
            target_amount=85000.0,
            saved_amount=15000.0,
            deadline=today + timedelta(days=50),
        ))

        db.commit()
        print("Seeded 8 months of sample data successfully!")
        print(f"Demo User -> Email: {DEMO_EMAIL} | Password: {DEMO_PASSWORD}")
    finally:
        db.close()


if __name__ == "__main__":
    seed_demo_data()
