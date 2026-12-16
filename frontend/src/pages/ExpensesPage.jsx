import { useEffect, useRef, useState } from "react";
import { Filter, Pencil, Plus, Receipt, Search, Trash2 } from "lucide-react";
import api from "../api/client";
import { useToast } from "../context/ToastContext";
import { formatDate, formatINR, getErrorMessage, todayISO } from "../utils/format";
import { getQueuedExpenses } from "../utils/offlineStore";
import ConfirmDialog from "../components/ConfirmDialog";
import { MagneticButton } from "../components/CursorEffects";
import { EmptyState, ErrorBanner, LoadingState } from "../components/StateViews";

export default function ExpensesPage() {
  const { showToast } = useToast();
  const amountRef = useRef(null);
  const [expenses, setExpenses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Filters
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // Add/Edit Form
  const [editingId, setEditingId] = useState(null);
  const [amount, setAmount] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(todayISO());
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadCategories = async () => {
    try {
      const res = await api.get("/categories");
      setCategories(res.data);
      if (res.data.length > 0 && !categoryId) {
        setCategoryId(String(res.data[0].id));
      }
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load categories."));
    }
  };

  const loadExpenses = async (overrides = {}) => {
    setLoading(true);
    try {
      const params = {};
      const q = overrides.search !== undefined ? overrides.search : search;
      const cat = overrides.filterCategory !== undefined ? overrides.filterCategory : filterCategory;
      const sd = overrides.startDate !== undefined ? overrides.startDate : startDate;
      const ed = overrides.endDate !== undefined ? overrides.endDate : endDate;

      if (q.trim()) params.search = q.trim();
      if (cat) params.category_id = cat;
      if (sd) params.start_date = sd;
      if (ed) params.end_date = ed;

      const [res, queued] = await Promise.all([
        api.get("/expenses", { params }),
        getQueuedExpenses(),
      ]);
      setExpenses([...queued, ...res.data]);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load expenses."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCategories();
    loadExpenses();
    const onUpdated = () => loadExpenses();
    window.addEventListener("expense-updated", onUpdated);
    window.addEventListener("offline-queue-changed", onUpdated);
    return () => {
      window.removeEventListener("expense-updated", onUpdated);
      window.removeEventListener("offline-queue-changed", onUpdated);
    };
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setAmount("");
    setDescription("");
    setDate(todayISO());
    if (categories.length > 0) setCategoryId(String(categories[0].id));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    const numAmount = Number(amount);
    if (!numAmount || numAmount <= 0) {
      setError("Please enter a valid positive amount.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        amount: numAmount,
        category_id: Number(categoryId),
        description: description.trim(),
        date,
      };
      if (editingId) {
        await api.put(`/expenses/${editingId}`, payload);
        showToast("Expense updated.", "success");
      } else {
        const res = await api.post("/expenses", payload);
        if (res.headers?.["x-offline-queued"] === "true") {
          showToast("Saved offline — will sync automatically when back online.", "info");
        } else {
          showToast("Expense added.", "success");
        }
      }
      resetForm();
      await loadExpenses();
    } catch (err) {
      setError(getErrorMessage(err, "Could not save expense."));
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (item) => {
    setEditingId(item.id);
    setAmount(String(item.amount));
    setCategoryId(String(item.category_id));
    setDescription(item.description);
    setDate(item.date);
    setError("");
    amountRef.current?.focus();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/expenses/${deleteTarget.id}`);
      showToast("Expense deleted.", "info");
      if (editingId === deleteTarget.id) resetForm();
      setDeleteTarget(null);
      await loadExpenses();
    } catch (err) {
      setError(getErrorMessage(err, "Could not delete expense."));
    } finally {
      setDeleting(false);
    }
  };

  const handleFilterSubmit = (e) => {
    e.preventDefault();
    loadExpenses();
  };

  const handleClearFilters = () => {
    setSearch("");
    setFilterCategory("");
    setStartDate("");
    setEndDate("");
    loadExpenses({ search: "", filterCategory: "", startDate: "", endDate: "" });
  };

  const totalFiltered = expenses.reduce((acc, item) => acc + Number(item.amount), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Receipt className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Expenses</h1>
            <p className="text-sm text-slate-500">Manage, search, and filter your spending</p>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl shadow-xs px-4 py-2.5 text-sm">
          Shown Total: <span className="font-bold text-slate-900">{formatINR(totalFiltered)}</span>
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
            {editingId ? "Edit Expense" : "Add New Expense"}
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
              placeholder="450"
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
            <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
            <input
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Lunch, Petrol, Metro..."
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
            <span>{saving ? "Saving..." : editingId ? "Update Expense" : "Add Expense"}</span>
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

      {/* Search & Filter Bar */}
      <form
        onSubmit={handleFilterSubmit}
        className="bg-white border border-slate-200 rounded-xl shadow-xs p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
      >
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Search</label>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search description..."
              className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Category</label>
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">From Date</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">To Date</label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div className="flex gap-2">
          <button
            type="submit"
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg"
          >
            <Filter className="w-3.5 h-3.5" />
            <span>Filter</span>
          </button>
          <button
            type="button"
            onClick={handleClearFilters}
            className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium rounded-lg"
          >
            Reset
          </button>
        </div>
      </form>

      {loading ? (
        <LoadingState message="Loading expenses..." />
      ) : expenses.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title="No expenses found"
          description="Try resetting your filters or add a new expense above."
          action={
            <button
              type="button"
              onClick={handleClearFilters}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg"
            >
              Reset Filters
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
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {expenses.map((item) => (
                  <tr key={item.id} className="table-row-hover">
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {formatDate(item.date)}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-block px-2.5 py-0.5 text-xs font-medium bg-slate-100 text-slate-800 rounded-md">
                        {item.category_name}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-900">
                      <span>{item.description}</span>
                      {item.pending_sync && (
                        <span className="ml-2 inline-block px-2 py-0.5 text-[11px] font-semibold bg-amber-100 text-amber-800 rounded">
                          Pending Sync
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900 whitespace-nowrap">
                      {formatINR(item.amount)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {item.pending_sync ? (
                        <span className="text-xs text-slate-500">Queued offline</span>
                      ) : (
                        <>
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
                        </>
                      )}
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
        title="Delete Expense?"
        message={
          deleteTarget
            ? `Delete "${deleteTarget.description}" (${formatINR(deleteTarget.amount)})? This cannot be undone.`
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
