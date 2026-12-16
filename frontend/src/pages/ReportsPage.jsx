import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Download, FileSpreadsheet, FileText } from "lucide-react";
import api from "../api/client";
import { useToast } from "../context/ToastContext";
import { formatINR, getErrorMessage } from "../utils/format";
import { MagneticButton } from "../components/CursorEffects";
import { EmptyState, ErrorBanner, LoadingState } from "../components/StateViews";

export default function ReportsPage() {
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [selectedMonth, setSelectedMonth] = useState("");
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState("");
  const [error, setError] = useState("");

  const loadSummary = async (month = selectedMonth) => {
    setLoading(true);
    try {
      const params = month ? { month } : {};
      const res = await api.get("/reports/summary", { params });
      setData(res.data);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load report summary."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSummary("");
  }, []);

  const handleMonthChange = (val) => {
    setSelectedMonth(val);
    loadSummary(val);
  };

  const handleDownload = async (type) => {
    setError("");
    setDownloading(type);
    try {
      const params = selectedMonth ? { month: selectedMonth } : {};
      const res = await api.get(`/reports/${type}`, {
        params,
        responseType: "blob",
      });
      const blob = new Blob([res.data], {
        type: type === "pdf" ? "application/pdf" : "text/csv",
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download =
        type === "pdf"
          ? `financial_report_${selectedMonth || "all"}.pdf`
          : `expense_report_${selectedMonth || "all"}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      showToast(`${type.toUpperCase()} report downloaded.`, "success");
    } catch (err) {
      setError(getErrorMessage(err, `Failed to download ${type.toUpperCase()} report.`));
    } finally {
      setDownloading("");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Reports</h1>
            <p className="text-sm text-slate-500">Monthly financial summary, CSV export, and PDF download</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedMonth}
            onChange={(e) => handleMonthChange(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="">All Months</option>
            {data?.monthly_summaries?.map((m) => (
              <option key={m.ym} value={m.ym}>
                {m.month}
              </option>
            ))}
          </select>

          <MagneticButton
            onClick={() => handleDownload("csv")}
            disabled={downloading === "csv"}
            spotlightColor="rgba(37, 99, 235, 0.14)"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-sm font-medium rounded-lg shadow-xs"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>{downloading === "csv" ? "Exporting..." : "Export CSV"}</span>
          </MagneticButton>

          <MagneticButton
            onClick={() => handleDownload("pdf")}
            disabled={downloading === "pdf"}
            spotlightColor="rgba(191, 219, 254, 0.35)"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-lg shadow-xs"
          >
            <Download className="w-4 h-4" />
            <span>{downloading === "pdf" ? "Generating..." : "Download PDF"}</span>
          </MagneticButton>
        </div>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError("")} />

      {loading ? (
        <LoadingState message="Building financial report..." />
      ) : !data || data.monthly_summaries.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No report data yet"
          description="Add income or expense records to view monthly summaries and export reports."
          action={
            <Link
              to="/expenses"
              className="inline-flex items-center px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg"
            >
              Add Transactions
            </Link>
          }
        />
      ) : (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">Monthly Summary</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                  <tr>
                    <th className="px-4 py-3">Month</th>
                    <th className="px-4 py-3 text-right">Income</th>
                    <th className="px-4 py-3 text-right">Expenses</th>
                    <th className="px-4 py-3 text-right">Savings</th>
                    <th className="px-4 py-3 text-right">Savings %</th>
                    <th className="px-4 py-3">Top Category</th>
                    <th className="px-4 py-3 text-right">Transactions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {data.monthly_summaries.map((row) => (
                    <tr key={row.ym} className="table-row-hover">
                      <td className="px-4 py-3 font-medium text-slate-900">{row.month}</td>
                      <td className="px-4 py-3 text-right text-green-600 font-medium">
                        {formatINR(row.income)}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-900">
                        {formatINR(row.expense)}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-semibold ${
                          row.savings >= 0 ? "text-green-600" : "text-red-600"
                        }`}
                      >
                        {formatINR(row.savings)}
                      </td>
                      <td
                        className={`px-4 py-3 text-right ${
                          row.savings_percent > 0 ? "text-green-600" : "text-slate-600"
                        }`}
                      >
                        {row.savings_percent}%
                      </td>
                      <td className="px-4 py-3 text-slate-700">{row.top_category}</td>
                      <td className="px-4 py-3 text-right text-slate-600">
                        {row.transaction_count}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                Category Breakdown {selectedMonth ? `(${selectedMonth})` : "(All Months)"}
              </h2>
            </div>
            {data.category_summary.length === 0 ? (
              <div className="p-6 text-sm text-slate-500">No expenses in this period.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                    <tr>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3 text-right">Total Spent</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {data.category_summary.map((c) => (
                      <tr key={c.category} className="table-row-hover">
                        <td className="px-4 py-3 font-medium text-slate-900">{c.category}</td>
                        <td className="px-4 py-3 text-right font-semibold text-slate-900">
                          {formatINR(c.total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
