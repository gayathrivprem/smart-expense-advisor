import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarRange, PiggyBank, RotateCcw, Sliders, Sparkles, TrendingUp } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import api from "../api/client";
import { formatINR, getErrorMessage } from "../utils/format";
import { StaggerGrid, StaggerItem } from "../components/MotionPrimitives";
import { EmptyState, ErrorBanner, LoadingState } from "../components/StateViews";

export default function SimulatorPage() {
  const [baseline, setBaseline] = useState(null);
  const [reductions, setReductions] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get("/simulator/baseline")
      .then((res) => {
        setBaseline(res.data);
        const init = {};
        res.data.categories.forEach((c) => {
          init[c.category_id] = 0;
        });
        setReductions(init);
      })
      .catch((err) => setError(getErrorMessage(err, "Failed to load simulator baseline.")))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingState message="Loading spending baseline..." />;
  if (error) return <ErrorBanner message={error} />;
  if (!baseline) return null;

  if (baseline.categories.length === 0) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-bold text-slate-900">What-If Simulator</h1>
        <EmptyState
          icon={Sliders}
          title="No spending history yet"
          description="Add some expenses first so you can simulate category reductions."
          action={
            <Link
              to="/expenses"
              className="inline-flex items-center px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg"
            >
              Add Expenses
            </Link>
          }
        />
      </div>
    );
  }

  const simulatedCategories = baseline.categories.map((c) => {
    const pct = reductions[c.category_id] || 0;
    const newSpend = c.monthly_spend * (1 - pct / 100);
    return {
      ...c,
      reduction_pct: pct,
      simulated_spend: Math.round(newSpend),
      saved: Math.round(c.monthly_spend - newSpend),
    };
  });

  const newMonthlyExpense = simulatedCategories.reduce((acc, c) => acc + c.simulated_spend, 0);
  const extraMonthlySavings = Math.max(0, baseline.monthly_expense - newMonthlyExpense);
  const newMonthlySavings = baseline.monthly_income - newMonthlyExpense;
  const newYearlySavings = newMonthlySavings * 12;
  const extraYearlySavings = extraMonthlySavings * 12;

  const resetAll = () => {
    const init = {};
    baseline.categories.forEach((c) => {
      init[c.category_id] = 0;
    });
    setReductions(init);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Sliders className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">What-If Savings Simulator</h1>
            <p className="text-sm text-slate-500">
              Adjust category spending reductions to see your new monthly and yearly savings instantly.
            </p>
          </div>
        </div>
        <button
          onClick={resetAll}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-sm font-medium rounded-lg shadow-xs self-start"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Reset Sliders</span>
        </button>
      </div>

      <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StaggerItem>
          <div className="bg-gradient-to-br from-white to-slate-50 dark:from-slate-900 dark:to-slate-800/70 border border-slate-200 border-t-4 border-t-slate-400 rounded-xl shadow-xs p-5 hover-card h-full">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-500 uppercase">Current Monthly</p>
              <span className="w-7 h-7 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center">
                <PiggyBank className="w-3.5 h-3.5" />
              </span>
            </div>
            <p
              className={`text-2xl font-bold mt-2 ${
                baseline.current_monthly_savings >= 0 ? "text-green-600" : "text-red-600"
              }`}
            >
              {formatINR(baseline.current_monthly_savings)}
            </p>
          </div>
        </StaggerItem>

        <StaggerItem>
          <div className="bg-gradient-to-br from-white to-emerald-50/75 dark:from-slate-900 dark:to-emerald-950/40 border border-emerald-200/70 dark:border-emerald-800/50 border-t-4 border-t-emerald-500 rounded-xl shadow-xs p-5 hover-card h-full">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-500 uppercase">New Monthly Savings</p>
              <span className="w-7 h-7 rounded-lg bg-green-50 text-green-600 flex items-center justify-center">
                <TrendingUp className="w-3.5 h-3.5" />
              </span>
            </div>
            <p
              className={`text-2xl font-bold mt-2 ${
                newMonthlySavings >= 0 ? "text-green-600" : "text-red-600"
              }`}
            >
              {formatINR(newMonthlySavings)}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              +{formatINR(extraMonthlySavings)}/month extra
            </p>
          </div>
        </StaggerItem>

        <StaggerItem>
          <div className="bg-gradient-to-br from-white to-emerald-50/75 dark:from-slate-900 dark:to-emerald-950/40 border border-emerald-200/70 dark:border-emerald-800/50 border-t-4 border-t-emerald-500 rounded-xl shadow-xs p-5 hover-card h-full">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-500 uppercase">New Yearly Savings</p>
              <span className="w-7 h-7 rounded-lg bg-green-50 text-green-600 flex items-center justify-center">
                <CalendarRange className="w-3.5 h-3.5" />
              </span>
            </div>
            <p
              className={`text-2xl font-bold mt-2 ${
                newYearlySavings >= 0 ? "text-green-600" : "text-red-600"
              }`}
            >
              {formatINR(newYearlySavings)}
            </p>
          </div>
        </StaggerItem>

        <StaggerItem>
          <div className="bg-gradient-to-br from-white to-indigo-50/80 dark:from-slate-900 dark:to-indigo-950/45 border border-indigo-200/70 dark:border-indigo-800/50 border-t-4 border-t-indigo-600 rounded-xl shadow-xs p-5 hover-card h-full">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-500 uppercase">Extra Saved / Year</p>
              <span className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                <Sparkles className="w-3.5 h-3.5" />
              </span>
            </div>
            <p className="text-2xl font-bold text-blue-600 mt-2">
              {formatINR(extraYearlySavings)}
            </p>
          </div>
        </StaggerItem>
      </StaggerGrid>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-5 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">
            Adjust Category Reductions (Avg Monthly Spend)
          </h2>
          <div className="space-y-4 max-h-[420px] overflow-y-auto pr-1">
            {simulatedCategories.map((c) => (
              <div
                key={c.category_id}
                className="space-y-1.5 pb-3 border-b border-slate-100 last:border-0"
              >
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-900">{c.category_name}</span>
                  <span className="text-slate-600">
                    {formatINR(c.monthly_spend)} →{" "}
                    <strong className="text-blue-600">{formatINR(c.simulated_spend)}</strong>{" "}
                    <span className="text-xs text-slate-500">(-{c.reduction_pct}%)</span>
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="50"
                  step="5"
                  value={c.reduction_pct}
                  onChange={(e) =>
                    setReductions((prev) => ({
                      ...prev,
                      [c.category_id]: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-blue-600 cursor-pointer"
                />
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-5 hover-card">
          <h2 className="text-base font-semibold text-slate-900 mb-4">
            Current vs Simulated Monthly Spend
          </h2>
          <div className="h-[380px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={simulatedCategories.slice(0, 8)}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="category_name" tick={{ fontSize: 11, fill: "#475569" }} />
                <YAxis tick={{ fontSize: 12, fill: "#475569" }} />
                <Tooltip
                  formatter={(val) => formatINR(val)}
                  contentStyle={{
                    borderRadius: "10px",
                    borderColor: "#e2e8f0",
                    boxShadow: "0 4px 12px rgba(15,23,42,0.08)",
                  }}
                />
                <Legend />
                <Bar
                  dataKey="monthly_spend"
                  name="Current"
                  fill="#94A3B8"
                  radius={[5, 5, 0, 0]}
                  isAnimationActive={true}
                  animationDuration={500}
                />
                <Bar
                  dataKey="simulated_spend"
                  name="Simulated"
                  fill="#2563EB"
                  radius={[5, 5, 0, 0]}
                  isAnimationActive={true}
                  animationDuration={500}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
