import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, AlertTriangle, Bell, CheckCircle2, Info } from "lucide-react";
import api from "../api/client";
import { getErrorMessage } from "../utils/format";
import { StaggerGrid, StaggerItem } from "../components/MotionPrimitives";
import { EmptyState, ErrorBanner, LoadingState } from "../components/StateViews";
import PushNotificationsCard from "../components/PushNotificationsCard";

export default function NotificationsPage() {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get("/notifications")
      .then((res) => setAlerts(res.data.alerts))
      .catch((err) => setError(getErrorMessage(err, "Failed to load notifications.")))
      .finally(() => setLoading(false));
  }, []);

  const styleFor = (severity) => {
    if (severity === "critical") {
      return {
        box: "border-red-200 bg-red-50/40",
        iconWrap: "bg-red-100 text-red-600",
        icon: <AlertCircle className="w-4 h-4" />,
      };
    }
    if (severity === "warning") {
      return {
        box: "border-red-200 bg-white",
        iconWrap: "bg-red-50 text-red-600",
        icon: <AlertTriangle className="w-4 h-4" />,
      };
    }
    if (severity === "positive") {
      return {
        box: "border-slate-200 bg-white",
        iconWrap: "bg-green-50 text-green-600",
        icon: <CheckCircle2 className="w-4 h-4" />,
      };
    }
    return {
      box: "border-slate-200 bg-white",
      iconWrap: "bg-blue-50 text-blue-600",
      icon: <Info className="w-4 h-4" />,
    };
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
          <Bell className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-slate-900">Notifications</h1>
          <p className="text-sm text-slate-500">
            Alerts for budgets (80% & 100%), unusual spending, upcoming dues, and goal progress.
          </p>
        </div>
      </div>

      <PushNotificationsCard compact />

      <ErrorBanner message={error} onDismiss={() => setError("")} />

      {loading ? (
        <LoadingState message="Checking alerts..." />
      ) : alerts.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="All caught up!"
          description="No budget warnings, unreviewed anomalies, or urgent dues right now."
          action={
            <Link
              to="/dashboard"
              className="inline-flex items-center px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg"
            >
              Back to Dashboard
            </Link>
          }
        />
      ) : (
        <StaggerGrid className="space-y-3">
          {alerts.map((alert) => {
            const st = styleFor(alert.severity);
            return (
              <StaggerItem key={alert.id}>
                <div
                  className={`border rounded-xl shadow-xs p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover-card ${st.box}`}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${st.iconWrap}`}
                    >
                      {st.icon}
                    </span>
                    <div>
                      <h2 className="text-sm font-semibold text-slate-900">{alert.title}</h2>
                      <p className="text-xs text-slate-600 mt-0.5">{alert.message}</p>
                    </div>
                  </div>
                  <Link
                    to={alert.link}
                    className="px-3.5 py-1.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-semibold rounded-lg self-start sm:self-center shrink-0"
                  >
                    View
                  </Link>
                </div>
              </StaggerItem>
            );
          })}
        </StaggerGrid>
      )}
    </div>
  );
}
