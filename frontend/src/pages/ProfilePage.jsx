import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { KeyRound, SlidersHorizontal, Trash2, User, UserCircle } from "lucide-react";
import api from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { getErrorMessage } from "../utils/format";
import ConfirmDialog from "../components/ConfirmDialog";
import { ErrorBanner } from "../components/StateViews";

export default function ProfilePage() {
  const { user, updateUser, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState(user?.name || "");
  const [savingName, setSavingName] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  const [deletePassword, setDeletePassword] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [error, setError] = useState("");

  const handleUpdateName = async (e) => {
    e.preventDefault();
    setError("");
    setSavingName(true);
    try {
      const res = await api.put("/auth/profile", { name: name.trim() });
      updateUser(res.data);
      showToast("Profile name updated.", "success");
    } catch (err) {
      setError(getErrorMessage(err, "Could not update name."));
    } finally {
      setSavingName(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setError("");
    if (newPassword.length < 6) {
      setError("New password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("New password and confirmation do not match.");
      return;
    }
    setSavingPassword(true);
    try {
      await api.put("/auth/password", {
        current_password: currentPassword,
        new_password: newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      showToast("Password changed successfully.", "success");
    } catch (err) {
      setError(getErrorMessage(err, "Could not change password."));
    } finally {
      setSavingPassword(false);
    }
  };

  const handleDeleteRequest = (e) => {
    e.preventDefault();
    if (!deletePassword) {
      setError("Please enter your password to confirm account deletion.");
      return;
    }
    setError("");
    setConfirmOpen(true);
  };

  const executeDeleteAccount = async () => {
    setDeleting(true);
    try {
      await api.delete("/auth/account", { data: { password: deletePassword } });
      showToast("Your account has been permanently deleted.", "info");
      logout();
      navigate("/login");
    } catch (err) {
      setError(getErrorMessage(err, "Could not delete account."));
      setConfirmOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <UserCircle className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Profile Settings</h1>
            <p className="text-sm text-slate-500">
              Edit your name, update your password, or permanently delete your account.
            </p>
          </div>
        </div>
        <Link
          to="/settings"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-semibold rounded-lg shadow-xs self-start"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-blue-600" />
          <span>Mode &amp; Effects Settings</span>
        </Link>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError("")} />

      <form
        onSubmit={handleUpdateName}
        className="bg-white border border-slate-200 rounded-xl shadow-xs p-5 space-y-4"
      >
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
            <User className="w-4 h-4" />
          </span>
          <h2 className="text-base font-semibold text-slate-900">Personal Details</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
            <input
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
            <input
              type="email"
              disabled
              value={user?.email || ""}
              className="w-full px-3 py-2 border border-slate-200 bg-slate-50 text-slate-500 rounded-lg text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={savingName}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold rounded-lg shadow-xs"
        >
          {savingName ? "Saving..." : "Save Name"}
        </button>
      </form>

      <form
        onSubmit={handleChangePassword}
        className="bg-white border border-slate-200 rounded-xl shadow-xs p-5 space-y-4"
      >
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
            <KeyRound className="w-4 h-4" />
          </span>
          <h2 className="text-base font-semibold text-slate-900">Change Password</h2>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Current Password
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                New Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Confirm New Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={savingPassword}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold rounded-lg shadow-xs"
        >
          {savingPassword ? "Updating..." : "Update Password"}
        </button>
      </form>

      <form
        onSubmit={handleDeleteRequest}
        className="bg-white border border-red-200 rounded-xl shadow-xs p-5 space-y-4"
      >
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-red-50 text-red-600 flex items-center justify-center">
            <Trash2 className="w-4 h-4" />
          </span>
          <h2 className="text-base font-semibold text-red-700">Delete Account</h2>
        </div>
        <p className="text-xs text-slate-600">
          Deleting your account permanently removes your profile, incomes, expenses, budgets, goals, and recurring items. This cannot be undone.
        </p>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Confirm Password to Delete
          </label>
          <input
            type="password"
            required
            value={deletePassword}
            onChange={(e) => setDeletePassword(e.target.value)}
            placeholder="Enter your password"
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-600"
          />
        </div>

        <button
          type="submit"
          className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-sm font-semibold rounded-lg shadow-xs"
        >
          Delete My Account
        </button>
      </form>

      <ConfirmDialog
        open={confirmOpen}
        title="Permanently Delete Your Account?"
        message="All your financial data, budgets, goals, and transaction history will be erased permanently. This action cannot be undone."
        confirmLabel="Yes, Delete Account"
        loading={deleting}
        onConfirm={executeDeleteAccount}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
