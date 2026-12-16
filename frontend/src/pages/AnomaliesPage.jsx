import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import api from "../api/client";
import { useToast } from "../context/ToastContext";
import { formatDate, formatINR, getErrorMessage } from "../utils/format";
import { StaggerGrid, StaggerItem } from "../components/MotionPrimitives";
import { EmptyState, ErrorBanner, LoadingState } from "../components/StateViews";

export default function AnomaliesPage() {
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reviewingId, setReviewingId] = useState(null);

  const loadAnomalies = async () => {
    setLoading(true);
    try {
      const res = await api.get("/anomalies");
      setData(res.data);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to run anomaly detection."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnomalies();
  }, []);

  const handleMarkReviewed = async (expenseId) => {
    setError("");
    setReviewingId(expenseId);
    try {
      await api.patch(`/expenses/${expenseId}/review`);
      showToast("Transaction marked as reviewed.", "success");
      window.dispatchEvent(new Event("expense-updated"));
      await loadAnomalies();
    } catch (err) {
      setError(getErrorMessage(err, "Could not mark transaction as reviewed."));
    } finally {
      setReviewingId(null);
    }
  };

  if (loading) return <LoadingState message="Scanning transactions with Isolation Forest..." />;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
          <AlertTriangle className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-slate-900">Unusual Spending</h1>
          <p className="text-sm text-slate-500">
            Abnormal transactions detected using scikit-learn Isolation Forest.
          </p>
        </div>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError("")} />

      {data && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            data.insufficient_data
              ? "bg-red-50 border-red-200 text-red-900"
              : "bg-white border-slate-200 shadow-xs text-slate-700"
          }`}
        >
          {data.message}
        </div>
      )}

      {data && !data.insufficient_data && data.anomalies.length === 0 && (
        <EmptyState
          icon={CheckCircle2}
          title="No unusual spending detected"
          description="Your recent transactions are consistent with your historical spending habits."
          action={
            <Link
              to="/dashboard"
              className="inline-flex items-center px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg"
            >
              Back to Dashboard
            </Link>
          }
        />
      )}

      {data && data.anomalies.length > 0 && (
        <StaggerGrid className="space-y-3">
          {data.anomalies.map((item) => (
            <StaggerItem key={item.expense_id}>
              <div
                className={`bg-white border rounded-xl shadow-xs p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 hover-card ${
                  item.is_reviewed ? "border-slate-200 opacity-80" : "border-red-200"
                }`}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {item.is_reviewed ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium bg-slate-100 text-slate-600 rounded-md">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Reviewed
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium bg-red-100 text-red-700 rounded-md">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Flagged
                      </span>
                    )}
                    <span className="text-xs text-slate-500">{formatDate(item.date)}</span>
                    <span className="px-2 py-0.5 text-xs font-medium bg-slate-100 text-slate-800 rounded-md">
                      {item.category_name}
                    </span>
                  </div>
                  <p className="text-base font-semibold text-slate-900">
                    {item.description} — {formatINR(item.amount)}
                  </p>
                  <p className="text-sm text-slate-600">{item.reason}</p>
                </div>

                <div className="shrink-0">
                  {item.is_reviewed ? (
                    <span className="text-xs font-medium text-slate-500">Marked Reviewed</span>
                  ) : (
                    <button
                      onClick={() => handleMarkReviewed(item.expense_id)}
                      disabled={reviewingId === item.expense_id}
                      className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold rounded-lg shadow-xs"
                    >
                      {reviewingId === item.expense_id ? "Saving..." : "Mark as Reviewed"}
                    </button>
                  )}
                </div>
              </div>
            </StaggerItem>
          ))}
        </StaggerGrid>
      )}
    </div>
  );
}
