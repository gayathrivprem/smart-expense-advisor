import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Calendar, Cpu, TrendingUp } from "lucide-react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import api from "../api/client";
import { formatINR, getErrorMessage } from "../utils/format";
import AnimatedNumber from "../components/AnimatedNumber";
import { StaggerGrid, StaggerItem } from "../components/MotionPrimitives";
import { EmptyState, ErrorBanner, LoadingState } from "../components/StateViews";

export default function PredictionPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get("/predictions")
      .then((res) => setData(res.data))
      .catch((err) => setError(getErrorMessage(err, "Failed to load predictions.")))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingState message="Training and evaluating prediction models..." />;
  if (error) return <ErrorBanner message={error} />;
  if (!data) return null;

  if (data.months_count === 0) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-bold text-slate-900">Expense Prediction</h1>
        <EmptyState
          icon={TrendingUp}
          title="No expenses recorded yet"
          description="Add expenses across your months so the prediction models can forecast next month's spending."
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
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
          <TrendingUp className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-slate-900">Expense Prediction</h1>
          <p className="text-sm text-slate-500">
            Next-month forecast comparing Linear Regression and Random Forest on your historical monthly totals.
          </p>
        </div>
      </div>

      <div
        className={`rounded-xl border px-4 py-3 text-sm ${
          data.fallback_used
            ? "bg-red-50 border-red-200 text-red-900"
            : "bg-blue-50 border-blue-200 text-slate-800"
        }`}
      >
        {data.message}
      </div>

      <StaggerGrid className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StaggerItem>
          <div className="bg-white border border-slate-200 border-t-4 border-t-indigo-600 rounded-xl shadow-xs p-5 hover-card h-full">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-500 uppercase">
                Predicted Total ({data.next_month})
              </p>
              <span className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <TrendingUp className="w-4 h-4" />
              </span>
            </div>
            <p className="text-2xl font-bold text-indigo-600 mt-2">
              <AnimatedNumber value={data.predicted_total} formatter={formatINR} />
            </p>
          </div>
        </StaggerItem>

        <StaggerItem>
          <div className="bg-white border border-slate-200 border-t-4 border-t-violet-500 rounded-xl shadow-xs p-5 hover-card h-full">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-500 uppercase">Selected Method</p>
              <span className="w-8 h-8 rounded-lg bg-violet-50 text-violet-600 flex items-center justify-center">
                <Cpu className="w-4 h-4" />
              </span>
            </div>
            <p className="text-xl font-bold text-slate-900 mt-2">{data.model_used}</p>
          </div>
        </StaggerItem>

        <StaggerItem>
          <div className="bg-white border border-slate-200 border-t-4 border-t-sky-500 rounded-xl shadow-xs p-5 hover-card h-full">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-500 uppercase">Months of History</p>
              <span className="w-8 h-8 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center">
                <Calendar className="w-4 h-4" />
              </span>
            </div>
            <p className="text-2xl font-bold text-slate-900 mt-2">
              <AnimatedNumber value={data.months_count} />
            </p>
          </div>
        </StaggerItem>
      </StaggerGrid>

      <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-5 hover-card">
        <h2 className="text-base font-semibold text-slate-900 mb-4">
          Actual vs Predicted Monthly Expenses
        </h2>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data.monthly_series}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="month" tick={{ fontSize: 12, fill: "#475569" }} />
              <YAxis tick={{ fontSize: 12, fill: "#475569" }} />
              <Tooltip
                formatter={(val) => (val !== null ? formatINR(val) : "-")}
                contentStyle={{
                  borderRadius: "10px",
                  borderColor: "#e2e8f0",
                  boxShadow: "0 4px 12px rgba(15,23,42,0.08)",
                }}
              />
              <Legend />
              <Line
                type="monotone"
                dataKey="actual"
                name="Actual Expense"
                stroke="#10B981"
                strokeWidth={2.5}
                dot={{ r: 4 }}
                isAnimationActive={true}
                animationDuration={650}
                connectNulls={false}
              />
              <Line
                type="monotone"
                dataKey="predicted"
                name={`Predicted (${data.model_used})`}
                stroke="#4F46E5"
                strokeWidth={2.5}
                strokeDasharray="5 5"
                dot={{ r: 4 }}
                isAnimationActive={true}
                animationDuration={650}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {data.model_comparison && (
        <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 mb-4">
            <h2 className="text-base font-semibold text-slate-900">
              Model Evaluation (Time-Ordered Train/Test Split)
            </h2>
            <span className="text-xs text-slate-500">
              Train: {data.model_comparison.train_months} months | Test:{" "}
              {data.model_comparison.test_months} months
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-3">Model</th>
                  <th className="px-4 py-3 text-right">MAE</th>
                  <th className="px-4 py-3 text-right">RMSE</th>
                  <th className="px-4 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {[
                  { name: "Linear Regression", metrics: data.model_comparison.linear_regression },
                  { name: "Random Forest", metrics: data.model_comparison.random_forest },
                ].map((m) => {
                  const selected = data.model_comparison.selected_model === m.name;
                  return (
                    <tr key={m.name} className={`table-row-hover ${selected ? "bg-blue-50/40" : ""}`}>
                      <td className="px-4 py-3 font-medium text-slate-900">{m.name}</td>
                      <td className="px-4 py-3 text-right text-slate-700">
                        {formatINR(m.metrics.mae)}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-700">
                        {formatINR(m.metrics.rmse)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {selected ? (
                          <span className="px-2.5 py-0.5 text-xs font-semibold bg-blue-100 text-blue-700 rounded-md">
                            Selected
                          </span>
                        ) : (
                          <span className="text-xs text-slate-500">Evaluated</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-5">
        <h2 className="text-base font-semibold text-slate-900 mb-4">
          Category-Wise Next Month Forecast ({data.next_month})
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3 text-right">Last Month</th>
                <th className="px-4 py-3 text-right">Predicted Next Month</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {data.category_predictions.map((c) => (
                <tr key={c.category} className="table-row-hover">
                  <td className="px-4 py-3 font-medium text-slate-900">{c.category}</td>
                  <td className="px-4 py-3 text-right text-slate-600">
                    {formatINR(c.last_month_amount)}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-blue-600">
                    {formatINR(c.predicted_amount)}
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
