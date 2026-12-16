import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, BarChart3, Camera, Moon, PieChart, Repeat, ShieldCheck, Sun, Target } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { useToast } from "../context/ToastContext";
import { getErrorMessage } from "../utils/format";
import { MagneticButton } from "../components/CursorEffects";
import { ErrorBanner } from "../components/StateViews";

const badges = [
  { label: "Smart Budgets", icon: PieChart, cls: "bg-blue-50 text-blue-700 border-blue-200 dark:border-blue-700/50" },
  { label: "Savings Goals", icon: Target, cls: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:border-emerald-700/50" },
  { label: "Auto-Recurring", icon: Repeat, cls: "bg-violet-50 text-violet-700 border-violet-200 dark:border-violet-700/50" },
  { label: "Bill Scan & CSV", icon: Camera, cls: "bg-amber-50 text-amber-700 border-amber-200 dark:border-amber-700/50" },
];

export default function RegisterPage() {
  const { user, register } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [name, setName] = useState("");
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
    if (password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }
    setSubmitting(true);
    try {
      await register(name.trim(), email.trim(), password);
      showToast("Account created! Welcome.", "success");
      navigate("/dashboard");
    } catch (err) {
      setError(getErrorMessage(err, "Registration failed."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen relative z-10 overflow-hidden bg-transparent flex flex-col">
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
              to="/login"
              className="px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100"
            >
              Sign In
            </Link>
            <Link to="/admin/login" className="text-slate-600 hover:text-slate-900 hover:underline">
              Admin Login
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-8 sm:py-10">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.26, ease: "easeOut" }}
          className="text-center max-w-2xl mx-auto mb-7 space-y-3"
        >
          <h1 className="text-2xl sm:text-4xl font-bold text-slate-900 leading-tight">
            Start Smarter Tracking with{" "}
            <span className="bg-gradient-to-r from-emerald-600 via-blue-600 to-indigo-600 bg-clip-text text-transparent">
              Expense Advisor
            </span>
          </h1>
          <p className="text-sm text-slate-600">
            Create your private account in seconds and get clear forecasts, budgets, and monthly reports.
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
          <div className="md:col-span-5 bg-gradient-to-br from-emerald-600 via-teal-600 to-blue-600 text-white p-7 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 text-xs font-semibold">
                <ShieldCheck className="w-3.5 h-3.5" />
                100% Private Data Ownership
              </span>
              <h2 className="text-xl font-bold leading-snug">
                Your money, clear insights, zero clutter
              </h2>
              <p className="text-xs text-emerald-50 leading-relaxed">
                Every user sees only their own income, expenses, goals, and predictions.
              </p>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="bg-white/12 backdrop-blur-xs rounded-xl px-3.5 py-2.5 border border-white/15">
                <p className="font-semibold">Quick Expense Sorting</p>
                <p className="text-emerald-50 mt-0.5">Type a note, speak, import bank CSVs, or snap a bill photo</p>
              </div>
              <div className="bg-white/12 backdrop-blur-xs rounded-xl px-3.5 py-2.5 border border-white/15">
                <p className="font-semibold">Monthly PDF &amp; CSV Reports</p>
                <p className="text-emerald-50 mt-0.5">Download clean summaries &amp; compare any two months</p>
              </div>
            </div>
          </div>

          <div className="md:col-span-7 p-7 sm:p-9 flex flex-col justify-center">
            <div className="mb-5">
              <h2 className="text-xl font-bold text-slate-900">Create Account</h2>
              <p className="text-xs text-slate-500 mt-1">
                Fill in your details below to get started
              </p>
            </div>

            <ErrorBanner message={error} onDismiss={() => setError("")} />

            <form onSubmit={handleSubmit} className="space-y-4 mt-3">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Aarav Sharma"
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <MagneticButton
                type="submit"
                disabled={submitting}
                spotlightColor="rgba(191, 219, 254, 0.35)"
                className="w-full py-2.5 px-4 bg-gradient-to-r from-emerald-600 to-blue-600 hover:from-emerald-700 hover:to-blue-700 disabled:opacity-60 text-white text-sm font-semibold rounded-lg shadow-sm inline-flex items-center justify-center gap-2"
              >
                <span>{submitting ? "Creating account..." : "Register"}</span>
                {!submitting && <ArrowRight className="w-4 h-4" />}
              </MagneticButton>
            </form>

            <p className="mt-6 pt-4 border-t border-slate-200 text-xs text-slate-600 text-center">
              Already have an account?{" "}
              <Link to="/login" className="text-blue-600 font-semibold hover:underline">
                Sign in
              </Link>
            </p>
          </div>
        </motion.div>
      </main>
    </div>
  );
}
