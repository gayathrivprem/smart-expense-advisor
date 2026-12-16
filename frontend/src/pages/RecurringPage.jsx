import { useEffect, useRef, useState } from "react";
import { PauseCircle, Pencil, PlayCircle, Plus, Repeat, Trash2 } from "lucide-react";
import api from "../api/client";
import { useToast } from "../context/ToastContext";
import { formatDate, formatINR, getErrorMessage } from "../utils/format";
import ConfirmDialog from "../components/ConfirmDialog";
import { MagneticButton } from "../components/CursorEffects";
import { EmptyState, ErrorBanner, LoadingState } from "../components/StateViews";

export default function RecurringPage() {
  const { showToast } = useToast();
  const descRef = useRef(null);
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [editingId, setEditingId] = useState(null);
  const [amount, setAmount] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [description, setDescription] = useState("");
  const [dayOfMonth, setDayOfMonth] = useState("5");

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [recRes, catRes] = await Promise.all([api.get("/recurring"), api.get("/categories")]);
      setItems(recRes.data);
      setCategories(catRes.data);
      if (catRes.data.length > 0 && !categoryId) {
        const defaultCat =
          catRes.data.find((c) => ["Rent", "EMI", "Bills"].includes(c.name)) || catRes.data[0];
        setCategoryId(String(defaultCat.id));
      }
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load recurring expenses."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setAmount("");
    setDescription("");
    setDayOfMonth("5");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    const numAmount = Number(amount);
    const numDay = Number(dayOfMonth);
    if (!numAmount || numAmount <= 0) {
      setError("Please enter a valid positive amount.");
      return;
    }
    if (!numDay || numDay < 1 || numDay > 28) {
      setError("Due day must be between 1 and 28.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        amount: numAmount,
        category_id: Number(categoryId),
        description: description.trim(),
        day_of_month: numDay,
      };
      if (editingId) {
        await api.put(`/recurring/${editingId}`, payload);
        showToast("Recurring expense updated.", "success");
      } else {
        await api.post("/recurring", payload);
        showToast("Recurring expense saved.", "success");
      }
      resetForm();
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err, "Could not save recurring expense."));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (item) => {
    setError("");
    try {
      await api.put(`/recurring/${item.id}`, { is_active: !item.is_active });
      showToast(`"${item.description}" ${item.is_active ? "paused" : "resumed"}.`, "info");
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err, "Could not update status."));
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/recurring/${deleteTarget.id}`);
      showToast("Recurring expense removed.", "info");
      if (editingId === deleteTarget.id) resetForm();
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err, "Could not delete recurring expense."));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
          <Repeat className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-slate-900">Recurring Expenses</h1>
          <p className="text-sm text-slate-500">
            Set Rent, EMI, or Bills once and let the app record them automatically every month without duplicates.
          </p>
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
            {editingId ? "Edit Recurring Expense" : "Add Recurring Expense"}
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
            <input
              ref={descRef}
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="House Rent, Bike EMI..."
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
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
            <label className="block text-xs font-medium text-slate-700 mb-1">Amount (₹)</label>
            <input
              type="number"
              inputMode="decimal"
              step="0.01"
              min="1"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="14000"
              className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Day of Month (1–28)
            </label>
            <input
              type="number"
              inputMode="numeric"
              min="1"
              max="28"
              required
              value={dayOfMonth}
              onChange={(e) => setDayOfMonth(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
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
            <span>{saving ? "Saving..." : editingId ? "Update Recurring" : "Add Recurring"}</span>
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
        <LoadingState message="Loading recurring expenses..." />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Repeat}
          title="No recurring expenses yet"
          description="Add monthly bills like Rent, EMI, or Wi-Fi above to automate tracking."
          action={
            <button
              type="button"
              onClick={() => descRef.current?.focus()}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg"
            >
              Add First Recurring Bill
            </button>
          }
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Due Day</th>
                  <th className="px-4 py-3">Next Due Date</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {items.map((item) => (
                  <tr key={item.id} className="table-row-hover">
                    <td className="px-4 py-3 font-medium text-slate-900">{item.description}</td>
                    <td className="px-4 py-3">
                      <span className="px-2.5 py-0.5 text-xs font-medium bg-slate-100 text-slate-800 rounded-md">
                        {item.category_name}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600">Day {item.day_of_month}</td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {item.next_due_date ? formatDate(item.next_due_date) : "Paused"}
                    </td>
                    <td className="px-4 py-3">
                      {item.is_active ? (
                        <span className="px-2.5 py-0.5 text-xs font-medium bg-blue-50 text-blue-700 rounded-md">
                          Active
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 text-xs font-medium bg-slate-200 text-slate-700 rounded-md">
                          Paused
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900 whitespace-nowrap">
                      {formatINR(item.amount)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        onClick={() => handleToggleActive(item)}
                        className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-md mr-1"
                      >
                        {item.is_active ? (
                          <>
                            <PauseCircle className="w-3.5 h-3.5" /> Pause
                          </>
                        ) : (
                          <>
                            <PlayCircle className="w-3.5 h-3.5" /> Resume
                          </>
                        )}
                      </button>
                      <button
                        onClick={() => {
                          setEditingId(item.id);
                          setAmount(String(item.amount));
                          setCategoryId(String(item.category_id));
                          setDescription(item.description);
                          setDayOfMonth(String(item.day_of_month));
                          descRef.current?.focus();
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50 rounded-md mr-1"
                      >
                        <Pencil className="w-3.5 h-3.5" /> Edit
                      </button>
                      <button
                        onClick={() => setDeleteTarget(item)}
                        className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50 rounded-md"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Delete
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
        title="Delete Recurring Expense?"
        message={
          deleteTarget
            ? `Remove "${deleteTarget.description}" (${formatINR(deleteTarget.amount)})? Past recorded expenses will remain in your history.`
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
