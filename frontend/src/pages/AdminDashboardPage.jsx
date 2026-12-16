import { useEffect, useState } from "react";
import { Activity, Shield, Tags, UserCheck, Users } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import api from "../api/client";
import { formatINR, getErrorMessage } from "../utils/format";
import AnimatedNumber from "../components/AnimatedNumber";
import { InteractiveCard } from "../components/CursorEffects";
import { StaggerGrid, StaggerItem } from "../components/MotionPrimitives";
import { ErrorBanner, LoadingState } from "../components/StateViews";

export default function AdminDashboardPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get("/admin/stats")
      .then((res) => setStats(res.data))
      .catch((err) => setError(getErrorMessage(err, "Failed to load admin overview.")))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingState message="Loading platform statistics..." />;
  if (error) return <ErrorBanner message={error} />;
  if (!stats) return null;

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-slate-900 via-indigo-900 to-blue-800 text-white rounded-2xl p-6 shadow-md flex items-center gap-4">
        <div className="w-11 h-11 rounded-xl bg-white/15 text-white flex items-center justify-center shrink-0">
          <Shield className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold">Admin Overview</h1>
          <p className="text-sm text-blue-100 mt-0.5">
            Aggregate platform statistics across all users (individual user transactions remain private).
          </p>
        </div>
      </div>

      <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StaggerItem>
          <InteractiveCard className="bg-white border border-slate-200 border-t-4 border-t-indigo-500 rounded-xl shadow-xs p-5 h-full">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-500 uppercase">Total Users</p>
              <span className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <Users className="w-4 h-4" />
              </span>
            </div>
            <p className="text-2xl font-bold text-slate-900 mt-2">
              <AnimatedNumber value={stats.total_users} />
            </p>
          </InteractiveCard>
        </StaggerItem>

        <StaggerItem>
          <InteractiveCard className="bg-white border border-slate-200 border-t-4 border-t-emerald-500 rounded-xl shadow-xs p-5 h-full">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-500 uppercase">Active Users</p>
              <span className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <UserCheck className="w-4 h-4" />
              </span>
            </div>
            <p className="text-2xl font-bold text-green-600 mt-2">
              <AnimatedNumber value={stats.active_users} />
            </p>
          </InteractiveCard>
        </StaggerItem>

        <StaggerItem>
          <InteractiveCard className="bg-white border border-slate-200 border-t-4 border-t-blue-600 rounded-xl shadow-xs p-5 h-full">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-500 uppercase">Total Transactions</p>
              <span className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                <Activity className="w-4 h-4" />
              </span>
            </div>
            <p className="text-2xl font-bold text-blue-600 mt-2">
              <AnimatedNumber value={stats.total_transactions} />
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              {stats.total_expenses_count} expenses · {stats.total_incomes_count} incomes
            </p>
          </InteractiveCard>
        </StaggerItem>

        <StaggerItem>
          <InteractiveCard className="bg-white border border-slate-200 border-t-4 border-t-amber-500 rounded-xl shadow-xs p-5 h-full">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-500 uppercase">Categories</p>
              <span className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                <Tags className="w-4 h-4" />
              </span>
            </div>
            <p className="text-2xl font-bold text-slate-900 mt-2">
              <AnimatedNumber value={stats.category_usage.length} />
            </p>
          </InteractiveCard>
        </StaggerItem>
      </StaggerGrid>

      <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-5 hover-card">
        <h2 className="text-base font-semibold text-slate-900 mb-4">
          Category Usage Across All Users (Transaction Count)
        </h2>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={stats.category_usage}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="category_name" tick={{ fontSize: 11, fill: "#475569" }} />
              <YAxis tick={{ fontSize: 12, fill: "#475569" }} allowDecimals={false} />
              <Tooltip
                contentStyle={{
                  borderRadius: "10px",
                  borderColor: "#e2e8f0",
                  boxShadow: "0 4px 12px rgba(15,23,42,0.08)",
                }}
              />
              <Bar
                dataKey="expense_count"
                name="Transactions"
                fill="#4F46E5"
                radius={[5, 5, 0, 0]}
                isAnimationActive={true}
                animationDuration={600}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">Category Usage Summary</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3 text-right">Transactions</th>
                <th className="px-4 py-3 text-right">Aggregate Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {stats.category_usage.map((c) => (
                <tr key={c.category_id} className="table-row-hover">
                  <td className="px-4 py-3 font-medium text-slate-900">{c.category_name}</td>
                  <td className="px-4 py-3 text-right text-slate-700">{c.expense_count}</td>
                  <td className="px-4 py-3 text-right font-semibold text-slate-900">
                    {formatINR(c.total_amount)}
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
