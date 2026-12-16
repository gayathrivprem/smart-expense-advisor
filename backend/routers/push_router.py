"""
Web Push subscription, notification preferences, and test push routes.
"""
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from auth import get_current_regular_user
from config import VAPID_PUBLIC_KEY
from database import get_db
from ml.push_service import get_or_create_preferences, send_web_push_to_user
from models import PushSubscription, User
from schemas import (
    NotificationPreferenceOut,
    NotificationPreferenceUpdate,
    PushSubscriptionIn,
)

router = APIRouter(prefix="/api/push", tags=["Push Notifications"])


@router.get("/vapid-public-key")
def get_vapid_public_key(current_user: User = Depends(get_current_regular_user)):
    """Return the server's VAPID public key for browser PushManager subscription."""
    return {"public_key": VAPID_PUBLIC_KEY}


@router.post("/subscribe")
def subscribe_device(
    payload: PushSubscriptionIn,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_regular_user),
):
    """Store or update a device's Web Push subscription for the current user."""
    existing = (
        db.query(PushSubscription)
        .filter(PushSubscription.endpoint == payload.endpoint)
        .first()
    )
    if existing:
        existing.user_id = current_user.id
        existing.p256dh = payload.keys.p256dh
        existing.auth = payload.keys.auth
        existing.user_agent = (payload.user_agent or "")[:255]
    else:
        db.add(
            PushSubscription(
                user_id=current_user.id,
                endpoint=payload.endpoint,
                p256dh=payload.keys.p256dh,
                auth=payload.keys.auth,
                user_agent=(payload.user_agent or "")[:255],
            )
        )
    db.commit()
    count = db.query(PushSubscription).filter(PushSubscription.user_id == current_user.id).count()
    return {"subscribed": True, "subscription_count": count}


@router.delete("/unsubscribe")
def unsubscribe_device(
    endpoint: str = Query(..., min_length=10),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_regular_user),
):
    """Remove a device subscription for the current user."""
    sub = (
        db.query(PushSubscription)
        .filter(
            PushSubscription.endpoint == endpoint,
            PushSubscription.user_id == current_user.id,
        )
        .first()
    )
    if sub:
        db.delete(sub)
        db.commit()
    count = db.query(PushSubscription).filter(PushSubscription.user_id == current_user.id).count()
    return {"unsubscribed": True, "subscription_count": count}


@router.get("/preferences", response_model=NotificationPreferenceOut)
def get_preferences(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_regular_user),
):
    """Return the user's alert type preferences, reminder time, timezone, and device count."""
    pref = get_or_create_preferences(db, current_user.id)
    count = db.query(PushSubscription).filter(PushSubscription.user_id == current_user.id).count()
    return NotificationPreferenceOut(
        budget_alerts=pref.budget_alerts,
        unusual_alerts=pref.unusual_alerts,
        bill_due_alerts=pref.bill_due_alerts,
        goal_alerts=pref.goal_alerts,
        daily_reminder=pref.daily_reminder,
        monthly_summary=pref.monthly_summary,
        reminder_time=pref.reminder_time,
        timezone=pref.timezone,
        subscription_count=count,
    )


@router.put("/preferences", response_model=NotificationPreferenceOut)
def update_preferences(
    payload: NotificationPreferenceUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_regular_user),
):
    """Update notification alert toggles, daily reminder time, and timezone."""
    pref = get_or_create_preferences(db, current_user.id)

    if payload.timezone is not None:
        try:
            ZoneInfo(payload.timezone)
        except ZoneInfoNotFoundError:
            raise HTTPException(status_code=400, detail=f"Invalid timezone: {payload.timezone}")
        pref.timezone = payload.timezone

    for field in (
        "budget_alerts",
        "unusual_alerts",
        "bill_due_alerts",
        "goal_alerts",
        "daily_reminder",
        "monthly_summary",
        "reminder_time",
    ):
        val = getattr(payload, field)
        if val is not None:
            setattr(pref, field, val)

    db.commit()
    db.refresh(pref)
    count = db.query(PushSubscription).filter(PushSubscription.user_id == current_user.id).count()
    return NotificationPreferenceOut(
        budget_alerts=pref.budget_alerts,
        unusual_alerts=pref.unusual_alerts,
        bill_due_alerts=pref.bill_due_alerts,
        goal_alerts=pref.goal_alerts,
        daily_reminder=pref.daily_reminder,
        monthly_summary=pref.monthly_summary,
        reminder_time=pref.reminder_time,
        timezone=pref.timezone,
        subscription_count=count,
    )


@router.post("/test")
def send_test_notification(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_regular_user),
):
    """Send an immediate privacy-safe test Web Push notification to subscribed devices."""
    return send_web_push_to_user(
        db,
        current_user.id,
        title="Smart Expense Advisor",
        body="Test notification active! You will receive budget, bill, and goal alerts here.",
        url="/notifications",
        tag="test-notification",
    )
