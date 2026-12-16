import { useEffect, useState } from "react";
import { Users } from "lucide-react";
import api from "../api/client";
import { useToast } from "../context/ToastContext";
import { formatDate, getErrorMessage } from "../utils/format";
import ConfirmDialog from "../components/ConfirmDialog";
import { EmptyState, ErrorBanner, LoadingState } from "../components/StateViews";

export default function AdminUsersPage() {
  const { showToast } = useToast();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState(false);
  const [targetUser, setTargetUser] = useState(null);
  const [error, setError] = useState("");

  const loadUsers = async () => {
    setLoading(true);
    try {
      const res = await api.get("/admin/users");
      setUsers(res.data);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load users."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const confirmToggleStatus = async () => {
    if (!targetUser) return;
    setError("");
    setToggling(true);
    try {
      const nextStatus = !targetUser.is_active;
      await api.patch(`/admin/users/${targetUser.id}/status`, { is_active: nextStatus });
      showToast(
        `${targetUser.name} has been ${nextStatus ? "activated" : "deactivated"}.`,
        "info"
      );
      setTargetUser(null);
      await loadUsers();
    } catch (err) {
      setError(getErrorMessage(err, "Could not update user status."));
    } finally {
      setToggling(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
          <Users className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-slate-900">Manage Users</h1>
          <p className="text-sm text-slate-500">
            Activate or deactivate registered user accounts. Individual transaction data is hidden for privacy.
          </p>
        </div>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError("")} />

      {loading ? (
        <LoadingState message="Loading users..." />
      ) : users.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No registered users yet"
          description="Registered users will appear here."
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Joined</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {users.map((u) => (
                  <tr key={u.id} className="table-row-hover">
                    <td className="px-4 py-3 font-medium text-slate-900">{u.name}</td>
                    <td className="px-4 py-3 text-slate-600">{u.email}</td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {formatDate(u.created_at)}
                    </td>
                    <td className="px-4 py-3">
                      {u.is_active ? (
                        <span className="px-2.5 py-0.5 text-xs font-medium bg-green-100 text-green-700 rounded-md">
                          Active
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 text-xs font-medium bg-slate-200 text-slate-700 rounded-md">
                          Deactivated
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => setTargetUser(u)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg ${
                          u.is_active
                            ? "bg-red-50 text-red-700 hover:bg-red-100 border border-red-200"
                            : "bg-blue-600 text-white hover:bg-blue-700"
                        }`}
                      >
                        {u.is_active ? "Deactivate" : "Activate"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(targetUser)}
        title={targetUser?.is_active ? "Deactivate User Account?" : "Activate User Account?"}
        message={
          targetUser
            ? targetUser.is_active
              ? `Deactivate ${targetUser.name} (${targetUser.email})? They will be blocked from signing in until reactivated.`
              : `Activate ${targetUser.name} (${targetUser.email}) so they can sign in again?`
            : ""
        }
        confirmLabel={targetUser?.is_active ? "Deactivate" : "Activate"}
        danger={Boolean(targetUser?.is_active)}
        loading={toggling}
        onConfirm={confirmToggleStatus}
        onCancel={() => setTargetUser(null)}
      />
    </div>
  );
}
