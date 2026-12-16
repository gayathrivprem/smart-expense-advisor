import { Link, Navigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Lightbulb,
  PiggyBank,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { MagneticButton } from "../components/CursorEffects";
import { LoadingState } from "../components/StateViews";

const FEATURES = [
  {
    title: "Track expenses",
    desc: "Record daily bills in seconds by typing a short note, scanning a receipt, or uploading a statement.",
    icon: Wallet,
    iconBox: "bg-blue-50 text-blue-600",
  },
  {
    title: "Predict next month",
    desc: "See an easy-to-read estimate of next month's spending based on your recent monthly totals.",
    icon: TrendingUp,
    iconBox: "bg-indigo-50 text-indigo-600",
  },
  {
    title: "Spot unusual spending",
    desc: "Notice sudden spikes or unusually large bills early so nothing slips past your monthly plan.",
    icon: AlertTriangle,
    iconBox: "bg-amber-50 text-amber-600",
  },
  {
    title: "Get budget advice",
    desc: "Get suggested category limits, track your savings target, and ask plain questions anytime.",
    icon: Lightbulb,
    iconBox: "bg-emerald-50 text-emerald-600",
  },
];

const STEPS = [
  {
    step: "1",
    title: "Add expenses",
    desc: "Log your income and daily spending in rupees whenever you pay a bill.",
  },
  {
    step: "2",
    title: "See insights",
    desc: "Check where your money goes, what next month looks like, and any unusual bills.",
  },
  {
    step: "3",
    title: "Save more",
    desc: "Stay within comfortable limits and reach your monthly savings goals steadily.",
  },
];

const SAMPLE_CATEGORIES = [
  { name: "Rent & Bills", amount: "₹14,500", pct: 76, color: "bg-blue-600" },
  { name: "Groceries", amount: "₹11,200", pct: 58, color: "bg-emerald-600" },
  { name: "Travel & Fuel", amount: "₹6,400", pct: 34, color: "bg-indigo-500" },
  { name: "Food & Others", amount: "₹6,300", pct: 32, color: "bg-amber-500" },
];

export default function LandingPage() {
  const { user, loading } = useAuth();
  const hasToken = typeof window !== "undefined" && Boolean(localStorage.getItem("token"));

  if (loading && hasToken) {
    return (
      <div className="min-h-screen relative z-10 flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <LoadingState message="Opening your dashboard..." />
        </div>
      </div>
    );
  }

  if (user) {
    return <Navigate to={user.role === "admin" ? "/admin/dashboard" : "/dashboard"} replace />;
  }

  return (
    <div className="min-h-screen relative z-10 flex flex-col">
      {/* Top Bar */}
      <header className="w-full bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-2">
          <Link
            to="/"
            className="flex items-center gap-2 min-w-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            <div className="w-9 h-9 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
              <BarChart3 className="w-5 h-5" />
            </div>
            <span className="text-sm sm:text-base font-bold text-slate-900 truncate">
              Smart Expense Advisor
            </span>
          </Link>

          <nav aria-label="Primary actions" className="flex items-center gap-2 shrink-0">
            <Link
              to="/login"
              className="min-h-[44px] inline-flex items-center justify-center px-3 sm:px-4 py-2 text-sm font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              Login
            </Link>
            <Link
              to="/register"
              className="min-h-[44px] inline-flex items-center justify-center px-3.5 sm:px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              Register
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section (kept compact on mobile so Get Started sits above the fold) */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-8 sm:pt-12 sm:pb-12">
          <div className="max-w-2xl mx-auto text-center space-y-4 sm:space-y-5">
            <h1 className="text-2xl sm:text-4xl lg:text-5xl font-bold text-slate-900 leading-tight">
              Know Where Your Money Goes Every Month
            </h1>
            <p className="text-base sm:text-lg text-slate-700 leading-relaxed">
              Track your daily spending, see what next month may cost, spot unusual bills early, and build steady savings without spreadsheets.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-1">
              <MagneticButton className="inline-flex">
                <Link
                  to="/register"
                  className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 px-7 py-3 bg-blue-600 hover:bg-blue-700 text-white text-base font-semibold rounded-xl shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                >
                  <span>Get Started</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </MagneticButton>

              <Link
                to="/login"
                className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center px-7 py-3 bg-white border border-slate-300 hover:bg-slate-50 text-slate-900 text-base font-semibold rounded-xl shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
              >
                Login
              </Link>
            </div>
          </div>
        </section>

        {/* Four Feature Cards */}
        <section
          aria-labelledby="features-heading"
          className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8"
        >
          <h2 id="features-heading" className="text-xl sm:text-2xl font-bold text-slate-900 text-center mb-6">
            Everything in One Calm Place
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {FEATURES.map(({ title, desc, icon: Icon, iconBox }) => (
              <div
                key={title}
                className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3"
              >
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${iconBox}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900">{title}</h3>
                <p className="text-sm text-slate-700 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* How It Works (3 Steps) */}
        <section
          aria-labelledby="how-heading"
          className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8"
        >
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-7 shadow-xs">
            <h2 id="how-heading" className="text-xl sm:text-2xl font-bold text-slate-900 text-center mb-6">
              How It Works
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {STEPS.map(({ step, title, desc }) => (
                <div key={step} className="flex items-start gap-3.5">
                  <div className="w-9 h-9 rounded-full bg-blue-600 text-white text-sm font-bold flex items-center justify-center shrink-0">
                    {step}
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">{title}</h3>
                    <p className="text-sm text-slate-700 mt-1 leading-relaxed">{desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Dashboard Preview (Clearly Labelled Sample Figures) */}
        <section
          aria-labelledby="preview-heading"
          className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10"
        >
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5 sm:p-7 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-4">
              <div>
                <h2 id="preview-heading" className="text-lg sm:text-xl font-bold text-slate-900">
                  Preview of Your Monthly Dashboard
                </h2>
                <p className="text-sm text-slate-600 mt-0.5">
                  A quick look at how your numbers and spending bars are organized once you sign in.
                </p>
              </div>
              <span className="inline-flex items-center self-start sm:self-center px-3 py-1 rounded-full bg-slate-100 border border-slate-300 text-xs font-semibold text-slate-800">
                Sample Figures (Demo Preview)
              </span>
            </div>

            {/* Sample KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <p className="text-xs font-semibold text-slate-600">Sample Monthly Income</p>
                <p className="text-2xl font-bold text-slate-900 mt-1">₹65,000</p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <p className="text-xs font-semibold text-slate-600">Sample Spent This Month</p>
                <p className="text-2xl font-bold text-slate-900 mt-1">₹38,400</p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <p className="text-xs font-semibold text-slate-600">Sample Saved</p>
                <p className="text-2xl font-bold text-emerald-600 mt-1">₹26,600</p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <p className="text-xs font-semibold text-slate-600">Sample Next Month Estimate</p>
                <p className="text-2xl font-bold text-blue-600 mt-1">₹39,800</p>
              </div>
            </div>

            {/* Sample Category Breakdown + Savings Reminder */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-1">
              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3.5">
                <p className="text-sm font-bold text-slate-900">Sample Spending by Category</p>
                <div className="space-y-3">
                  {SAMPLE_CATEGORIES.map((item) => (
                    <div key={item.name} className="space-y-1">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium text-slate-800">{item.name}</span>
                        <span className="font-semibold text-slate-900">{item.amount}</span>
                      </div>
                      <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${item.color}`}
                          style={{ width: `${item.pct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-emerald-600">
                    <PiggyBank className="w-5 h-5" />
                    <p className="text-sm font-bold text-slate-900">Sample Budget Check</p>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">
                    With sample spending at <strong>₹38,400</strong> out of <strong>₹65,000</strong> income, you keep <strong>41%</strong> as monthly savings.
                  </p>
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700">
                    Reminder example: Your Food budget is at 80% — slowing down small orders helps save ₹2,000 more.
                  </div>
                </div>

                <Link
                  to="/register"
                  className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                >
                  <span>Create Your Free Account</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer with small Admin Login link */}
      <footer className="bg-white border-t border-slate-200 py-5 px-4 sm:px-6 mt-4">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-sm text-slate-600">
          <p className="text-center sm:text-left">
            Smart Expense Advisor — Simple personal expense tracking and monthly budgeting.
          </p>
          <div className="flex items-center gap-4 text-xs">
            <Link
              to="/login"
              className="text-slate-700 hover:text-slate-900 hover:underline focus-visible:outline-2 focus-visible:outline-blue-600 rounded"
            >
              User Login
            </Link>
            <Link
              to="/register"
              className="text-slate-700 hover:text-slate-900 hover:underline focus-visible:outline-2 focus-visible:outline-blue-600 rounded"
            >
              Register
            </Link>
            <Link
              to="/admin/login"
              className="text-slate-500 hover:text-slate-800 hover:underline focus-visible:outline-2 focus-visible:outline-blue-600 rounded"
            >
              Admin Login
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
