"""
Web Push notification delivery and duplicate-free alert evaluation.
Lock-screen privacy rule: NEVER include exact monetary amounts in push text.
"""
from datetime import date, datetime, timedelta, timezone as dt_timezone
import json
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from pywebpush import WebPushException, webpush
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from config import VAPID_PRIVATE_KEY, VAPID_SUBJECT
from ml.advisor import compute_budget_summary
from ml.anomaly import detect_anomalies
from models import (
    Budget,
    Expense,
    FinancialGoal,
    Income,
    NotificationPreference,
    PushSubscription,
    SavingsGoal,
    SentNotificationLog,
    User,
)
from routers.goals_router import compute_avg_monthly_savings, evaluate_goal
from routers.recurring_router import get_upcoming_dues, process_due_recurring_expenses


def get_or_create_preferences(db: Session, user_id: int) -> NotificationPreference:
    pref = (
        db.query(NotificationPreference)
        .filter(NotificationPreference.user_id == user_id)
        .first()
    )
    if not pref:
        pref = NotificationPreference(user_id=user_id)
        db.add(pref)
        db.commit()
        db.refresh(pref)
    return pref


def send_web_push_to_user(
    db: Session,
    user_id: int,
    title: str,
    body: str,
    url: str = "/notifications",
    tag: str = "expense-advisor",
) -> dict:
    """Send a Web Push payload to all stored devices of a user and clean up expired (404/410) endpoints."""
    subs = db.query(PushSubscription).filter(PushSubscription.user_id == user_id).all()
    if not subs:
        return {"sent": 0, "removed_expired": 0, "detail": "No subscribed devices found."}
    if not VAPID_PRIVATE_KEY:
        return {"sent": 0, "removed_expired": 0, "detail": "VAPID keys are not configured on the server."}

    payload = json.dumps({"title": title, "body": body, "url": url, "tag": tag})
    sent_count = 0
    removed_count = 0

    for sub in subs:
        sub_info = {
            "endpoint": sub.endpoint,
            "keys": {"p256dh": sub.p256dh, "auth": sub.auth},
        }
        try:
            webpush(
                subscription_info=sub_info,
                data=payload,
                vapid_private_key=VAPID_PRIVATE_KEY,
                vapid_claims={"sub": VAPID_SUBJECT},
                ttl=3600,
            )
            sent_count += 1
        except WebPushException as exc:
            status_code = exc.response.status_code if exc.response is not None else None
            if status_code in (404, 410):
                db.delete(sub)
                removed_count += 1
        except Exception:
            # Do not crash scheduler on transient push network error
            pass

    if removed_count > 0:
        db.commit()

    return {
        "sent": sent_count,
        "removed_expired": removed_count,
        "detail": f"Delivered to {sent_count} device(s)." if sent_count else "Push delivery failed.",
    }


def send_alert_once(
    db: Session,
    user_id: int,
    alert_key: str,
    title: str,
    body: str,
    url: str,
) -> bool:
    """Ensure each alert_key is sent at most once per user using SentNotificationLog."""
    exists = (
        db.query(SentNotificationLog)
        .filter(SentNotificationLog.user_id == user_id, SentNotificationLog.alert_key == alert_key)
        .first()
    )
    if exists:
        return False

    res = send_web_push_to_user(db, user_id, title=title, body=body, url=url, tag=alert_key)
    if res["sent"] <= 0:
        return False

    try:
        db.add(SentNotificationLog(user_id=user_id, alert_key=alert_key))
        db.commit()
        return True
    except IntegrityError:
        db.rollback()
        return False


