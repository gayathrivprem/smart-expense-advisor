import { motion } from "framer-motion";
import { AlertCircle, CheckCircle2, Inbox } from "lucide-react";

export function LoadingState({ message = "Loading data..." }) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="bg-white border border-slate-200 rounded-xl shadow-xs p-5 space-y-3">
            <div className="h-3 w-24 rounded skeleton-line" />
            <div className="h-7 w-32 rounded skeleton-line" />
          </div>
        ))}
      </div>
      <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-6 space-y-3">
        <div className="flex items-center gap-3 pb-2 border-b border-slate-100">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-blue-600" />
          <p className="text-sm font-medium text-slate-600">{message}</p>
        </div>
        {[1, 2, 3].map((row) => (
          <div key={row} className="h-4 w-full rounded skeleton-line" />
        ))}
      </div>
    </div>
  );
}

export function EmptyState({ title = "Nothing here yet", description, action, icon: Icon = Inbox }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24 }}
      className="bg-white border border-slate-200 rounded-xl shadow-xs p-10 text-center"
    >
      <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-3">
        <Icon className="w-6 h-6" />
      </div>
      <h3 className="text-base font-semibold text-slate-900">{title}</h3>
      {description && <p className="text-sm text-slate-600 mt-1 max-w-md mx-auto">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </motion.div>
  );
}

export function ErrorBanner({ message, onDismiss }) {
  if (!message) return null;
  return (
    <motion.div
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
      className="bg-red-50 border border-red-200 text-red-800 rounded-xl px-4 py-3 text-sm flex items-start justify-between gap-3"
    >
      <div className="flex items-start gap-2">
        <AlertCircle className="w-4 h-4 text-red-600 mt-0.5 shrink-0" />
        <span>{message}</span>
      </div>
      {onDismiss && (
        <button onClick={onDismiss} className="text-xs font-medium text-red-700 hover:underline">
          Dismiss
        </button>
      )}
    </motion.div>
  );
}

export function SuccessBanner({ message, onDismiss }) {
  if (!message) return null;
  return (
    <motion.div
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
      className="bg-slate-50 border border-blue-200 text-slate-800 rounded-xl px-4 py-3 text-sm flex items-start justify-between gap-3"
    >
      <div className="flex items-start gap-2">
        <CheckCircle2 className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
        <span>{message}</span>
      </div>
      {onDismiss && (
        <button onClick={onDismiss} className="text-xs font-medium text-slate-600 hover:underline">
          Dismiss
        </button>
      )}
    </motion.div>
  );
}
