import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeftRight, Calendar, GitCompareArrows, Receipt } from "lucide-react";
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

export default function MonthComparePage() {
  const [data, setData] = useState(null);
  const [month1, setMonth1] = useState("");
  const [month2, setMonth2] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchComparison = async (m1 = month1, m2 = month2) => {
    setLoading(true);
    setError("");
    try {
      const params = {};
      if (m1) params.month1 = m1;
      if (m2) params.month2 = m2;
      const res = await api.get("/reports/compare", { params });
      setData(res.data);
      if (!m1 && res.data.month1) setMonth1(res.data.month1.ym);
      if (!m2 && res.data.month2) setMonth2(res.data.month2.ym);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to compare months."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchComparison("", "");
  }, []);

  const handleSelectMonth1 = (val) => {
    setMonth1(val);
    fetchComparison(val, month2);
  };

  const handleSelectMonth2 = (val) => {
    setMonth2(val);
    fetchComparison(month1, val);
  };

  if (loading && !data) return <LoadingState message="Loading month comparison..." />;
  if (error) return <ErrorBanner message={error} />;
  if (!data || data.available_months.length === 0) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-bold text-slate-900">Compare Months</h1>
        <EmptyState
          icon={GitCompareArrows}
          title="No monthly records yet"
          description="Record transactions across months to compare spending category by category."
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <GitCompareArrows className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Month Comparison</h1>
            <p className="text-sm text-slate-500">Compare any two months side-by-side by category.</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={month1}
            onChange={(e) => handleSelectMonth1(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            {data.available_months.map((m) => (
              <option key={m.ym} value={m.ym}>
                {m.label}
              </option>
            ))}
          </select>
          <span className="text-xs font-medium text-slate-500">vs</span>
          <select
            value={month2}
            onChange={(e) => handleSelectMonth2(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            {data.available_months.map((m) => (
              <option key={m.ym} value={m.ym}>
                {m.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <StaggerGrid className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StaggerItem>
          <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-5 hover-card h-full">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-500 uppercase">
                {data.month1.label} Expenses
              </p>
              <span className="w-7 h-7 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center">
                <Calendar className="w-3.5 h-3.5" />
              </span>
            </div>
            <p className="text-2xl font-bold text-slate-900 mt-1.5">
              {formatINR(data.summary.month1_expense)}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              Income: {formatINR(data.summary.month1_income)}
            </p>
          </div>
        </StaggerItem>

        <StaggerItem>
          <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-5 hover-card h-full">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-500 uppercase">
                {data.month2.label} Expenses
              </p>
              <span className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                <Receipt className="w-3.5 h-3.5" />
              </span>
            </div>
            <p className="text-2xl font-bold text-blue-600 mt-1.5">
              {formatINR(data.summary.month2_expense)}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              Income: {formatINR(data.summary.month2_income)}
            </p>
          </div>
        </StaggerItem>

        <StaggerItem>
          <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-5 hover-card h-full">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-500 uppercase">Spending Change</p>
              <span className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                <ArrowLeftRight className="w-3.5 h-3.5" />
              </span>
            </div>
            <p
              className={`text-2xl font-bold mt-1.5 ${
                data.summary.expense_diff <= 0 ? "text-green-600" : "text-red-600"
              }`}
            >
              {data.summary.expense_diff > 0 ? "+" : ""}
              {formatINR(data.summary.expense_diff)}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              {data.month2.label} vs {data.month1.label}
            </p>
          </div>
        </StaggerItem>
      </StaggerGrid>

      <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-5 hover-card">
        <h2 className="text-base font-semibold text-slate-900 mb-4">
          Category Spending: {data.month1.label} vs {data.month2.label}
        </h2>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.categories}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="category" tick={{ fontSize: 11, fill: "#475569" }} />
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
                dataKey="month1_amount"
                name={data.month1.label}
                fill="#0EA5E9"
                radius={[5, 5, 0, 0]}
                isAnimationActive={true}
                animationDuration={600}
              />
              <Bar
                dataKey="month2_amount"
                name={data.month2.label}
                fill="#7C3AED"
                radius={[5, 5, 0, 0]}
                isAnimationActive={true}
                animationDuration={600}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3 text-right">{data.month1.label}</th>
                <th className="px-4 py-3 text-right">{data.month2.label}</th>
                <th className="px-4 py-3 text-right">Difference</th>
                <th className="px-4 py-3 text-right">Change %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {data.categories.map((row) => (
                <tr key={row.category} className="table-row-hover">
                  <td className="px-4 py-3 font-medium text-slate-900">{row.category}</td>
                  <td className="px-4 py-3 text-right text-slate-700">
                    {formatINR(row.month1_amount)}
                  </td>
                  <td className="px-4 py-3 text-right font-medium text-slate-900">
                    {formatINR(row.month2_amount)}
                  </td>
                  <td
                    className={`px-4 py-3 text-right font-semibold ${
                      row.difference <= 0 ? "text-green-600" : "text-red-600"
                    }`}
                  >
                    {row.difference > 0 ? "+" : ""}
                    {formatINR(row.difference)}
                  </td>
                  <td className="px-4 py-3 text-right text-slate-600">
                    {row.percent_change > 0 ? "+" : ""}
                    {row.percent_change}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
