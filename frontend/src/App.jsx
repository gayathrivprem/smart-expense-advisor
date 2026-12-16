import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { MotionConfig } from "framer-motion";
import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider, useTheme } from "./context/ThemeContext";
import { ToastProvider } from "./context/ToastContext";
import { CursorFollower } from "./components/CursorEffects";
import FloralBackground from "./components/FloralBackground";
import ProtectedRoute from "./components/ProtectedRoute";
import Layout from "./components/Layout";
import AdminLayout from "./components/AdminLayout";

import LandingPage from "./pages/LandingPage";
import LoginPage from "./pages/LoginPage";
import MonthComparePage from "./pages/MonthComparePage";
import RegisterPage from "./pages/RegisterPage";
import AdminLoginPage from "./pages/AdminLoginPage";
import DashboardPage from "./pages/DashboardPage";
import IncomePage from "./pages/IncomePage";
import ModeSettingsPage from "./pages/ModeSettingsPage";
import NotificationsPage from "./pages/NotificationsPage";
import ExpensesPage from "./pages/ExpensesPage";
import RecurringPage from "./pages/RecurringPage";
import SmartEntryPage from "./pages/SmartEntryPage";
import PredictionPage from "./pages/PredictionPage";
import ProfilePage from "./pages/ProfilePage";
import ReceiptScanPage from "./pages/ReceiptScanPage";
import AnomaliesPage from "./pages/AnomaliesPage";
import BudgetPage from "./pages/BudgetPage";
import CsvImportPage from "./pages/CsvImportPage";
import GoalsPage from "./pages/GoalsPage";
import HealthScorePage from "./pages/HealthScorePage";
import AdvisorPage from "./pages/AdvisorPage";
import ReportsPage from "./pages/ReportsPage";
import SimulatorPage from "./pages/SimulatorPage";
import AdminDashboardPage from "./pages/AdminDashboardPage";
import AdminUsersPage from "./pages/AdminUsersPage";
import AdminCategoriesPage from "./pages/AdminCategoriesPage";

function AppShell() {
  const { effects } = useTheme();
  return (
    <MotionConfig reducedMotion={effects.animations ? "user" : "always"}>
      <ToastProvider>
        <CursorFollower />
        <AuthProvider>
          <BrowserRouter>
            <FloralBackground />
            <Routes>
              {/* Public Front Page & Auth Routes */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/admin/login" element={<AdminLoginPage />} />

              {/* User Protected Routes */}
              <Route
                element={
                  <ProtectedRoute allowedRole="user">
                    <Layout />
                  </ProtectedRoute>
                }
              >
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/income" element={<IncomePage />} />
                <Route path="/expenses" element={<ExpensesPage />} />
                <Route path="/recurring" element={<RecurringPage />} />
                <Route path="/smart-entry" element={<SmartEntryPage />} />
                <Route path="/import-csv" element={<CsvImportPage />} />
                <Route path="/scan-receipt" element={<ReceiptScanPage />} />
                <Route path="/prediction" element={<PredictionPage />} />
                <Route path="/anomalies" element={<AnomaliesPage />} />
                <Route path="/budget" element={<BudgetPage />} />
                <Route path="/goals" element={<GoalsPage />} />
                <Route path="/health-score" element={<HealthScorePage />} />
                <Route path="/simulator" element={<SimulatorPage />} />
                <Route path="/advisor" element={<AdvisorPage />} />
                <Route path="/notifications" element={<NotificationsPage />} />
                <Route path="/reports" element={<ReportsPage />} />
                <Route path="/compare" element={<MonthComparePage />} />
                <Route path="/settings" element={<ModeSettingsPage />} />
                <Route path="/profile" element={<ProfilePage />} />
              </Route>

              {/* Admin Protected Routes */}
              <Route
                element={
                  <ProtectedRoute allowedRole="admin">
                    <AdminLayout />
                  </ProtectedRoute>
                }
              >
                <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
                <Route path="/admin/users" element={<AdminUsersPage />} />
                <Route path="/admin/categories" element={<AdminCategoriesPage />} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </MotionConfig>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AppShell />
    </ThemeProvider>
  );
}
