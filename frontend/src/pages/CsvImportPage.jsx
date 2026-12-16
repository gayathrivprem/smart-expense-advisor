import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Check, Download, Upload } from "lucide-react";
import api from "../api/client";
import { useToast } from "../context/ToastContext";
import { formatDate, formatINR, getErrorMessage } from "../utils/format";
import { MagneticButton } from "../components/CursorEffects";
import { ErrorBanner } from "../components/StateViews";

export default function CsvImportPage() {
  const { showToast } = useToast();
  const [file, setFile] = useState(null);
  const [categories, setCategories] = useState([]);
  const [preview, setPreview] = useState(null);
  const [rows, setRows] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get("/categories")
      .then((res) => setCategories(res.data))
      .catch((err) => setError(getErrorMessage(err, "Failed to load categories.")));
  }, []);

  const handleDownloadSample = () => {
    const sampleCsv = [
      "Date,Description,Amount",
      "12-12-2026,Swiggy dinner order,380",
      "13-12-2026,IndianOil petrol refill,1100",
      "14-12-2026,DMart monthly groceries,2450",
      "15-12-2026,Metro card recharge,500",
    ].join("\n");
    const blob = new Blob([sampleCsv], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "sample_expenses.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  };

  const handlePreview = async (e) => {
    e.preventDefault();
    if (!file) {
      setError("Please select a .csv file first.");
      return;
    }
    setError("");
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await api.post("/expenses/import/preview", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setPreview(res.data);
      setRows(
        res.data.rows.map((r) => ({
          ...r,
          selected: r.is_valid,
          category_id: r.predicted_category_id,
        }))
      );
      showToast(`Parsed ${res.data.total_rows} row(s) from CSV.`, "info");
    } catch (err) {
      setError(getErrorMessage(err, "Failed to preview CSV file."));
    } finally {
      setUploading(false);
    }
  };

  const handleConfirm = async () => {
    const selectedRows = rows
      .filter((r) => r.selected && r.is_valid)
      .map((r) => ({
        date: r.date,
        description: r.description,
        amount: r.amount,
        category_id: Number(r.category_id),
      }));

    if (selectedRows.length === 0) {
      setError("No valid rows selected to import.");
      return;
    }

    setError("");
    setSaving(true);
    try {
      const res = await api.post("/expenses/import/confirm", { rows: selectedRows });
      showToast(
        `Imported ${res.data.imported_count} expense(s). Skipped ${res.data.skipped_duplicates} duplicate(s).`,
        "success"
      );
      window.dispatchEvent(new Event("expense-updated"));
      setPreview(null);
      setRows([]);
      setFile(null);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to save imported rows."));
    } finally {
      setSaving(false);
    }
  };

  const selectedCount = rows.filter((r) => r.selected && r.is_valid).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Upload className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Import Expenses from CSV</h1>
            <p className="text-sm text-slate-500">
              Upload a bank or expense CSV to auto-categorize rows, skip duplicates, and preview before saving.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleDownloadSample}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-sm font-medium rounded-lg shadow-xs self-start"
        >
          <Download className="w-4 h-4" />
          <span>Sample CSV</span>
        </button>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError("")} />

      <form
        onSubmit={handlePreview}
        className="bg-white border border-slate-200 rounded-xl shadow-xs p-5 flex flex-col sm:flex-row items-start sm:items-end gap-4"
      >
        <div className="flex-1 w-full">
          <label className="block text-xs font-medium text-slate-700 mb-1.5">
            Select CSV File (Columns: Date, Description / Narration, Amount / Debit)
          </label>
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="block w-full text-sm text-slate-700 file:mr-3 file:py-2 file:px-3.5 file:rounded-lg file:border file:border-slate-300 file:text-sm file:font-medium file:bg-slate-50 file:text-slate-800 hover:file:bg-slate-100"
          />
        </div>
        <MagneticButton
          type="submit"
          disabled={uploading}
          spotlightColor="rgba(191, 219, 254, 0.35)"
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold rounded-lg shadow-xs"
        >
          <Upload className="w-4 h-4" />
          <span>{uploading ? "Analyzing..." : "Preview & Categorize"}</span>
        </MagneticButton>
      </form>

      {preview && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24 }}
          className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden space-y-4"
        >
          <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-3 text-sm">
              <span>
                Total: <strong>{preview.total_rows}</strong>
              </span>
              <span className="text-green-600">
                Ready: <strong>{preview.valid_rows}</strong>
              </span>
              <span className="text-slate-600">
                Duplicates Skipped: <strong>{preview.duplicate_count}</strong>
              </span>
              {preview.invalid_count > 0 && (
                <span className="text-red-600">
                  Invalid: <strong>{preview.invalid_count}</strong>
                </span>
              )}
            </div>

            <MagneticButton
              type="button"
              onClick={handleConfirm}
              disabled={saving || selectedCount === 0}
              spotlightColor="rgba(191, 219, 254, 0.35)"
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold rounded-lg shadow-xs"
            >
              <Check className="w-4 h-4" />
              <span>{saving ? "Importing..." : `Confirm & Save (${selectedCount})`}</span>
            </MagneticButton>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-3">Import</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {rows.map((r, idx) => (
                  <tr key={r.row_index} className={`table-row-hover ${!r.is_valid ? "bg-slate-50/80 opacity-75" : ""}`}>
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        disabled={!r.is_valid}
                        checked={r.selected}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setRows((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, selected: checked } : item))
                          );
                        }}
                      />
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {r.date ? formatDate(r.date) : "-"}
                    </td>
                    <td className="px-4 py-3 text-slate-900">{r.description}</td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900 whitespace-nowrap">
                      {r.amount !== null ? formatINR(r.amount) : "-"}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        disabled={!r.is_valid}
                        value={r.category_id}
                        onChange={(e) => {
                          const cid = Number(e.target.value);
                          setRows((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, category_id: cid } : item))
                          );
                        }}
                        className="px-2.5 py-1 border border-slate-300 rounded-md text-xs bg-white"
                      >
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {r.is_duplicate ? (
                        <span className="px-2 py-0.5 bg-slate-200 text-slate-700 rounded-md font-medium">
                          Duplicate
                        </span>
                      ) : r.is_valid ? (
                        <span className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded-md font-medium">
                          Ready ({(r.confidence * 100).toFixed(0)}%)
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 bg-red-100 text-red-700 rounded-md font-medium">
                          Invalid
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </motion.div>
      )}
    </div>
  );
}