def evaluate_and_dispatch_user_alerts(db: Session, user_id: int, now_utc: datetime | None = None):
    """
    Evaluate all enabled alert types for a user (in their configured timezone)
    and send privacy-safe Web Push notifications without duplicates.
    """
    sub_count = db.query(PushSubscription).filter(PushSubscription.user_id == user_id).count()
    if sub_count == 0 or not VAPID_PRIVATE_KEY:
        return

    pref = get_or_create_preferences(db, user_id)
    now_utc = now_utc or datetime.now(dt_timezone.utc)
    try:
        tz = ZoneInfo(pref.timezone or "Asia/Kolkata")
    except ZoneInfoNotFoundError:
        tz = ZoneInfo("Asia/Kolkata")
    local_now = now_utc.astimezone(tz)
    local_date = local_now.date()
    cur_ym = local_date.strftime("%Y-%m")

    process_due_recurring_expenses(db, user_id)

    incomes = db.query(Income).filter(Income.user_id == user_id).all()
    expenses = (
        db.query(Expense)
        .options(joinedload(Expense.category))
        .filter(Expense.user_id == user_id)
        .order_by(Expense.date.asc())
        .all()
    )

    # 1. Budget alerts (80% and 100%) — no ₹ amounts in push text
    if pref.budget_alerts:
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
        budget_summary = compute_budget_summary(
            incomes, expenses, saved_budgets, goal_row.target_amount if goal_row else None
        )
        for cat in budget_summary["categories"]:
            if cat["monthly_limit"] <= 0:
                continue
            if cat["usage_percent"] >= 100:
                send_alert_once(
                    db,
                    user_id,
                    f"budget_100_{cur_ym}_{cat['category_id']}",
                    "Budget Limit Reached",
                    f"Your {cat['category_name']} budget reached 100% for this month. Tap to review.",
                    "/budget",
                )
            elif cat["usage_percent"] >= 80:
                send_alert_once(
                    db,
                    user_id,
                    f"budget_80_{cur_ym}_{cat['category_id']}",
                    "Budget Alert (80%)",
                    f"Your {cat['category_name']} spending is at 80%+ of its monthly limit.",
                    "/budget",
                )

    # 2. Unusual expenses
    if pref.unusual_alerts:
        anom = detect_anomalies(expenses)
        if not anom["insufficient_data"]:
            for item in anom["anomalies"]:
                if not item["is_reviewed"]:
                    send_alert_once(
                        db,
                        user_id,
                        f"anomaly_{item['expense_id']}",
                        "Unusual Spending Detected",
                        f"An abnormal transaction was flagged in {item['category_name']}. Tap to review.",
                        "/anomalies",
                    )

    # 3. Bill due tomorrow
    if pref.bill_due_alerts:
        for due in get_upcoming_dues(db, user_id):
            if due["days_until_due"] == 1:
                send_alert_once(
                    db,
                    user_id,
                    f"bill_tomorrow_{due['id']}_{due['due_date']}",
                    "Bill Due Tomorrow",
                    f"Reminder: {due['description']} ({due['category_name']}) is due tomorrow.",
                    "/recurring",
                )

    # 4. Savings goal progress
    if pref.goal_alerts:
        goals = db.query(FinancialGoal).filter(FinancialGoal.user_id == user_id).all()
        if goals:
            avg_savings = compute_avg_monthly_savings(db, user_id)
            for g in goals:
                info = evaluate_goal(g, avg_savings)
                if info["remaining_amount"] == 0:
                    send_alert_once(
                        db,
                        user_id,
                        f"goal_complete_{g.id}",
                        "Savings Goal Achieved",
                        f"Congratulations! You completed your '{info['name']}' savings goal.",
                        "/goals",
                    )
                elif info["progress_percent"] >= 50:
                    send_alert_once(
                        db,
                        user_id,
                        f"goal_half_{g.id}",
                        "Savings Goal Milestone",
                        f"Your '{info['name']}' goal is over halfway funded. Keep it up!",
                        "/goals",
                    )
                elif not info["on_track"]:
                    send_alert_once(
                        db,
                        user_id,
                        f"goal_behind_{g.id}_{cur_ym}",
                        "Savings Goal Update",
                        f"Your '{info['name']}' goal is behind pace this month. Tap to check.",
                        "/goals",
                    )

    # 5. Daily reminder to log expenses (at user's chosen reminder_time)
    if pref.daily_reminder and local_now.strftime("%H:%M") >= pref.reminder_time:
        send_alert_once(
            db,
            user_id,
            f"daily_reminder_{local_date.isoformat()}",
            "Daily Expense Reminder",
            "Take a moment to log today's expenses and keep your budget up to date.",
            "/smart-entry",
        )

    # 6. Monthly summary (on 1st of month at 09:00+ local time)
    if pref.monthly_summary and local_date.day == 1 and local_now.hour >= 9:
        prev_month_last_day = local_date - timedelta(days=1)
        prev_ym = prev_month_last_day.strftime("%Y-%m")
        send_alert_once(
            db,
            user_id,
            f"monthly_summary_{prev_ym}",
            "Monthly Financial Summary Ready",
            f"Your report for {prev_month_last_day.strftime('%B %Y')} is ready to view.",
            "/reports",
        )


def run_all_users_push_check():
    """Run scheduled alert evaluation across all active regular users."""
    from database import SessionLocal

    db = SessionLocal()
    try:
        user_ids = [
            uid
            for (uid,) in db.query(User.id)
            .filter(User.role == "user", User.is_active.is_(True))
            .all()
        ]
        for uid in user_ids:
            try:
                evaluate_and_dispatch_user_alerts(db, uid)
            except Exception:
                db.rollback()
    finally:
        db.close()
