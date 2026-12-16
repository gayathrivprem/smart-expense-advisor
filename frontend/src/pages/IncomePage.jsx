import { useEffect, useRef, useState } from "react";
import { Pencil, Plus, Trash2, Wallet } from "lucide-react";
import api from "../api/client";
import { useToast } from "../context/ToastContext";
import { formatDate, formatINR, getErrorMessage, todayISO } from "../utils/format";
import ConfirmDialog from "../components/ConfirmDialog";
import { MagneticButton } from "../components/CursorEffects";
import { EmptyState, ErrorBanner, LoadingState } from "../components/StateViews";

export default function IncomePage() {
  const { showToast } = useToast();
  const amountRef = useRef(null);
  const [incomes, setIncomes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [editingId, setEditingId] = useState(null);
  const [amount, setAmount] = useState("");
  const [source, setSource] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(todayISO());
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadIncomes = async () => {
    setLoading(true);
    try {
      const res = await api.get("/incomes");
      setIncomes(res.data);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load income records."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadIncomes();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setAmount("");
    setSource("");
    setDescription("");
    setDate(todayISO());
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    const numAmount = Number(amount);
    if (!numAmount || numAmount <= 0) {
      setError("Please enter a valid positive income amount.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        amount: numAmount,
        source: source.trim(),
        description: description.trim(),
        date,
      };
      if (editingId) {
        await api.put(`/incomes/${editingId}`, payload);
        showToast("Income entry updated.", "success");
      } else {
        await api.post("/incomes", payload);
        showToast("Income entry added.", "success");
      }
      resetForm();
      await loadIncomes();
    } catch (err) {
      setError(getErrorMessage(err, "Could not save income."));
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (item) => {
    setEditingId(item.id);
    setAmount(String(item.amount));
    setSource(item.source);
    setDescription(item.description || "");
    setDate(item.date);
    setError("");
    amountRef.current?.focus();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/incomes/${deleteTarget.id}`);
      showToast("Income entry deleted.", "info");
      if (editingId === deleteTarget.id) resetForm();
      setDeleteTarget(null);
      await loadIncomes();
    } catch (err) {
      setError(getErrorMessage(err, "Could not delete income."));
    } finally {
      setDeleting(false);
    }
  };

  const totalIncome = incomes.reduce((acc, item) => acc + Number(item.amount), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-green-50 text-green-600 flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Income</h1>
            <p className="text-sm text-slate-500">Add and manage your income sources</p>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl shadow-xs px-4 py-2.5 text-sm">
          Total Recorded:{" "}
          <span className="font-bold text-green-600">{formatINR(totalIncome)}</span>
        </div>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError("")} />

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-xl shadow-xs p-5 space-y-4"
      >
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
            <Plus className="w-4 h-4" />
          </span>
          <h2 className="text-base font-semibold text-slate-900">
            {editingId ? "Edit Income" : "Add New Income"}
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Amount (₹)</label>
            <input
              ref={amountRef}
              type="number"
              inputMode="decimal"
              step="0.01"
              min="1"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="50000"
              className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Source</label>
            <input
              type="text"
              required
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder="Salary, Freelance..."
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Date</label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Description (Optional)
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Notes"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <MagneticButton
            type="submit"
            disabled={saving}
            spotlightColor="rgba(191, 219, 254, 0.35)"
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold rounded-lg shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>{saving ? "Saving..." : editingId ? "Update Income" : "Add Income"}</span>
          </MagneticButton>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium rounded-lg"
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      {loading ? (
        <LoadingState message="Loading income records..." />
      ) : incomes.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title="No income records yet"
          description="Record your monthly salary, freelance income, or allowance to unlock savings tracking."
          action={
            <button
              type="button"
              onClick={() => amountRef.current?.focus()}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg"
            >
              Add First Income
            </button>
          }
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Source</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {incomes.map((item) => (
                  <tr key={item.id} className="table-row-hover">
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {formatDate(item.date)}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">{item.source}</td>
                    <td className="px-4 py-3 text-slate-600">{item.description || "-"}</td>
                    <td className="px-4 py-3 text-right font-semibold text-green-600 whitespace-nowrap">
                      {formatINR(item.amount)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        onClick={() => handleEdit(item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50 rounded-md mr-1"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Edit
                      </button>
                      <button
                        onClick={() => setDeleteTarget(item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50 rounded-md"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Income Entry?"
        message={
          deleteTarget
            ? `Delete "${deleteTarget.source}" (${formatINR(deleteTarget.amount)})? This cannot be undone.`
            : ""
        }
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
