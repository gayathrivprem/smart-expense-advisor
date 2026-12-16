"""
Receipt OCR Module using Tesseract (pytesseract + Pillow).
Extracts total amount, date, description, and predicted category from bill images.
"""
from datetime import date, datetime
import io
import os
from pathlib import Path
import re
import shutil
from typing import Dict, Optional

from PIL import Image
import pytesseract

from ml.categorizer import CONFIDENCE_THRESHOLD, get_categorizer_model


def find_tesseract_cmd() -> Optional[str]:
    """Locate the Tesseract OCR executable on Windows, macOS, or Linux."""
    env_cmd = os.getenv("TESSERACT_CMD")
    if env_cmd and Path(env_cmd).exists():
        return env_cmd

    in_path = shutil.which("tesseract")
    if in_path:
        return in_path

    common_windows_paths = [
        r"C:\Program Files\Tesseract-OCR\tesseract.exe",
        r"C:\Program Files (x86)\Tesseract-OCR\tesseract.exe",
    ]
    for p in common_windows_paths:
        if Path(p).exists():
            return p
    return None


def _extract_receipt_date(text: str) -> date:
    # DD-MM-YYYY or DD/MM/YYYY
    for m in re.finditer(r"\b(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})\b", text):
        d, mo, y = int(m.group(1)), int(m.group(2)), int(m.group(3))
        if y < 100:
            y += 2000
        try:
            return date(y, mo, d)
        except ValueError:
            continue

    # YYYY-MM-DD
    for m in re.finditer(r"\b(\d{4})[-/](\d{1,2})[-/](\d{1,2})\b", text):
        y, mo, d = int(m.group(1)), int(m.group(2)), int(m.group(3))
        try:
            return date(y, mo, d)
        except ValueError:
            continue

    # e.g. 16 Dec 2026 or 16-Dec-2026
    for m in re.finditer(r"\b(\d{1,2})[\s-]([A-Za-z]{3})[\s-](\d{4})\b", text):
        try:
            return datetime.strptime(f"{m.group(1)} {m.group(2)} {m.group(3)}", "%d %b %Y").date()
        except ValueError:
            continue

    return date.today()


def _extract_receipt_amount(text: str) -> Optional[float]:
    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]

    # Priority 1: Lines mentioning Total / Grand Total / Net Amount / Payable
    total_candidates = []
    for ln in lines:
        if re.search(r"\b(grand\s*total|net\s*amount|total\s*amount|amount\s*payable|total|payable)\b", ln, re.I):
            for num_m in re.finditer(r"(?:₹|rs\.?|inr)?\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)", ln, re.I):
                val = float(num_m.group(1).replace(",", ""))
                if 1 <= val < 1_000_000:
                    total_candidates.append(val)
    if total_candidates:
        return round(max(total_candidates), 2)

    # Priority 2: Currency-prefixed numbers anywhere
    curr_candidates = []
    for num_m in re.finditer(r"(?:₹|rs\.?|inr)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)", text, re.I):
        val = float(num_m.group(1).replace(",", ""))
        if 1 <= val < 1_000_000:
            curr_candidates.append(val)
    if curr_candidates:
        return round(max(curr_candidates), 2)

    # Priority 3: Decimal numbers (typical bill amounts like 450.00)
    dec_candidates = []
    for num_m in re.finditer(r"\b([0-9][0-9,]*\.[0-9]{2})\b", text):
        val = float(num_m.group(1).replace(",", ""))
        if 1 <= val < 1_000_000:
            dec_candidates.append(val)
    if dec_candidates:
        return round(max(dec_candidates), 2)

    return None


def _extract_merchant_description(text: str) -> str:
    for ln in text.splitlines():
        cleaned = re.sub(r"[^A-Za-z0-9\s&.-]", " ", ln).strip()
        if len(cleaned) >= 3 and re.search(r"[A-Za-z]{3,}", cleaned):
            if not re.search(r"\b(invoice|receipt|tax|gst|date|bill\s*no|total)\b", cleaned, re.I):
                return cleaned[:120]
    return "Receipt bill expense"


def extract_receipt_fields(raw_text: str, category_map: Dict[str, int]) -> dict:
    """Parse raw OCR text into structured expense fields + ML category prediction."""
    amount = _extract_receipt_amount(raw_text)
    parsed_date = _extract_receipt_date(raw_text)
    description = _extract_merchant_description(raw_text)

    model = get_categorizer_model()
    probs = model.predict_proba([raw_text or description])[0]
    best_idx = int(probs.argmax())
    pred_name = str(model.classes_[best_idx])
    conf = float(probs[best_idx])

    others_id = category_map.get("Others") or next(iter(category_map.values()))
    if conf < CONFIDENCE_THRESHOLD or pred_name not in category_map:
        pred_name = "Others" if "Others" in category_map else next(iter(category_map.keys()))
    pred_id = category_map.get(pred_name, others_id)

    return {
        "amount": amount,
        "amount_missing": amount is None,
        "date": parsed_date.isoformat(),
        "description": description,
        "predicted_category": pred_name,
        "predicted_category_id": pred_id,
        "confidence": round(conf, 4),
        "raw_text": raw_text.strip(),
    }


def scan_receipt_image(image_bytes: bytes, category_map: Dict[str, int]) -> dict:
    """Run Tesseract OCR on uploaded image bytes and extract structured expense fields."""
    tesseract_cmd = find_tesseract_cmd()
    if not tesseract_cmd:
        raise RuntimeError(
            "Tesseract OCR is not installed or not found on PATH. "
            "Please install Tesseract OCR (see README.md for setup instructions)."
        )

    pytesseract.pytesseract.tesseract_cmd = tesseract_cmd
    img = Image.open(io.BytesIO(image_bytes))
    raw_text = pytesseract.image_to_string(img)
    return extract_receipt_fields(raw_text, category_map)
