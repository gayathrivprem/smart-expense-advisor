"""
Expense Prediction Module.
Compares Linear Regression and Random Forest on monthly expense totals using a
time-ordered train/test split, reports MAE and RMSE, and falls back to a simple
average when fewer than 4 months of data are available.
"""
from datetime import date
from typing import Dict, List
import math

import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error


def _month_range(min_d: date, max_d: date) -> List[str]:
    """Generate continuous YYYY-MM labels from min_d through max_d."""
    months = []
    year, month = min_d.year, min_d.month
    while (year, month) <= (max_d.year, max_d.month):
        months.append(f"{year:04d}-{month:02d}")
        if month == 12:
            year += 1
            month = 1
        else:
            month += 1
    return months


def _next_month_label(last_ym: str) -> str:
    year, month = map(int, last_ym.split("-"))
    if month == 12:
        return f"{year + 1:04d}-01"
    return f"{year:04d}-{month + 1:02d}"


def _format_month_display(ym: str) -> str:
    year, month = map(int, ym.split("-"))
    return date(year, month, 1).strftime("%b %Y")


def predict_expenses(expenses: list) -> dict:
    """
    Predict next month's total and category-wise expenses for a user.
    `expenses` is a list of ORM Expense objects (with .date, .amount, .category.name).
    """
    if not expenses:
        next_ym = _next_month_label(date.today().strftime("%Y-%m"))
        return {
            "months_count": 0,
            "fallback_used": True,
            "model_used": "None",
            "message": "No expense records found yet. Add expenses to generate predictions.",
            "next_month": _format_month_display(next_ym),
            "predicted_total": 0.0,
            "model_comparison": None,
            "monthly_series": [],
            "category_predictions": [],
        }

    records = [
        {
            "date": e.date,
            "ym": e.date.strftime("%Y-%m"),
            "month_num": e.date.month,
            "amount": float(e.amount),
            "category": e.category.name if e.category else "Others",
        }
        for e in expenses
    ]
    df = pd.DataFrame(records)
    min_date = df["date"].min()
    max_date = df["date"].max()
    all_months = _month_range(min_date, max_date)
    next_ym = _next_month_label(all_months[-1])
    next_month_num = int(next_ym.split("-")[1])

    monthly_totals = df.groupby("ym")["amount"].sum().reindex(all_months, fill_value=0.0)
    months_count = len(monthly_totals)

    # Fewer than 4 months -> simple average fallback
    if months_count < 4:
        avg_total = float(monthly_totals.mean())
        series = []
        for ym, val in monthly_totals.items():
            series.append({
                "month": _format_month_display(ym),
                "actual": round(float(val), 2),
                "predicted": round(avg_total, 2),
            })
        series.append({
            "month": _format_month_display(next_ym),
            "actual": None,
            "predicted": round(avg_total, 2),
        })

        cat_preds = []
        for cat_name, grp in df.groupby("category"):
            cat_monthly = grp.groupby("ym")["amount"].sum().reindex(all_months, fill_value=0.0)
            cat_avg = float(cat_monthly.mean())
            cat_preds.append({
                "category": cat_name,
                "predicted_amount": round(cat_avg, 2),
                "last_month_amount": round(float(cat_monthly.iloc[-1]), 2),
            })
        cat_preds.sort(key=lambda x: x["predicted_amount"], reverse=True)

        return {
            "months_count": months_count,
            "fallback_used": True,
            "model_used": "Simple Average",
            "message": (
                f"Only {months_count} month(s) of data available (minimum 4 required for ML regression). "
                "Using a simple monthly average."
            ),
            "next_month": _format_month_display(next_ym),
            "predicted_total": round(avg_total, 2),
            "model_comparison": None,
            "monthly_series": series,
            "category_predictions": cat_preds,
        }

    # >= 4 months: Time-ordered train/test split comparing Linear Regression & Random Forest
    y = monthly_totals.values.astype(float)
    indices = np.arange(months_count, dtype=float)
    month_nums = np.array([int(ym.split("-")[1]) for ym in all_months], dtype=float)
    X = np.column_stack([indices, month_nums])

    # Time-ordered split: keep at least 1 test month (25% test, min 1)
    test_size = max(1, int(round(months_count * 0.25)))
    split_idx = months_count - test_size
    if split_idx < 2:
        split_idx = months_count - 1

    X_train, X_test = X[:split_idx], X[split_idx:]
    y_train, y_test = y[:split_idx], y[split_idx:]

    lr = LinearRegression()
    lr.fit(X_train, y_train)
    lr_test_pred = np.maximum(0.0, lr.predict(X_test))

    rf = RandomForestRegressor(n_estimators=100, max_depth=4, random_state=42)
    rf.fit(X_train, y_train)
    rf_test_pred = np.maximum(0.0, rf.predict(X_test))

    lr_mae = float(mean_absolute_error(y_test, lr_test_pred))
    lr_rmse = float(math.sqrt(mean_squared_error(y_test, lr_test_pred)))

    rf_mae = float(mean_absolute_error(y_test, rf_test_pred))
    rf_rmse = float(math.sqrt(mean_squared_error(y_test, rf_test_pred)))

    # Select best model by lower RMSE (tie-break by MAE)
    if (rf_rmse, rf_mae) < (lr_rmse, lr_mae):
        best_model_name = "Random Forest"
        best_model_full = RandomForestRegressor(n_estimators=100, max_depth=4, random_state=42)
    else:
        best_model_name = "Linear Regression"
        best_model_full = LinearRegression()

    # Refit both models on full history for visual comparison and predict next month with winner
    lr_full = LinearRegression().fit(X, y)
    rf_full = RandomForestRegressor(n_estimators=100, max_depth=4, random_state=42).fit(X, y)
    best_model_full.fit(X, y)

    X_next = np.array([[float(months_count), float(next_month_num)]])
    next_pred = max(0.0, float(best_model_full.predict(X_next)[0]))

    # Build actual vs predicted chart series using train/test out-of-sample test preds + in-sample train fit
    lr_all_pred = np.concatenate([
        np.maximum(0.0, lr.predict(X_train)),
        lr_test_pred,
    ])
    rf_all_pred = np.concatenate([
        np.maximum(0.0, rf.predict(X_train)),
        rf_test_pred,
    ])

    series = []
    for i, ym in enumerate(all_months):
        chosen_val = rf_all_pred[i] if best_model_name == "Random Forest" else lr_all_pred[i]
        series.append({
            "month": _format_month_display(ym),
            "actual": round(float(y[i]), 2),
            "predicted": round(float(chosen_val), 2),
            "linear_regression": round(float(lr_all_pred[i]), 2),
            "random_forest": round(float(rf_all_pred[i]), 2),
        })

    series.append({
        "month": _format_month_display(next_ym),
        "actual": None,
        "predicted": round(next_pred, 2),
        "linear_regression": round(max(0.0, float(lr_full.predict(X_next)[0])), 2),
        "random_forest": round(max(0.0, float(rf_full.predict(X_next)[0])), 2),
    })

    # Category-wise predictions using per-category Linear Regression on time index
    cat_preds = []
    t_col = indices.reshape(-1, 1)
    t_next = np.array([[float(months_count)]])
    for cat_name, grp in df.groupby("category"):
        cat_monthly = grp.groupby("ym")["amount"].sum().reindex(all_months, fill_value=0.0)
        cat_y = cat_monthly.values.astype(float)
        cat_lr = LinearRegression().fit(t_col, cat_y)
        cat_next = max(0.0, float(cat_lr.predict(t_next)[0]))
        cat_preds.append({
            "category": cat_name,
            "predicted_amount": round(cat_next, 2),
            "last_month_amount": round(float(cat_y[-1]), 2),
        })
    cat_preds.sort(key=lambda x: x["predicted_amount"], reverse=True)

    return {
        "months_count": months_count,
        "fallback_used": False,
        "model_used": best_model_name,
        "message": (
            f"Evaluated on {split_idx} training month(s) and {months_count - split_idx} test month(s). "
            f"{best_model_name} achieved lower test error and was selected."
        ),
        "next_month": _format_month_display(next_ym),
        "predicted_total": round(next_pred, 2),
        "model_comparison": {
            "train_months": split_idx,
            "test_months": months_count - split_idx,
            "linear_regression": {"mae": round(lr_mae, 2), "rmse": round(lr_rmse, 2)},
            "random_forest": {"mae": round(rf_mae, 2), "rmse": round(rf_rmse, 2)},
            "selected_model": best_model_name,
        },
        "monthly_series": series,
        "category_predictions": cat_preds,
    }
