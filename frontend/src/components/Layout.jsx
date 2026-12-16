import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  BarChart3,
  Bell,
  Camera,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  GitCompareArrows,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  PieChart,
  Plus,
  Receipt,
  Repeat,
  Sliders,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Target,
  TrendingUp,
  Upload,
  UserCircle,
  Wallet,
  WifiOff,
  X,
} from "lucide-react";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { useToast } from "../context/ToastContext";
import { getQueuedExpenses, syncQueuedExpenses } from "../utils/offlineStore";
import { usePwaInstall } from "./InstallAppCard";
import { MagneticButton } from "./CursorEffects";
import { PageTransition } from "./MotionPrimitives";
import QuickAddExpenseModal from "./QuickAddExpenseModal";

const navItems = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard, color: "text-blue-600" },
  { to: "/income", label: "Income", icon: Wallet, color: "text-emerald-600" },
  { to: "/expenses", label: "Expenses", icon: Receipt, color: "text-rose-600" },
  { to: "/recurring", label: "Recurring", icon: Repeat, color: "text-indigo-600" },
  { to: "/smart-entry", label: "Smart Entry", icon: Sparkles, color: "text-violet-600" },
  { to: "/import-csv", label: "Import CSV", icon: Upload, color: "text-cyan-600" },
  { to: "/scan-receipt", label: "Receipt Scan", icon: Camera, color: "text-amber-600" },
  { to: "/prediction", label: "Prediction", icon: TrendingUp, color: "text-blue-600" },
  { to: "/anomalies", label: "Unusual Spending", icon: AlertTriangle, color: "text-orange-600" },
  { to: "/budget", label: "Budget", icon: PieChart, color: "text-teal-600" },
  { to: "/goals", label: "Savings Goals", icon: Target, color: "text-emerald-600" },
  { to: "/health-score", label: "Health Score", icon: HeartPulse, color: "text-pink-600" },
  { to: "/simulator", label: "What-If Simulator", icon: Sliders, color: "text-indigo-600" },
  { to: "/advisor", label: "Advisor Chat", icon: MessageSquare, color: "text-sky-600" },
  { to: "/notifications", label: "Notifications", icon: Bell, color: "text-amber-600" },
  { to: "/reports", label: "Reports", icon: FileText, color: "text-slate-600" },
  { to: "/compare", label: "Compare Months", icon: GitCompareArrows, color: "text-violet-600" },
  { to: "/settings", label: "Mode Settings", icon: SlidersHorizontal, color: "text-sky-600" },
  { to: "/profile", label: "Profile", icon: UserCircle, color: "text-slate-600" },
];

const PAGE_BACKGROUNDS = {};

