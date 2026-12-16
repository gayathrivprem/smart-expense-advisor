/**
 * Formatting helpers for Indian Rupees (₹), DD-MM-YYYY dates, and API errors.
 */

export function formatINR(value) {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return "₹0";
  const sign = num < 0 ? "-" : "";
  const absFormatted = new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Math.abs(num));
  return `${sign}₹${absFormatted}`;
}

export function formatDate(dateStr) {
  if (!dateStr) return "-";
  const clean = String(dateStr).slice(0, 10);
  const parts = clean.split("-");
  if (parts.length !== 3) return dateStr;
  const [y, m, d] = parts;
  return `${d}-${m}-${y}`;
}

export function todayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getErrorMessage(err, fallback = "Something went wrong. Please try again.") {
  const detail = err?.response?.data?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail) && detail.length > 0) {
    return detail.map((item) => item?.msg || "Invalid input").join(" ");
  }
  return err?.message || fallback;
}
