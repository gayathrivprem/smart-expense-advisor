"""
Smart Expense Categorizer & NLP Parser.
Uses TF-IDF + Logistic Regression trained on backend/data/training_expenses.csv
to predict expense categories, plus regex/date parsing for natural-language entry.
"""
from datetime import date, timedelta
from pathlib import Path
import re
from typing import Dict, Optional, Tuple

import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline

DATA_PATH = Path(__file__).resolve().parent.parent / "data" / "training_expenses.csv"
CONFIDENCE_THRESHOLD = 0.20

_model: Optional[Pipeline] = None


def get_categorizer_model() -> Pipeline:
    """Train (once and cache) the TF-IDF + Logistic Regression pipeline."""
    global _model
    if _model is None:
        df = pd.read_csv(DATA_PATH)
        df["description"] = df["description"].astype(str).str.strip()
        df["category"] = df["category"].astype(str).str.strip()

        pipeline = Pipeline([
            ("tfidf", TfidfVectorizer(ngram_range=(1, 2), lowercase=True, stop_words="english")),
            ("clf", LogisticRegression(max_iter=1000, random_state=42)),
        ])
        pipeline.fit(df["description"], df["category"])
        _model = pipeline
    return _model


def _extract_date(text: str) -> Tuple[date, str]:
    """
    Extract a date from natural language text (today, yesterday, DD-MM-YYYY, etc.).
    Returns (parsed_date, text_with_date_removed).
    """
    today = date.today()
    lowered = text.lower()

    if "day before yesterday" in lowered:
        cleaned = re.sub(r"\bday before yesterday\b", " ", text, flags=re.IGNORECASE)
        return today - timedelta(days=2), cleaned

    if re.search(r"\byesterday\b", lowered):
        cleaned = re.sub(r"\byesterday\b", " ", text, flags=re.IGNORECASE)
        return today - timedelta(days=1), cleaned

    if re.search(r"\btoday\b", lowered):
        cleaned = re.sub(r"\btoday\b", " ", text, flags=re.IGNORECASE)
        return today, cleaned

    # Match DD-MM-YYYY or DD/MM/YYYY
    dmy_match = re.search(r"\b(\d{1,2})[-/](\d{1,2})[-/](\d{4})\b", text)
    if dmy_match:
        d, m, y = int(dmy_match.group(1)), int(dmy_match.group(2)), int(dmy_match.group(3))
        try:
            parsed = date(y, m, d)
            cleaned = text[:dmy_match.start()] + " " + text[dmy_match.end():]
            return parsed, cleaned
        except ValueError:
            pass

    # Match YYYY-MM-DD
    ymd_match = re.search(r"\b(\d{4})[-/](\d{1,2})[-/](\d{1,2})\b", text)
    if ymd_match:
        y, m, d = int(ymd_match.group(1)), int(ymd_match.group(2)), int(ymd_match.group(3))
        try:
            parsed = date(y, m, d)
            cleaned = text[:ymd_match.start()] + " " + text[ymd_match.end():]
            return parsed, cleaned
        except ValueError:
            pass

    # Match "last monday", "last friday", etc.
    weekdays = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]
    for idx, day_name in enumerate(weekdays):
        pattern = rf"\blast\s+{day_name}\b"
        if re.search(pattern, lowered):
            days_back = (today.weekday() - idx) % 7
            if days_back == 0:
                days_back = 7
            cleaned = re.sub(pattern, " ", text, flags=re.IGNORECASE)
            return today - timedelta(days=days_back), cleaned

    return today, text


def _extract_amount(text: str) -> Tuple[Optional[float], str]:
    """
    Extract monetary amount from text (supports ₹, Rs, INR, commas, decimals).
    Returns (amount_or_None, text_with_amount_removed).
    """
    # Priority 1: Explicit currency marker before number (₹1,200 / Rs. 500 / INR 350)
    curr_before = re.search(
        r"(?:₹|rs\.?|inr)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)",
        text,
        flags=re.IGNORECASE,
    )
    if curr_before:
        val = float(curr_before.group(1).replace(",", ""))
        if val > 0:
            cleaned = text[:curr_before.start()] + " " + text[curr_before.end():]
            return round(val, 2), cleaned

    # Priority 2: Number followed by currency word (1200 rupees / 500 rs)
    curr_after = re.search(
        r"([0-9][0-9,]*(?:\.[0-9]{1,2})?)\s*(?:rupees|rs\.?|inr)\b",
        text,
        flags=re.IGNORECASE,
    )
    if curr_after:
        val = float(curr_after.group(1).replace(",", ""))
        if val > 0:
            cleaned = text[:curr_after.start()] + " " + text[curr_after.end():]
            return round(val, 2), cleaned

    # Priority 3: Standalone number (e.g., "Paid 1200 for petrol")
    num_match = re.search(r"\b([0-9][0-9,]*(?:\.[0-9]{1,2})?)\b", text)
    if num_match:
        val = float(num_match.group(1).replace(",", ""))
        if val > 0:
            cleaned = text[:num_match.start()] + " " + text[num_match.end():]
            return round(val, 2), cleaned

    return None, text


def _clean_description(text: str, original_text: str) -> str:
    """Remove common filler verbs/prepositions so the description stays clean."""
    cleaned = re.sub(
        r"\b(?:i|paid|spent|spend|bought|ordered|for|on|at|the|a|an|rs|inr|rupees)\b",
        " ",
        text,
        flags=re.IGNORECASE,
    )
    cleaned = re.sub(r"[₹,]+", " ", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip(" .,-")
    if len(cleaned) < 2:
        cleaned = re.sub(r"\s+", " ", original_text).strip()
    return cleaned.capitalize()


def parse_smart_entry(text: str, category_map: Dict[str, int]) -> dict:
    """
    Parse a natural-language expense sentence, extract amount/date/description,
    and predict category using TF-IDF + Logistic Regression.
    """
    parsed_date, text_no_date = _extract_date(text)
    amount, text_no_amount = _extract_amount(text_no_date)
    description = _clean_description(text_no_amount, text)

    model = get_categorizer_model()
    # Predict on cleaned description + original text words for strong signal
    predict_input = f"{description} {text_no_amount}".strip() or text
    probs = model.predict_proba([predict_input])[0]
    classes = model.classes_
    best_idx = int(probs.argmax())
    predicted_name = str(classes[best_idx])
    confidence = float(probs[best_idx])

    others_id = category_map.get("Others") or next(iter(category_map.values()))
    needs_confirmation = False

    if confidence < CONFIDENCE_THRESHOLD or predicted_name not in category_map:
        predicted_name = "Others" if "Others" in category_map else next(iter(category_map.keys()))
        needs_confirmation = True

    predicted_id = category_map.get(predicted_name, others_id)

    if amount is None:
        message = "Amount could not be found in your text. Please enter the amount before saving."
    elif needs_confirmation:
        message = (
            f"Low prediction confidence ({confidence:.0%}). Defaulted to '{predicted_name}'. "
            "Please confirm or select the right category."
        )
    else:
        message = f"Predicted '{predicted_name}' ({confidence:.0%} confidence). Review and save."

    return {
        "amount": amount,
        "amount_missing": amount is None,
        "date": parsed_date,
        "description": description,
        "predicted_category": predicted_name,
        "predicted_category_id": predicted_id,
        "confidence": round(confidence, 4),
        "needs_confirmation": needs_confirmation,
        "message": message,
    }