export default function Layout() {
  const { user, logout } = useAuth();
  const { isDark, toggleTheme, sidebarCompact: collapsed, setSidebarCompact: setCollapsed } = useTheme();
  const { showToast } = useToast();
  const { installed, canPrompt, promptInstall } = usePwaInstall();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [alertCount, setAlertCount] = useState(0);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [queuedCount, setQueuedCount] = useState(0);

  const loadAlertsCount = () => {
    api
      .get("/notifications")
      .then((res) => setAlertCount(res.data.count || 0))
      .catch(() => {});
  };

  const refreshQueueCount = () => {
    getQueuedExpenses()
      .then((items) => setQueuedCount(items.length))
      .catch(() => {});
  };

  useEffect(() => {
    loadAlertsCount();
    refreshQueueCount();
    const onUpdated = () => loadAlertsCount();
    const onQueueChanged = () => refreshQueueCount();
    const onOnline = async () => {
      setIsOnline(true);
      const res = await syncQueuedExpenses(api);
      if (res.synced > 0) {
        showToast(`Back online — synced ${res.synced} queued expense(s)!`, "success");
      }
      refreshQueueCount();
    };
    const onOffline = () => setIsOnline(false);

    window.addEventListener("expense-updated", onUpdated);
    window.addEventListener("offline-queue-changed", onQueueChanged);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("expense-updated", onUpdated);
      window.removeEventListener("offline-queue-changed", onQueueChanged);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [location.pathname, showToast]);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const renderSidebar = (isMobile = false) => {
    const isCompact = !isMobile && collapsed;
    return (
      <div className="flex flex-col h-full bg-white dark:bg-[#0b1120] border-r border-slate-200">
        <div
          className={`px-4 py-4 border-b border-slate-200 flex items-center ${
            isCompact ? "justify-center" : "justify-between"
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <BarChart3 className="w-4 h-4" />
            </div>
            {!isCompact && (
              <div className="truncate">
                <p className="text-sm font-bold text-slate-900 leading-tight truncate">
                  Expense Advisor
                </p>
                <p className="text-xs text-slate-500">AI Smart Tracker</p>
              </div>
            )}
          </div>

          {isMobile ? (
            <button
              onClick={() => setMobileOpen(false)}
              className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
              aria-label="Close navigation"
            >
              <X className="w-5 h-5" />
            </button>
          ) : (
            !isCompact && (
              <button
                onClick={() => setCollapsed(true)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
                title="Collapse sidebar"
                aria-label="Collapse sidebar"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            )
          )}
        </div>

        {isCompact && (
          <div className="px-2 pt-3 flex justify-center">
            <button
              onClick={() => setCollapsed(false)}
              className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
              title="Expand sidebar"
              aria-label="Expand sidebar"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        <nav className="flex-1 px-2.5 py-3 space-y-1 overflow-y-auto">
          {navItems.map(({ to, label, icon: Icon, color }) => (
            <NavLink
              key={to}
              to={to}
              title={isCompact ? label : undefined}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `relative flex items-center ${
                  isCompact ? "justify-center px-2" : "gap-3 px-3"
                } py-2.5 rounded-lg text-sm font-medium transition-all ${
                  isActive
                    ? "bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/70 dark:to-indigo-950/70 text-indigo-700 dark:text-blue-300 shadow-xs"
                    : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && !isCompact && (
                    <span className="absolute left-0 top-1.5 bottom-1.5 w-1 bg-gradient-to-b from-blue-600 to-indigo-600 rounded-r-full" />
                  )}
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-indigo-600" : color}`} />
                  {!isCompact && <span className="flex-1 truncate">{label}</span>}
                  {to === "/notifications" && alertCount > 0 && (
                    <span
                      className={`inline-flex items-center justify-center font-semibold bg-blue-600 text-white rounded-full ${
                        isCompact
                          ? "absolute top-1.5 right-2 w-2 h-2"
                          : "gap-1 px-1.5 py-0.5 text-[11px]"
                      }`}
                    >
                      {!isCompact && (
                        <>
                          <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                          {alertCount}
                        </>
                      )}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-slate-200 space-y-2">
          {!installed && canPrompt && !isCompact && (
            <button
              type="button"
              onClick={promptInstall}
              className="w-full min-h-[44px] flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>Install App</span>
            </button>
          )}
          {!isCompact && (
            <div className="px-1">
              <p className="text-sm font-semibold text-slate-900 truncate">{user?.name}</p>
              <p className="text-xs text-slate-500 truncate">{user?.email}</p>
            </div>
          )}
          <div className={`flex gap-1.5 ${isCompact ? "flex-col" : ""}`}>
            <button
              type="button"
              onClick={toggleTheme}
              title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
              aria-label={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
              className="min-h-[44px] flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
            >
              {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-600" />}
              {!isCompact && <span>{isDark ? "Light" : "Dark"}</span>}
            </button>
            <button
              onClick={handleLogout}
              title={isCompact ? "Logout" : undefined}
              className="min-h-[44px] flex-1 flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              {!isCompact && <span>Logout</span>}
            </button>
          </div>
        </div>
      </div>
    );
  };

  const pageBg = PAGE_BACKGROUNDS[location.pathname] || "bg-transparent";

  return (
    <div className={`min-h-screen flex relative z-10 transition-colors duration-300 ${pageBg}`}>
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-0 h-screen relative z-10 transition-all duration-200 ${
          collapsed ? "w-20" : "w-64"
        }`}
      >
        {renderSidebar(false)}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-40 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 bg-slate-900/35"
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              initial={{ x: -260 }}
              animate={{ x: 0 }}
              exit={{ x: -260 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              className="relative z-50 w-64 max-w-[80vw] h-full"
            >
              {renderSidebar(true)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 relative z-10">
        <header className="lg:hidden bg-white/95 backdrop-blur-sm border-b border-slate-200 px-3 py-2 flex items-center justify-between sticky top-0 z-30">
          <button
            onClick={() => setMobileOpen(true)}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100"
            aria-label="Open navigation"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="text-sm font-bold text-slate-900 truncate">Expense Advisor</span>
          <div className="flex items-center gap-1">
            {!installed && canPrompt && (
              <button
                type="button"
                onClick={promptInstall}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-blue-600 hover:bg-blue-50"
                aria-label="Install App"
                title="Install App"
              >
                <Download className="w-5 h-5" />
              </button>
            )}
            <NavLink
              to="/notifications"
              className="relative min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100"
              aria-label="Notifications"
            >
              <Bell className="w-5 h-5" />
              {alertCount > 0 && (
                <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-blue-600" />
              )}
            </NavLink>
          </div>
        </header>

        {(!isOnline || queuedCount > 0) && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2 text-xs font-medium flex items-center justify-center gap-2">
            <WifiOff className="w-3.5 h-3.5 shrink-0" />
            <span>
              {!isOnline
                ? `Offline mode — showing last loaded data.${
                    queuedCount > 0 ? ` ${queuedCount} expense(s) queued to sync.` : ""
                  }`
                : `${queuedCount} offline expense(s) pending sync...`}
            </span>
          </div>
        )}

        <main className="flex-1 p-3 sm:p-6 lg:p-8 pb-28 lg:pb-24 max-w-6xl w-full mx-auto">
          <PageTransition key={location.pathname}>
            <Outlet />
          </PageTransition>
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (Phones & Small Tablets) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 px-1 pb-[env(safe-area-inset-bottom)] grid grid-cols-5"
      >
        {[
          { to: "/dashboard", label: "Home", icon: LayoutDashboard },
          { to: "/expenses", label: "Expenses", icon: Receipt },
          { to: "/smart-entry", label: "Smart", icon: Sparkles },
          { to: "/notifications", label: "Alerts", icon: Bell, badge: alertCount },
        ].map(({ to, label, icon: Icon, badge }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `relative min-h-[52px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                isActive ? "text-blue-600" : "text-slate-600"
              }`
            }
          >
            <Icon className="w-4 h-4" />
            <span>{label}</span>
            {badge > 0 && (
              <span className="absolute top-1.5 right-3.5 w-2 h-2 rounded-full bg-blue-600" />
            )}
          </NavLink>
        ))}
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="min-h-[52px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-slate-600"
        >
          <Menu className="w-4 h-4" />
          <span>More</span>
        </button>
      </nav>

      {/* Floating Quick Add Expense Button */}
      <MagneticButton
        onClick={() => setQuickAddOpen(true)}
        spotlightColor="rgba(191, 219, 254, 0.4)"
        className="fixed bottom-20 right-4 lg:bottom-6 lg:right-6 z-30 min-h-[48px] min-w-[48px] inline-flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-sm font-semibold rounded-full shadow-lg"
        aria-label="Quick Add Expense"
      >
        <Plus className="w-4 h-4" />
        <span className="hidden sm:inline">Add Expense</span>
      </MagneticButton>

      <QuickAddExpenseModal open={quickAddOpen} onClose={() => setQuickAddOpen(false)} />
    </div>
  );
}
