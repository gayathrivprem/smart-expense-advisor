import { useEffect, useRef, useState } from "react";
import { Pencil, Plus, Target, Trash2 } from "lucide-react";
import api from "../api/client";
import { useToast } from "../context/ToastContext";
import { formatDate, formatINR, getErrorMessage, todayISO } from "../utils/format";
import ConfirmDialog from "../components/ConfirmDialog";
import { MagneticButton } from "../components/CursorEffects";
import { AnimatedProgressBar, StaggerGrid, StaggerItem } from "../components/MotionPrimitives";
import { EmptyState, ErrorBanner, LoadingState } from "../components/StateViews";

export default function GoalsPage() {
  const { showToast } = useToast();
  const nameRef = useRef(null);
  const [goals, setGoals] = useState([]);
  const [avgSavings, setAvgSavings] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [editingId, setEditingId] = useState(null);
  const [name, setName] = useState("");
  const [targetAmount, setTargetAmount] = useState("");
  const [savedAmount, setSavedAmount] = useState("0");
  const [deadline, setDeadline] = useState("");

  const [contribAmounts, setContribAmounts] = useState({});
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadGoals = async () => {
    setLoading(true);
    try {
      const res = await api.get("/goals");
      setGoals(res.data.goals);
      setAvgSavings(res.data.avg_monthly_savings);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load savings goals."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGoals();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setTargetAmount("");
    setSavedAmount("0");
    setDeadline("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    const target = Number(targetAmount);
    const saved = Number(savedAmount || 0);
    if (!target || target <= 0) {
      setError("Target amount must be greater than ₹0.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        target_amount: target,
        saved_amount: Math.max(0, saved),
        deadline,
      };
      if (editingId) {
        await api.put(`/goals/${editingId}`, payload);
        showToast("Savings goal updated.", "success");
      } else {
        await api.post("/goals", payload);
        showToast("Savings goal created.", "success");
      }
      resetForm();
      window.dispatchEvent(new Event("expense-updated"));
      await loadGoals();
    } catch (err) {
      setError(getErrorMessage(err, "Could not save goal."));
    } finally {
      setSaving(false);
    }
  };

  const handleContribute = async (goalId) => {
    const val = Number(contribAmounts[goalId]);
    if (!val || val <= 0) {
      setError("Enter a positive amount to add toward this goal.");
      return;
    }
    setError("");
    try {
      await api.post(`/goals/${goalId}/contribute`, { amount: val });
      setContribAmounts((prev) => ({ ...prev, [goalId]: "" }));
      showToast(`Added ${formatINR(val)} to goal savings.`, "success");
      window.dispatchEvent(new Event("expense-updated"));
      await loadGoals();
    } catch (err) {
      setError(getErrorMessage(err, "Could not add savings."));
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/goals/${deleteTarget.id}`);
      showToast("Goal deleted.", "info");
      if (editingId === deleteTarget.id) resetForm();
      setDeleteTarget(null);
      window.dispatchEvent(new Event("expense-updated"));
      await loadGoals();
    } catch (err) {
      setError(getErrorMessage(err, "Could not delete goal."));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Target className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Savings Goals</h1>
            <p className="text-sm text-slate-500">
              Track target amounts, deadlines, required monthly saving, and whether you are on track.
            </p>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl shadow-xs px-4 py-2.5 text-sm">
          Avg Monthly Savings:{" "}
          <span className={`font-bold ${avgSavings >= 0 ? "text-green-600" : "text-red-600"}`}>
            {formatINR(avgSavings)}
          </span>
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
            {editingId ? "Edit Savings Goal" : "Create New Goal"}
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Goal Name</label>
            <input
              ref={nameRef}
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Emergency Fund, Laptop..."
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Target Amount (₹)
            </label>
            <input
              type="number"
              inputMode="decimal"
              min="1"
              step="100"
              required
              value={targetAmount}
              onChange={(e) => setTargetAmount(e.target.value)}
              placeholder="50000"
              className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Already Saved (₹)
            </label>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="100"
              value={savedAmount}
              onChange={(e) => setSavedAmount(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Deadline</label>
            <input
              type="date"
              required
              min={editingId ? undefined : todayISO()}
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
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
            <span>{saving ? "Saving..." : editingId ? "Update Goal" : "Add Goal"}</span>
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
        <LoadingState message="Calculating goal progress..." />
      ) : goals.length === 0 ? (
        <EmptyState
          icon={Target}
          title="No savings goals yet"
          description="Set a goal with a target amount and deadline above to see how much you need to save each month."
          action={
            <button
              type="button"
              onClick={() => nameRef.current?.focus()}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg"
            >
              Create First Goal
            </button>
          }
        />
      ) : (
        <StaggerGrid className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {goals.map((g) => (
            <StaggerItem key={g.id}>
              <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-5 space-y-3.5 hover-card h-full">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                        <Target className="w-3.5 h-3.5" />
                      </span>
                      <h3 className="text-base font-semibold text-slate-900">{g.name}</h3>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      Deadline: {formatDate(g.deadline)} ({g.months_remaining} month(s) left)
                    </p>
                  </div>

                  <span
                    className={`px-2.5 py-0.5 text-xs font-semibold rounded-md ${
                      g.on_track ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
                    }`}
                  >
                    {g.status_label}
                  </span>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-700">
                      Saved: <strong className="text-green-600">{formatINR(g.saved_amount)}</strong>
                    </span>
                    <span className="text-slate-600">
                      Target: <strong>{formatINR(g.target_amount)}</strong> ({g.progress_percent}%)
                    </span>
                  </div>
                  <AnimatedProgressBar
                    percent={g.progress_percent}
                    barClass={g.on_track ? "bg-green-600" : "bg-blue-600"}
                    heightClass="h-2.5"
                  />
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5 text-xs space-y-1">
                  <p className="text-slate-800 font-medium">
                    Monthly Saving Needed: {formatINR(g.monthly_saving_needed)}/month
                  </p>
                  <p className="text-slate-600">{g.status_reason}</p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      inputMode="decimal"
                      min="1"
                      step="100"
                      placeholder="Add ₹"
                      value={contribAmounts[g.id] || ""}
                      onChange={(e) =>
                        setContribAmounts((prev) => ({ ...prev, [g.id]: e.target.value }))
                      }
                      className="w-28 min-h-[44px] px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                    <button
                      type="button"
                      onClick={() => handleContribute(g.id)}
                      className="min-h-[44px] px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg"
                    >
                      + Add Savings
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => {
                        setEditingId(g.id);
                        setName(g.name);
                        setTargetAmount(String(g.target_amount));
                        setSavedAmount(String(g.saved_amount));
                        setDeadline(g.deadline);
                        nameRef.current?.focus();
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50 rounded-md"
                    >
                      <Pencil className="w-3.5 h-3.5" /> Edit
                    </button>
                    <button
                      onClick={() => setDeleteTarget(g)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50 rounded-md"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  </div>
                </div>
              </div>
            </StaggerItem>
          ))}
        </StaggerGrid>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Savings Goal?"
        message={deleteTarget ? `Delete goal "${deleteTarget.name}"? This cannot be undone.` : ""}
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
