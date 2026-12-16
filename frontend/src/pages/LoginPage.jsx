import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  HeartPulse,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  TrendingUp,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { useToast } from "../context/ToastContext";
import { getErrorMessage } from "../utils/format";
import { MagneticButton } from "../components/CursorEffects";
import { ErrorBanner } from "../components/StateViews";

const badges = [
  { label: "Easy Note & Voice", icon: Sparkles, cls: "bg-indigo-50 text-indigo-700 border-indigo-200 dark:border-indigo-700/50" },
  { label: "Next-Month Forecast", icon: TrendingUp, cls: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-700/50" },
  { label: "Unusual Bill Alerts", icon: AlertTriangle, cls: "bg-amber-50 text-amber-700 border-amber-200 dark:border-amber-700/50" },
  { label: "Money Health Score", icon: HeartPulse, cls: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:border-emerald-700/50" },
];

export default function LoginPage() {
  const { user, login } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to={user.role === "admin" ? "/admin/dashboard" : "/dashboard"} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      showToast("Welcome back!", "success");
      navigate("/dashboard");
    } catch (err) {
      setError(getErrorMessage(err, "Login failed."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen relative z-10 overflow-hidden bg-transparent flex flex-col">
      {/* Top Navigation */}
      <header className="relative z-10 w-full border-b border-slate-200 bg-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5 focus-visible:outline-2 focus-visible:outline-blue-600 rounded-lg">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-xs">
              <BarChart3 className="w-4 h-4" />
            </div>
            <span className="text-sm font-bold text-slate-900">Smart Expense Advisor</span>
          </Link>
          <div className="flex items-center gap-3 text-xs font-semibold">
            <button
              type="button"
              onClick={toggleTheme}
              className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700"
              title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
              aria-label="Toggle theme"
            >
              {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-600" />}
            </button>
            <Link
              to="/register"
              className="px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
            >
              Create Account
            </Link>
            <Link to="/admin/login" className="text-slate-600 hover:text-slate-900 hover:underline">
              Admin Login
            </Link>
          </div>
        </div>
      </header>

      {/* Centered Hero + Unified Colorful Split Card */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-8 sm:py-10">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.26, ease: "easeOut" }}
          className="text-center max-w-2xl mx-auto mb-7 space-y-3"
        >
          <h1 className="text-2xl sm:text-4xl font-bold text-slate-900 leading-tight">
            AI-Based{" "}
            <span className="bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 bg-clip-text text-transparent">
              Smart Expense Prediction
            </span>{" "}
            &amp; Financial Advisor
          </h1>
          <p className="text-sm text-slate-600">
            Track spending in ₹, plan next month&apos;s budget, spot unusual bills, and grow your savings.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {badges.map(({ label, icon: Icon, cls }) => (
              <span
                key={label}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-semibold ${cls}`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </span>
            ))}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="w-full max-w-4xl bg-white border border-slate-200 rounded-2xl shadow-md overflow-hidden grid grid-cols-1 md:grid-cols-12"
        >
          {/* Left Friendly Showcase */}
          <div className="md:col-span-5 bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-600 text-white p-7 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 text-xs font-semibold">
                <ShieldCheck className="w-3.5 h-3.5" />
                Personal Finance Helper
              </span>
              <h2 className="text-xl font-bold leading-snug">
                Everything you need to manage your monthly money
              </h2>
              <p className="text-xs text-blue-100 leading-relaxed">
                Simple, everyday tools to track daily bills, plan ahead, and build steady savings.
              </p>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="bg-white/12 backdrop-blur-xs rounded-xl px-3.5 py-2.5 border border-white/15">
                <p className="font-semibold">Quick &amp; Easy Entry</p>
                <p className="text-blue-100 mt-0.5">Type a short note, speak it aloud, snap a bill photo, or import a statement</p>
              </div>
              <div className="bg-white/12 backdrop-blur-xs rounded-xl px-3.5 py-2.5 border border-white/15">
                <p className="font-semibold">Next-Month Spending Forecast</p>
                <p className="text-blue-100 mt-0.5">See what next month may cost based on your recent spending habits</p>
              </div>
              <div className="bg-white/12 backdrop-blur-xs rounded-xl px-3.5 py-2.5 border border-white/15">
                <p className="font-semibold">Savings Goals &amp; Monthly Checkup</p>
                <p className="text-blue-100 mt-0.5">Track monthly bills, test spending changes, and check your 0–100 health score</p>
              </div>
            </div>
          </div>

          {/* Right Sign-In Form */}
          <div className="md:col-span-7 p-7 sm:p-9 flex flex-col justify-center">
            <div className="mb-5">
              <h2 className="text-xl font-bold text-slate-900">Sign In</h2>
              <p className="text-xs text-slate-500 mt-1">
                Enter your credentials to open your dashboard
              </p>
            </div>

            <ErrorBanner message={error} onDismiss={() => setError("")} />

            <form onSubmit={handleSubmit} className="space-y-4 mt-3">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>

              <MagneticButton
                type="submit"
                disabled={submitting}
                spotlightColor="rgba(191, 219, 254, 0.35)"
                className="w-full py-2.5 px-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 disabled:opacity-60 text-white text-sm font-semibold rounded-lg shadow-sm inline-flex items-center justify-center gap-2"
              >
                <span>{submitting ? "Signing in..." : "Sign In"}</span>
                {!submitting && <ArrowRight className="w-4 h-4" />}
              </MagneticButton>
            </form>

            <div className="mt-6 pt-4 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
              <span>
                New here?{" "}
                <Link to="/register" className="text-indigo-600 font-semibold hover:underline">
                  Create an account
                </Link>
              </span>
              <Link to="/admin/login" className="text-slate-600 hover:text-slate-900 hover:underline">
                Admin Login
              </Link>
            </div>
          </div>
        </motion.div>
      </main>
    </div>
  );
}
