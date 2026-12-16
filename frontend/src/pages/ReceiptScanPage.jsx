import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Camera, Check } from "lucide-react";
import api from "../api/client";
import { useToast } from "../context/ToastContext";
import { formatDate, formatINR, getErrorMessage, todayISO } from "../utils/format";
import { MagneticButton } from "../components/CursorEffects";
import { ErrorBanner } from "../components/StateViews";

export default function ReceiptScanPage() {
  const { showToast } = useToast();
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [categories, setCategories] = useState([]);
  const [scanned, setScanned] = useState(null);

  const [amount, setAmount] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(todayISO());

  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get("/categories")
      .then((res) => setCategories(res.data))
      .catch((err) => setError(getErrorMessage(err, "Failed to load categories.")));
  }, []);

  const handleFileChange = (e) => {
    const selected = e.target.files?.[0] || null;
    setFile(selected);
    setScanned(null);
    setError("");
    if (selected) {
      setPreviewUrl(URL.createObjectURL(selected));
    } else {
      setPreviewUrl("");
    }
  };

  const handleScan = async (e) => {
    e.preventDefault();
    if (!file) {
      setError("Please select a receipt image first.");
      return;
    }
    setError("");
    setScanning(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await api.post("/expenses/scan-receipt", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const d = res.data;
      setScanned(d);
      setAmount(d.amount !== null && d.amount !== undefined ? String(d.amount) : "");
      setCategoryId(String(d.predicted_category_id));
      setDescription(d.description);
      setDate(d.date);
      showToast("Receipt scanned! Please review and confirm.", "info");
    } catch (err) {
      setError(getErrorMessage(err, "Could not scan receipt."));
    } finally {
      setScanning(false);
    }
  };

  const handleConfirmSave = async (e) => {
    e.preventDefault();
    const numAmount = Number(amount);
    if (!numAmount || numAmount <= 0) {
      setError("Please enter a valid positive amount before saving.");
      return;
    }
    setError("");
    setSaving(true);
    try {
      const res = await api.post("/expenses", {
        amount: numAmount,
        category_id: Number(categoryId),
        description: description.trim(),
        date,
      });
      if (res.headers?.["x-offline-queued"] === "true") {
        showToast("Saved offline — will sync automatically when back online.", "info");
      } else {
        showToast(`Receipt saved (${formatINR(numAmount)} on ${formatDate(date)}).`, "success");
      }
      window.dispatchEvent(new Event("expense-updated"));
      setScanned(null);
      setFile(null);
      setPreviewUrl("");
    } catch (err) {
      setError(getErrorMessage(err, "Failed to save expense."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
          <Camera className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-slate-900">Receipt Scan (Tesseract OCR)</h1>
          <p className="text-sm text-slate-500">
            Upload a bill photo to extract the amount and date using Tesseract OCR, then confirm before saving.
          </p>
        </div>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError("")} />

      <form
        onSubmit={handleScan}
        className="bg-white border border-slate-200 rounded-xl shadow-xs p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-end gap-4">
          <div className="flex-1">
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Upload Receipt Image (.png, .jpg, .jpeg, .webp)
            </label>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/bmp"
              onChange={handleFileChange}
              className="block w-full text-sm text-slate-700 file:mr-3 file:py-2 file:px-3.5 file:rounded-lg file:border file:border-slate-300 file:text-sm file:font-medium file:bg-slate-50 file:text-slate-800 hover:file:bg-slate-100"
            />
          </div>

          <MagneticButton
            type="submit"
            disabled={scanning}
            spotlightColor="rgba(191, 219, 254, 0.35)"
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold rounded-lg shadow-xs"
          >
            <Camera className="w-4 h-4" />
            <span>{scanning ? "Scanning OCR..." : "Scan Receipt"}</span>
          </MagneticButton>
        </div>

        {previewUrl && (
          <div className="border border-slate-200 rounded-lg p-3 bg-slate-50">
            <p className="text-xs text-slate-500 mb-2">Image Preview</p>
            <img
              src={previewUrl}
              alt="Receipt preview"
              className="max-h-56 rounded border border-slate-200 object-contain"
            />
          </div>
        )}
      </form>

      {scanned && (
        <motion.form
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24 }}
          onSubmit={handleConfirmSave}
          className="bg-white border border-slate-200 rounded-xl shadow-xs p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h2 className="text-base font-semibold text-slate-900">Confirm Scanned Details</h2>
            <span className="text-xs px-2.5 py-1 bg-blue-50 text-blue-700 rounded-md font-semibold">
              Predicted: {scanned.predicted_category}
            </span>
          </div>

          {scanned.amount_missing && (
            <div className="bg-red-50 border border-red-200 text-red-800 rounded-lg px-3.5 py-2.5 text-xs font-medium">
              Could not detect total amount clearly from the photo. Please enter the amount below.
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Amount (₹)</label>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="1"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Enter amount"
                className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
              <select
                required
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Date ({formatDate(date)})
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
              <input
                type="text"
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          {scanned.raw_text && (
            <details className="text-xs text-slate-600">
              <summary className="cursor-pointer font-medium text-slate-700">
                View Raw OCR Text
              </summary>
              <pre className="mt-2 p-3 bg-slate-50 border border-slate-200 rounded-lg whitespace-pre-wrap max-h-40 overflow-y-auto">
                {scanned.raw_text}
              </pre>
            </details>
          )}

          <MagneticButton
            type="submit"
            disabled={saving}
            spotlightColor="rgba(191, 219, 254, 0.35)"
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold rounded-lg shadow-xs"
          >
            <Check className="w-4 h-4" />
            <span>{saving ? "Saving..." : "Confirm & Save Expense"}</span>
          </MagneticButton>
        </motion.form>
      )}
    </div>
  );
}
