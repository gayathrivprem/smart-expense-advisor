import { useEffect, useState } from "react";
import { Pencil, Plus, Tags, Trash2 } from "lucide-react";
import api from "../api/client";
import { useToast } from "../context/ToastContext";
import { getErrorMessage } from "../utils/format";
import ConfirmDialog from "../components/ConfirmDialog";
import { ErrorBanner, LoadingState } from "../components/StateViews";

export default function AdminCategoriesPage() {
  const { showToast } = useToast();
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  const loadCategories = async () => {
    setLoading(true);
    try {
      const res = await api.get("/admin/categories");
      setCategories(res.data);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load categories."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCategories();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    const cleaned = name.trim();
    if (cleaned.length < 2) {
      setError("Category name must be at least 2 characters.");
      return;
    }

    setSaving(true);
    try {
      if (editingId) {
        await api.put(`/admin/categories/${editingId}`, { name: cleaned });
        showToast("Category renamed.", "success");
      } else {
        await api.post("/admin/categories", { name: cleaned });
        showToast("Category added.", "success");
      }
      setName("");
      setEditingId(null);
      await loadCategories();
    } catch (err) {
      setError(getErrorMessage(err, "Could not save category."));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setError("");
    setDeleting(true);
    try {
      await api.delete(`/admin/categories/${deleteTarget.id}`);
      showToast(`Deleted category '${deleteTarget.name}'.`, "info");
      if (editingId === deleteTarget.id) {
        setEditingId(null);
        setName("");
      }
      setDeleteTarget(null);
      await loadCategories();
    } catch (err) {
      setError(getErrorMessage(err, "Could not delete category."));
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
          <Tags className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-slate-900">Expense Categories</h1>
          <p className="text-sm text-slate-500">
            Add, rename, or remove unused expense categories across the application.
          </p>
        </div>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError("")} />

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-xl shadow-xs p-5 flex flex-col sm:flex-row gap-3 items-end"
      >
        <div className="flex-1 w-full">
          <label className="block text-xs font-medium text-slate-700 mb-1">
            {editingId ? "Rename Category" : "New Category Name"}
          </label>
          <input
            type="text"
            required
            minLength={2}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Subscriptions"
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div className="flex gap-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold rounded-lg shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>{saving ? "Saving..." : editingId ? "Update" : "Add Category"}</span>
          </button>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setName("");
              }}
              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium rounded-lg"
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      {loading ? (
        <LoadingState message="Loading categories..." />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3">Category Name</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3 text-right">Usage Count</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {categories.map((cat) => (
                <tr key={cat.id} className="table-row-hover">
                  <td className="px-4 py-3 font-medium text-slate-900">{cat.name}</td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {cat.is_default ? "Default" : "Custom"}
                  </td>
                  <td className="px-4 py-3 text-right text-slate-700">{cat.usage_count}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button
                      onClick={() => {
                        setEditingId(cat.id);
                        setName(cat.name);
                        setError("");
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50 rounded-md mr-1"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Rename
                    </button>
                    <button
                      onClick={() => setDeleteTarget(cat)}
                      disabled={cat.usage_count > 0 || cat.name.toLowerCase() === "others"}
                      title={
                        cat.usage_count > 0
                          ? "Cannot delete category with linked expenses"
                          : "Delete category"
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-40 disabled:hover:bg-transparent rounded-md"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Category?"
        message={
          deleteTarget
            ? `Delete category "${deleteTarget.name}"? Only unused non-fallback categories can be removed.`
            : ""
        }
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
