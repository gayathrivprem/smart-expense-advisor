"""
Unusual Spending / Anomaly Detection Module.
Uses scikit-learn's Isolation Forest on transaction amount and category-relative features.
When too little data is present (< 10 expenses), informs the user instead of flagging.
"""
import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest
from sklearn.preprocessing import StandardScaler

MIN_EXPENSES_FOR_ANOMALY = 10


def detect_anomalies(expenses: list) -> dict:
    """
    Analyze a user's expenses with Isolation Forest and return flagged anomalies
    with human-readable reasons.
    """
    total_count = len(expenses)
    if total_count < MIN_EXPENSES_FOR_ANOMALY:
        return {
            "insufficient_data": True,
            "total_analyzed": total_count,
            "min_required": MIN_EXPENSES_FOR_ANOMALY,
            "message": (
                f"Not enough expense history ({total_count}/{MIN_EXPENSES_FOR_ANOMALY} transactions). "
                "Add more expenses so Isolation Forest can learn your normal spending pattern."
            ),
            "anomalies": [],
        }

    rows = []
    for e in expenses:
        rows.append({
            "id": e.id,
            "amount": float(e.amount),
            "category_id": e.category_id,
            "category_name": e.category.name if e.category else "Others",
            "description": e.description,
            "date": e.date,
            "is_anomaly_reviewed": bool(e.is_anomaly_reviewed),
        })

    df = pd.DataFrame(rows)
    overall_mean = float(df["amount"].mean())
    overall_std = float(df["amount"].std(ddof=0)) or 1.0
    cat_medians = df.groupby("category_name")["amount"].median().to_dict()

    df["cat_median"] = df["category_name"].map(cat_medians).replace(0, 1.0)
    df["cat_ratio"] = df["amount"] / df["cat_median"]
    df["z_score"] = (df["amount"] - overall_mean) / overall_std
    df["day_of_month"] = pd.to_datetime(df["date"]).dt.day

    features = df[["amount", "cat_ratio", "z_score", "day_of_month"]].values
    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(features)

    iso = IsolationForest(contamination=0.1, random_state=42)
    preds = iso.fit_predict(X_scaled)
    scores = iso.decision_function(X_scaled)

    df["is_outlier"] = preds == -1
    df["anomaly_score"] = scores

    anomalies = []
    for _, row in df[df["is_outlier"]].sort_values(by="date", ascending=False).iterrows():
        # Skip low-amount outliers (e.g., an unusually tiny ₹10 transaction) so only unusual high/spikes are flagged
        if row["amount"] <= row["cat_median"] and row["amount"] <= overall_mean:
            continue

        cat_med = row["cat_median"]
        ratio = row["cat_ratio"]
        if ratio >= 1.8:
            reason = (
                f"₹{row['amount']:,.0f} is {ratio:.1f}x your typical {row['category_name']} "
                f"spend (median ₹{cat_med:,.0f})."
            )
        else:
            reason = (
                f"Unusually high {row['category_name']} expense compared to your overall "
                f"average of ₹{overall_mean:,.0f}."
            )

        anomalies.append({
            "expense_id": int(row["id"]),
            "amount": round(float(row["amount"]), 2),
            "category_name": row["category_name"],
            "description": row["description"],
            "date": row["date"].isoformat(),
            "is_reviewed": bool(row["is_anomaly_reviewed"]),
            "reason": reason,
        })

    return {
        "insufficient_data": False,
        "total_analyzed": total_count,
        "min_required": MIN_EXPENSES_FOR_ANOMALY,
        "message": (
            f"Analyzed {total_count} transactions with Isolation Forest. "
            f"Found {len(anomalies)} unusual transaction(s)."
        ),
        "anomalies": anomalies,
    }
