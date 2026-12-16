import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Activity, HeartPulse, Lightbulb, Percent, ShieldCheck, Wallet } from "lucide-react";
import api from "../api/client";
import { getErrorMessage } from "../utils/format";
import AnimatedNumber from "../components/AnimatedNumber";
import { AnimatedProgressBar, StaggerGrid, StaggerItem } from "../components/MotionPrimitives";
import { EmptyState, ErrorBanner, LoadingState } from "../components/StateViews";

const PILLAR_STYLES = {
  "Savings Rate": { icon: Wallet, bg: "bg-gradient-to-br from-white to-emerald-50/70 dark:from-slate-900 dark:to-emerald-950/35", border: "border-t-emerald-500", badge: "bg-emerald-50 text-emerald-600", bar: "bg-emerald-500" },
  "Budget Adherence": { icon: ShieldCheck, bg: "bg-gradient-to-br from-white to-blue-50/70 dark:from-slate-900 dark:to-blue-950/35", border: "border-t-blue-500", badge: "bg-blue-50 text-blue-600", bar: "bg-blue-600" },
  "Spending Stability": { icon: Activity, bg: "bg-gradient-to-br from-white to-violet-50/70 dark:from-slate-900 dark:to-violet-950/35", border: "border-t-violet-500", badge: "bg-violet-50 text-violet-600", bar: "bg-violet-600" },
  "EMI Share": { icon: Percent, bg: "bg-gradient-to-br from-white to-amber-50/70 dark:from-slate-900 dark:to-amber-950/35", border: "border-t-amber-500", badge: "bg-amber-50 text-amber-600", bar: "bg-amber-500" },
};

export default function HealthScorePage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get("/health-score")
      .then((res) => setData(res.data))
      .catch((err) => setError(getErrorMessage(err, "Failed to compute health score.")))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingState message="Calculating financial health score..." />;
  if (error) return <ErrorBanner message={error} />;
  if (!data) return null;

  if (!data.has_data) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-bold text-slate-900">Financial Health Score</h1>
        <EmptyState
          icon={HeartPulse}
          title="Not enough data yet"
          description={data.message}
          action={
            <Link
              to="/expenses"
              className="inline-flex items-center px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg"
            >
              Add Income & Expenses
            </Link>
          }
        />
      </div>
    );
  }

  const scoreColor =
    data.total_score >= 80
      ? "text-green-600"
      : data.total_score >= 60
      ? "text-blue-600"
      : "text-red-600";

  const ringStroke =
    data.total_score >= 80 ? "#16A34A" : data.total_score >= 60 ? "#2563EB" : "#DC2626";

  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (data.total_score / 100) * circumference;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
          <HeartPulse className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-slate-900">Financial Health Score</h1>
          <p className="text-sm text-slate-500">
            Scored out of 100 across savings rate, budget adherence, spending stability, and EMI share.
          </p>
        </div>
      </div>

      {/* Circular Animated Gauge Card */}
      <div className="bg-gradient-to-r from-indigo-50/70 via-white to-emerald-50/60 dark:from-slate-900 dark:via-indigo-950/40 dark:to-emerald-950/30 border border-slate-200 rounded-2xl shadow-xs p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover-card">
        <div className="flex items-center gap-5">
          <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
            <svg className="w-24 h-24 -rotate-90" viewBox="0 0 92 92">
              <circle cx="46" cy="46" r={radius} fill="none" stroke="#e2e8f0" strokeWidth="8" />
              <motion.circle
                cx="46"
                cy="46"
                r={radius}
                fill="none"
                stroke={ringStroke}
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={circumference}
                initial={{ strokeDashoffset: circumference }}
                animate={{ strokeDashoffset: offset }}
                transition={{ duration: 0.38, ease: "easeOut" }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className={`text-2xl font-bold leading-none ${scoreColor}`}>
                <AnimatedNumber value={data.total_score} />
              </span>
              <span className="text-[11px] text-slate-500 mt-0.5">/ 100</span>
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase">Overall Score</p>
            <p className="text-lg font-bold text-slate-900 mt-0.5">{data.grade}</p>
            <p className="text-sm text-slate-600 mt-0.5">{data.message}</p>
          </div>
        </div>

        <span className="inline-block px-3 py-1 text-xs font-semibold bg-blue-50 text-blue-700 rounded-md self-start sm:self-center">
          4 Pillars · 25 pts each
        </span>
      </div>

      <StaggerGrid className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {data.breakdown.map((item) => {
          const pct = Math.min(100, Math.round((item.score / item.max_score) * 100));
          const style = PILLAR_STYLES[item.pillar] || {
            icon: HeartPulse,
            bg: "bg-white",
            border: "border-t-blue-500",
            badge: "bg-blue-50 text-blue-600",
            bar: "bg-blue-600",
          };
          const Icon = style.icon;
          return (
            <StaggerItem key={item.pillar}>
              <div className={`${style.bg} border border-slate-200 border-t-4 ${style.border} rounded-xl shadow-xs p-5 space-y-2.5 hover-card h-full`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className={`w-8 h-8 rounded-lg flex items-center justify-center ${style.badge}`}>
                      <Icon className="w-4 h-4" />
                    </span>
                    <h2 className="text-base font-semibold text-slate-900">{item.pillar}</h2>
                  </div>
                  <span className="text-sm font-bold text-slate-900">
                    {item.score} / {item.max_score}
                  </span>
                </div>
                <AnimatedProgressBar percent={pct} barClass={style.bar} />
                <p className="text-sm font-medium text-slate-800">{item.metric}</p>
                <p className="text-xs text-slate-500">{item.formula}</p>
              </div>
            </StaggerItem>
          );
        })}
      </StaggerGrid>

      <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-5">
        <div className="flex items-center gap-2 mb-3">
          <span className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
            <Lightbulb className="w-3.5 h-3.5" />
          </span>
          <h2 className="text-base font-semibold text-slate-900">How to Improve Your Score</h2>
        </div>
        <ul className="space-y-2 text-sm text-slate-700 list-disc list-inside">
          {data.tips.map((tip, idx) => (
            <li key={idx}>{tip}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
