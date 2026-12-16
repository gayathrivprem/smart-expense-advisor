import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  CalendarClock,
  PiggyBank,
  Receipt,
  Scale,
  Sparkles,
  Tag,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import api from "../api/client";
import { formatDate, formatINR, getErrorMessage } from "../utils/format";
import AnimatedNumber from "../components/AnimatedNumber";
import { InteractiveCard, MagneticButton } from "../components/CursorEffects";
import { StaggerGrid, StaggerItem } from "../components/MotionPrimitives";
import { EmptyState, ErrorBanner, LoadingState } from "../components/StateViews";

const PIE_COLORS = [
  "#2563EB",
  "#10B981",
  "#F59E0B",
  "#8B5CF6",
  "#EC4899",
  "#06B6D4",
  "#F97316",
  "#6366F1",
];

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = () => {
    api
      .get("/dashboard")
      .then((res) => setData(res.data))
      .catch((err) => setError(getErrorMessage(err, "Failed to load dashboard.")))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadDashboard();
    const onUpdated = () => loadDashboard();
    window.addEventListener("expense-updated", onUpdated);
    return () => window.removeEventListener("expense-updated", onUpdated);
  }, []);

  if (loading) return <LoadingState message="Loading financial overview..." />;
  if (error) return <ErrorBanner message={error} />;
  if (!data) return null;

  const isPositiveBalance = data.balance >= 0;
  const isPositiveSavings = data.savings_percent > 0;

  return (
    <div className="space-y-6">
      {/* Vibrant Gradient Banner */}
      <div className="bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 text-white rounded-2xl p-6 shadow-md flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="inline-block px-2.5 py-0.5 text-[11px] font-semibold bg-white/15 rounded-full mb-2">
            {data.current_month} Overview
          </span>
          <h1 className="text-2xl font-bold tracking-tight">Financial Dashboard</h1>
          <p className="text-sm text-blue-100 mt-0.5">
            Track monthly cashflow, category trends, upcoming bills, and ML spending predictions.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <MagneticButton
            to="/smart-entry"
            spotlightColor="rgba(59, 130, 246, 0.25)"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 !bg-white !text-indigo-700 hover:!bg-blue-50 text-sm font-semibold rounded-xl shadow-xs"
          >
            <Sparkles className="w-4 h-4" />
            <span>Smart Entry</span>
          </MagneticButton>
          <MagneticButton
            to="/expenses"
            spotlightColor="rgba(191, 219, 254, 0.35)"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-white/15 hover:bg-white/25 text-white border border-white/25 text-sm font-semibold rounded-xl"
          >
            <Receipt className="w-4 h-4" />
            <span>All Expenses</span>
          </MagneticButton>
        </div>
      </div>

      {/* Colorful Staggered KPI Cards (Spotlight + Gentle Tilt <= 4 deg) */}
      <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <StaggerItem>
          <InteractiveCard className="bg-gradient-to-br from-white to-emerald-50/75 dark:from-slate-900 dark:to-emerald-950/40 border border-emerald-200/70 dark:border-emerald-800/50 border-t-4 border-t-emerald-500 rounded-xl shadow-xs p-5 h-full">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                This Month&apos;s Income
              </p>
              <span className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Wallet className="w-4 h-4" />
              </span>
            </div>
            <p className="text-2xl font-bold text-green-600 mt-2">
              <AnimatedNumber value={data.month_income} formatter={formatINR} />
            </p>
          </InteractiveCard>
        </StaggerItem>

        <StaggerItem>
          <InteractiveCard className="bg-gradient-to-br from-white to-rose-50/75 dark:from-slate-900 dark:to-rose-950/40 border border-rose-200/70 dark:border-rose-800/50 border-t-4 border-t-rose-500 rounded-xl shadow-xs p-5 h-full">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                This Month&apos;s Expenses
              </p>
              <span className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                <Receipt className="w-4 h-4" />
              </span>
            </div>
            <p className="text-2xl font-bold text-slate-900 mt-2">
              <AnimatedNumber value={data.month_expense} formatter={formatINR} />
            </p>
          </InteractiveCard>
        </StaggerItem>

        <StaggerItem>
          <InteractiveCard className="bg-gradient-to-br from-white to-teal-50/75 dark:from-slate-900 dark:to-teal-950/40 border border-teal-200/70 dark:border-teal-800/50 border-t-4 border-t-teal-500 rounded-xl shadow-xs p-5 h-full">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Balance</p>
              <span
                className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                  isPositiveBalance ? "bg-teal-50 text-teal-600" : "bg-red-50 text-red-600"
                }`}
              >
                <Scale className="w-4 h-4" />
              </span>
            </div>
            <p
              className={`text-2xl font-bold mt-2 ${
                isPositiveBalance ? "text-green-600" : "text-red-600"
              }`}
            >
              <AnimatedNumber value={data.balance} formatter={formatINR} />
            </p>
          </InteractiveCard>
        </StaggerItem>

        <StaggerItem>
          <InteractiveCard className="bg-gradient-to-br from-white to-violet-50/75 dark:from-slate-900 dark:to-violet-950/40 border border-violet-200/70 dark:border-violet-800/50 border-t-4 border-t-violet-500 rounded-xl shadow-xs p-5 h-full">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Savings %</p>
              <span className="w-9 h-9 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center">
                <PiggyBank className="w-4 h-4" />
              </span>
            </div>
            <p
              className={`text-2xl font-bold mt-2 ${
                isPositiveSavings ? "text-green-600" : "text-slate-900"
              }`}
            >
              <AnimatedNumber value={data.savings_percent} formatter={(v) => `${v.toFixed(1)}%`} />
            </p>
          </InteractiveCard>
        </StaggerItem>

        <StaggerItem>
          <InteractiveCard className="bg-gradient-to-br from-white to-amber-50/75 dark:from-slate-900 dark:to-amber-950/35 border border-amber-200/70 dark:border-amber-800/50 border-t-4 border-t-amber-500 rounded-xl shadow-xs p-5 h-full">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                Top Category
              </p>
              <span className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <Tag className="w-4 h-4" />
              </span>
            </div>
            {data.top_category ? (
              <div className="mt-2">
                <p className="text-xl font-bold text-slate-900">{data.top_category.name}</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  <AnimatedNumber value={data.top_category.value} formatter={formatINR} /> spent
                </p>
              </div>
            ) : (
              <p className="text-base font-medium text-slate-400 mt-2">No expenses this month</p>
            )}
          </InteractiveCard>
        </StaggerItem>

        <StaggerItem>
          <InteractiveCard className="bg-gradient-to-br from-white to-indigo-50/80 dark:from-slate-900 dark:to-indigo-950/45 border border-indigo-200/70 dark:border-indigo-800/50 border-t-4 border-t-indigo-600 rounded-xl shadow-xs p-5 h-full">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                Predicted Next Month
              </p>
              <span className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <TrendingUp className="w-4 h-4" />
              </span>
            </div>
            <p className="text-2xl font-bold text-indigo-600 mt-2">
              <AnimatedNumber value={data.predicted_next_month} formatter={formatINR} />
            </p>
            <p className="text-xs text-slate-500 mt-0.5">Model: {data.prediction_model}</p>
          </InteractiveCard>
        </StaggerItem>
      </StaggerGrid>

      {/* Charts (Spotlight hover without tilt) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <InteractiveCard tilt={false} className="bg-white border border-slate-200 rounded-xl shadow-xs p-5">
          <div className="flex items-center gap-2 mb-4">
            <span className="w-8 h-8 rounded-lg bg-violet-50 text-violet-600 flex items-center justify-center">
              <Tag className="w-4 h-4" />
            </span>
            <h2 className="text-base font-semibold text-slate-900">
              This Month&apos;s Category Breakdown
            </h2>
          </div>
          {data.category_breakdown.length === 0 ? (
            <EmptyState
              icon={Receipt}
              title="No expenses this month"
              description="Add an expense or use Smart Entry to see your category breakdown."
              action={
                <Link
                  to="/smart-entry"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Try Smart Entry
                </Link>
              }
            />
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.category_breakdown}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={92}
                    isAnimationActive={true}
                    animationDuration={600}
                    label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                  >
                    {data.category_breakdown.map((entry, idx) => (
                      <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val) => formatINR(val)}
                    contentStyle={{
                      borderRadius: "10px",
                      borderColor: "#e2e8f0",
                      boxShadow: "0 4px 12px rgba(15,23,42,0.08)",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </InteractiveCard>

        <InteractiveCard tilt={false} className="bg-white border border-slate-200 rounded-xl shadow-xs p-5">
          <div className="flex items-center gap-2 mb-4">
            <span className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </span>
            <h2 className="text-base font-semibold text-slate-900">
              Income vs Expense (Last 6 Months)
            </h2>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.income_vs_expense}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: "#475569" }} />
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
                  dataKey="income"
                  name="Income"
                  fill="#10B981"
                  radius={[6, 6, 0, 0]}
                  isAnimationActive={true}
                  animationDuration={600}
                />
                <Bar
                  dataKey="expense"
                  name="Expense"
                  fill="#4F46E5"
                  radius={[6, 6, 0, 0]}
                  isAnimationActive={true}
                  animationDuration={600}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </InteractiveCard>
      </div>

      {/* Upcoming Recurring Dues */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <CalendarClock className="w-4 h-4" />
            </span>
            <h2 className="text-base font-semibold text-slate-900">Upcoming Recurring Dues</h2>
          </div>
          <Link to="/recurring" className="text-xs font-semibold text-indigo-600 hover:underline">
            Manage Recurring
          </Link>
        </div>
        {!data.upcoming_dues || data.upcoming_dues.length === 0 ? (
          <EmptyState
            icon={CalendarClock}
            title="No upcoming recurring dues"
            description="Set monthly Rent, EMI, or Bills once to track due dates automatically."
            action={
              <Link
                to="/recurring"
                className="inline-flex items-center px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg"
              >
                Add Recurring Expense
              </Link>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-2.5">Due Date</th>
                  <th className="px-4 py-2.5">Description</th>
                  <th className="px-4 py-2.5">Category</th>
                  <th className="px-4 py-2.5 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {data.upcoming_dues.slice(0, 5).map((due) => (
                  <tr key={due.id} className="table-row-hover">
                    <td className="px-4 py-2.5 text-slate-700 whitespace-nowrap">
                      {formatDate(due.due_date)}{" "}
                      <span className="px-1.5 py-0.5 text-[11px] font-medium bg-amber-50 text-amber-700 rounded">
                        {due.days_until_due === 0 ? "Today" : `in ${due.days_until_due}d`}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-medium text-slate-900">{due.description}</td>
                    <td className="px-4 py-2.5">
                      <span className="px-2 py-0.5 text-xs font-medium bg-indigo-50 text-indigo-700 rounded">
                        {due.category_name}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold text-slate-900">
                      {formatINR(due.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
