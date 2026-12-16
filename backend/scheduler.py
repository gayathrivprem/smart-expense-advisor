"""
APScheduler background scheduler for timed and event-driven Web Push alerts.
Runs in-process on a 60-second interval using each user's configured timezone.
"""
from apscheduler.schedulers.background import BackgroundScheduler
from ml.push_service import run_all_users_push_check

_scheduler: BackgroundScheduler | None = None


def start_scheduler():
    global _scheduler
    if _scheduler is None:
        _scheduler = BackgroundScheduler()
        _scheduler.add_job(
            run_all_users_push_check,
            trigger="interval",
            seconds=60,
            id="push_notification_tick",
            replace_existing=True,
            max_instances=1,
        )
        _scheduler.start()


def stop_scheduler():
    global _scheduler
    if _scheduler is not None:
        _scheduler.shutdown(wait=False)
        _scheduler = None
