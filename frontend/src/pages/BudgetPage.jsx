import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, PiggyBank, PieChart, Receipt, Save, Target, Wallet } from "lucide-react";
import api from "../api/client";
import { useToast } from "../context/ToastContext";
import { formatINR, getErrorMessage } from "../utils/format";
import AnimatedNumber from "../components/AnimatedNumber";
import { MagneticButton } from "../components/CursorEffects";
import { AnimatedProgressBar, StaggerGrid, StaggerItem } from "../components/MotionPrimitives";
import { EmptyState, ErrorBanner, LoadingState } from "../components/StateViews";

export default function BudgetPage() {
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [limits, setLimits] = useState({});
  const [savingsTarget, setSavingsTarget] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const syncFromResponse = (resData) => {
    setData(resData);
    setSavingsTarget(String(resData.savings_target ?? 0));
    const map = {};
    resData.categories.forEach((c) => {
      map[c.category_id] = String(c.monthly_limit);
    });
    setLimits(map);
  };

  useEffect(() => {
    api
      .get("/budgets")
      .then((res) => syncFromResponse(res.data))
      .catch((err) => setError(getErrorMessage(err, "Failed to load budgets.")))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const budgetsPayload = Object.entries(limits).map(([cid, val]) => ({
        category_id: Number(cid),
        monthly_limit: Math.max(0, Number(val) || 0),
      }));
      const res = await api.put("/budgets", {
        budgets: budgetsPayload,
        savings_target: Math.max(0, Number(savingsTarget) || 0),
      });
      syncFromResponse(res.data);
      showToast("Budget limits and savings target saved.", "success");
      window.dispatchEvent(new Event("expense-updated"));
    } catch (err) {
      setError(getErrorMessage(err, "Could not save budget settings."));
    } finally {
      setSaving(false);
    }
  };

  const applySuggested = () => {
    if (!data) return;
    setSavingsTarget(String(data.suggested_savings_target));
    const map = {};
    data.categories.forEach((c) => {
      map[c.category_id] = String(c.suggested_limit);
    });
    setLimits(map);
    showToast("Suggested limits applied. Click Save to persist.", "info");
  };

  if (loading) return <LoadingState message="Calculating suggested budgets..." />;
  if (!data) return <ErrorBanner message={error} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <PieChart className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Budget & Savings Target</h1>
            <p className="text-sm text-slate-500">
              Suggested limits derived from your income and spending history ({data.month})
            </p>
          </div>
        </div>
        {data.categories.length > 0 && (
          <button
            type="button"
            onClick={applySuggested}
            className="px-3.5 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-sm font-medium rounded-lg shadow-xs self-start"
          >
            Fill Suggested Values
          </button>
        )}
      </div>

      <ErrorBanner message={error} onDismiss={() => setError("")} />

      {data.overspent_categories.length > 0 && (
        <div className="bg-red-50 border border-red-200 text-red-800 rounded-xl px-4 py-3 text-sm flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-red-600 mt-0.5 shrink-0" />
          <span>
            Overspending Alert: You have exceeded your monthly limit in{" "}
            <strong>{data.overspent_categories.join(", ")}</strong>.
          </span>
        </div>
      )}

      <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StaggerItem>
          <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-4 hover-card h-full">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-500 uppercase">Month Income</p>
              <span className="w-7 h-7 rounded-lg bg-green-50 text-green-600 flex items-center justify-center">
                <Wallet className="w-3.5 h-3.5" />
              </span>
            </div>
            <p className="text-xl font-bold text-green-600 mt-1.5">
              <AnimatedNumber value={data.month_income} formatter={formatINR} />
            </p>
          </div>
        </StaggerItem>

        <StaggerItem>
          <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-4 hover-card h-full">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-500 uppercase">Month Spent</p>
              <span className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                <Receipt className="w-3.5 h-3.5" />
              </span>
            </div>
            <p className="text-xl font-bold text-slate-900 mt-1.5">
              <AnimatedNumber value={data.month_spent} formatter={formatINR} />
            </p>
          </div>
        </StaggerItem>

        <StaggerItem>
          <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-4 hover-card h-full">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-500 uppercase">Savings Target</p>
              <span className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                <Target className="w-3.5 h-3.5" />
              </span>
            </div>
            <p className="text-xl font-bold text-blue-600 mt-1.5">
              <AnimatedNumber value={data.savings_target} formatter={formatINR} />
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              Suggested (20%): {formatINR(data.suggested_savings_target)}
            </p>
          </div>
        </StaggerItem>

        <StaggerItem>
          <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-4 hover-card h-full">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-500 uppercase">Month Savings</p>
              <span
                className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                  data.actual_savings_this_month >= 0
                    ? "bg-green-50 text-green-600"
                    : "bg-red-50 text-red-600"
                }`}
              >
                <PiggyBank className="w-3.5 h-3.5" />
              </span>
            </div>
            <p
              className={`text-xl font-bold mt-1.5 ${
                data.actual_savings_this_month >= 0 ? "text-green-600" : "text-red-600"
              }`}
            >
              <AnimatedNumber value={data.actual_savings_this_month} formatter={formatINR} />
            </p>
          </div>
        </StaggerItem>
      </StaggerGrid>

      {data.categories.length === 0 ? (
        <EmptyState
          icon={PieChart}
          title="No spending history yet"
          description="Add some income and expenses first so we can suggest category limits for you."
          action={
            <Link
              to="/expenses"
              className="inline-flex items-center px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg"
            >
              Add Expenses
            </Link>
          }
        />
      ) : (
        <form
          onSubmit={handleSave}
          className="bg-white border border-slate-200 rounded-xl shadow-xs p-5 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-slate-200">
            <div className="w-full sm:w-64">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Monthly Savings Target (₹)
              </label>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="100"
                value={savingsTarget}
                onChange={(e) => setSavingsTarget(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <MagneticButton
              type="submit"
              disabled={saving}
              spotlightColor="rgba(191, 219, 254, 0.35)"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold rounded-lg shadow-xs"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? "Saving..." : "Save Budgets & Target"}</span>
            </MagneticButton>
          </div>

          <div className="space-y-4">
            {data.categories.map((cat) => (
              <div
                key={cat.category_id}
                className="p-4 border border-slate-200 rounded-xl space-y-2.5 hover-card"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-900">{cat.category_name}</span>
                      {cat.is_overspent && (
                        <span className="px-2 py-0.5 text-xs font-medium bg-red-100 text-red-700 rounded-md">
                          Overspent
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Spent: {formatINR(cat.spent_this_month)} / Limit:{" "}
                      {formatINR(cat.monthly_limit)} ({cat.usage_percent}%) · Suggested:{" "}
                      {formatINR(cat.suggested_limit)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="text-xs text-slate-600">Limit (₹):</label>
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="100"
                      value={limits[cat.category_id] ?? ""}
                      onChange={(e) =>
                        setLimits((prev) => ({ ...prev, [cat.category_id]: e.target.value }))
                      }
                      className="w-32 min-h-[44px] px-2.5 py-1.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                </div>

                <AnimatedProgressBar
                  percent={cat.usage_percent}
                  barClass={cat.is_overspent ? "bg-red-600" : "bg-blue-600"}
                />
              </div>
            ))}
          </div>
        </form>
      )}
    </div>
  );
}
