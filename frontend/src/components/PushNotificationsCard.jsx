import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bell, BellOff, BellRing, Clock, Globe, Send, Smartphone } from "lucide-react";
import api from "../api/client";
import { useToast } from "../context/ToastContext";
import { MagneticButton } from "./CursorEffects";

/**
 * Convert a URL-safe base64 VAPID public key into a Uint8Array
 * required by `pushManager.subscribe({ applicationServerKey })`.
 */
function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

/**
 * Fallback helper to encode an ArrayBuffer subscription key to base64url
 * when `subscription.toJSON().keys` is omitted by a browser.
 */
function bufferToBase64Url(buffer) {
  if (!buffer) return "";
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

const ALERT_OPTIONS = [
  {
    key: "budget_alerts",
    label: "Budget Warnings (80% & 100%)",
    desc: "Alert when any category reaches 80% or exceeds 100% of its monthly limit.",
  },
  {
    key: "unusual_alerts",
    label: "Unusual Spending Alerts",
    desc: "Alert when Isolation Forest flags an abnormal transaction.",
  },
  {
    key: "bill_due_alerts",
    label: "Bill Due Tomorrow",
    desc: "Reminder one day before a recurring rent, EMI, or utility bill is scheduled.",
  },
  {
    key: "goal_alerts",
    label: "Savings Goal Progress",
    desc: "Milestones (25%, 50%, 75%, 100%) and behind-pace goal nudges.",
  },
  {
    key: "daily_reminder",
    label: "Daily Expense Log Reminder",
    desc: "Gentle daily nudge at your chosen time to record today's expenses.",
  },
  {
    key: "monthly_summary",
    label: "Monthly Summary",
    desc: "First-of-month recap notification linking to your Monthly Reports page.",
  },
];

const TIMEZONE_OPTIONS = [
  "Asia/Kolkata",
  "UTC",
  "Asia/Dubai",
  "Asia/Singapore",
  "Europe/London",
  "America/New_York",
  "America/Los_Angeles",
];

/**
 * Web Push notification setup, per-device subscription toggle,
 * alert-type preferences, reminder schedule, and test notification trigger.
 */
export default function PushNotificationsCard({ compact = false }) {
  const { showToast } = useToast();

  const pushSupported =
    typeof window !== "undefined" &&
    "Notification" in window &&
    "serviceWorker" in navigator &&
    "PushManager" in window;

  const isIOS =
    typeof navigator !== "undefined" &&
    (/iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));

  const isStandalone =
    typeof window !== "undefined" &&
    (window.matchMedia?.("(display-mode: standalone)")?.matches ||
      window.navigator?.standalone === true);

  const [permission, setPermission] = useState(
    typeof Notification !== "undefined" ? Notification.permission : "default"
  );
  const [deviceSubscribed, setDeviceSubscribed] = useState(false);
  const [prefs, setPrefs] = useState({
    budget_alerts: true,
    unusual_alerts: true,
    bill_due_alerts: true,
    goal_alerts: true,
    daily_reminder: true,
    monthly_summary: true,
    reminder_time: "20:00",
    timezone: "Asia/Kolkata",
    subscription_count: 0,
  });
  const [loading, setLoading] = useState(!compact);
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  const [savingTime, setSavingTime] = useState(false);

  // Passively read existing subscription + preferences without prompting permission.
  useEffect(() => {
    let active = true;
    async function init() {
      try {
        if (pushSupported && navigator.serviceWorker) {
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg) {
            const existingSub = await reg.pushManager.getSubscription();
            if (active) setDeviceSubscribed(Boolean(existingSub));
          }
        }
        const res = await api.get("/push/preferences");
        if (active && res.data) {
          setPrefs(res.data);
        }
      } catch {
        // Offline or backend unavailable; keep safe defaults.
      } finally {
        if (active) setLoading(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [pushSupported]);

  const handleEnableNotifications = async () => {
    if (!pushSupported) {
      showToast(
        isIOS && !isStandalone
          ? "On iPhone, tap Share -> Add to Home Screen first to enable notifications."
          : "This browser does not support Web Push notifications.",
        "info"
      );
      return;
    }

    setBusy(true);
    try {
      // Only ask browser permission right after the user clicks "Enable Notifications".
      const permResult = await Notification.requestPermission();
      setPermission(permResult);

      if (permResult !== "granted") {
        showToast(
          "Notification permission was not granted. In-app alerts remain visible on Notifications.",
          "info"
        );
        return;
      }

      const vapidRes = await api.get("/push/vapid-public-key");
      const publicKey = vapidRes.data?.public_key;
      if (!publicKey) {
        showToast("Push server VAPID key is not configured yet.", "error");
        return;
      }

      const reg = await navigator.serviceWorker.ready;
      let subscription = await reg.pushManager.getSubscription();
      if (!subscription) {
        subscription = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        });
      }

      const jsonSub = subscription.toJSON();
      const p256dh = jsonSub.keys?.p256dh || bufferToBase64Url(subscription.getKey("p256dh"));
      const auth = jsonSub.keys?.auth || bufferToBase64Url(subscription.getKey("auth"));

      const saveRes = await api.post("/push/subscribe", {
        endpoint: subscription.endpoint,
        keys: { p256dh, auth },
        user_agent: navigator.userAgent.slice(0, 240),
      });

      setDeviceSubscribed(true);
      setPrefs((prev) => ({
        ...prev,
        subscription_count: saveRes.data?.subscription_count ?? Math.max(1, prev.subscription_count),
      }));
      showToast("Push notifications enabled on this device.", "success");
    } catch (err) {
      showToast(
        err.response?.data?.detail || err.message || "Could not enable push notifications.",
        "error"
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDisableOnDevice = async () => {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      const subscription = reg ? await reg.pushManager.getSubscription() : null;
      const endpoint = subscription?.endpoint;
      if (subscription) {
        await subscription.unsubscribe();
      }
      if (endpoint) {
        const res = await api.delete("/push/unsubscribe", { params: { endpoint } });
        setPrefs((prev) => ({
          ...prev,
          subscription_count: res.data?.subscription_count ?? 0,
        }));
      }
      setDeviceSubscribed(false);
      showToast("Push notifications disabled for this device.", "info");
    } catch (err) {
      showToast(err.response?.data?.detail || "Could not unsubscribe this device.", "error");
    } finally {
      setBusy(false);
    }
  };

  const updatePreference = async (patch) => {
    const previous = prefs;
    setPrefs((curr) => ({ ...curr, ...patch }));
    try {
      const res = await api.put("/push/preferences", patch);
      if (res.data) setPrefs(res.data);
    } catch (err) {
      setPrefs(previous);
      showToast(err.response?.data?.detail || "Failed to save notification preference.", "error");
    }
  };

  const handleScheduleSave = async (e) => {
    e.preventDefault();
    setSavingTime(true);
    try {
      const res = await api.put("/push/preferences", {
        reminder_time: prefs.reminder_time,
        timezone: prefs.timezone,
      });
      if (res.data) setPrefs(res.data);
      showToast(`Reminder schedule updated (${prefs.reminder_time} · ${prefs.timezone}).`, "success");
    } catch (err) {
      showToast(err.response?.data?.detail || "Could not save reminder schedule.", "error");
    } finally {
      setSavingTime(false);
    }
  };

  const handleSendTest = async () => {
    setTesting(true);
    try {
      const res = await api.post("/push/test");
      const sentCount = res.data?.sent || 0;
      const detail = res.data?.detail || "Test notification processed.";
      showToast(detail, sentCount > 0 ? "success" : "info");
    } catch (err) {
      showToast(err.response?.data?.detail || "Could not send test notification.", "error");
    } finally {
      setTesting(false);
    }
  };

  // Compact banner shown on the in-app Notifications page.
  if (compact) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <BellRing className="w-4 h-4" />
          </span>
          <div>
            <p className="text-sm font-semibold text-slate-900">
              {deviceSubscribed
                ? "Push Notifications Active"
                : "Get Alerts Even When App Is Closed"}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              {isIOS && !isStandalone
                ? "On iPhone, tap Share -> Add to Home Screen first to enable Push Notifications."
                : permission === "denied"
                  ? "Browser notifications are blocked — in-app alerts below still keep you updated."
                  : deviceSubscribed
                    ? "Lock-screen alerts omit rupee amounts for privacy. Customize alert types in Settings."
                    : "Enable Web Push for budget warnings, due bills, and daily reminders."}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!deviceSubscribed && permission !== "denied" && !(isIOS && !isStandalone) && (
            <button
              type="button"
              onClick={handleEnableNotifications}
              disabled={busy || !pushSupported}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold rounded-lg"
            >
              <Bell className="w-4 h-4" />
              <span>{busy ? "Enabling..." : "Enable Notifications"}</span>
            </button>
          )}
          <Link
            to="/settings"
            className="min-h-[44px] inline-flex items-center px-3.5 py-2 border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg"
          >
            Push Settings
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-5 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <BellRing className="w-4 h-4" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-slate-900">Push Notifications &amp; Reminders</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Receive background Web Push alerts without displaying sensitive ₹ amounts on lock screens.
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold self-start sm:self-center ${
            deviceSubscribed
              ? "bg-emerald-50 text-emerald-700"
              : permission === "denied"
                ? "bg-red-50 text-red-700"
                : "bg-slate-100 text-slate-700"
          }`}
        >
          {deviceSubscribed
            ? `Enabled (${prefs.subscription_count || 1} device${prefs.subscription_count > 1 ? "s" : ""})`
            : permission === "denied"
              ? "Blocked in Browser"
              : "Not Enabled"}
        </span>
      </div>

      {/* iPhone Safari prerequisite notice */}
      {isIOS && !isStandalone && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
          <Smartphone className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">iPhone / iPad Notice</p>
            <p className="mt-0.5">
              Apple requires adding this web app to your Home Screen before Web Push can work. Tap{" "}
              <strong>Share</strong> in Safari -&gt; <strong>Add to Home Screen</strong>, open it
              from the Home Screen icon, then tap <strong>Enable Notifications</strong>.
            </p>
          </div>
        </div>
      )}

      {/* Blocked permission guidance */}
      {permission === "denied" && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs">
          Notifications are currently blocked for this site in your browser settings. Allow
          notifications in your browser address bar site settings, or continue viewing alerts inside
          the <Link to="/notifications" className="underline font-semibold">Notifications</Link> page.
        </div>
      )}

      {/* Device subscription controls */}
      <div className="flex flex-wrap items-center gap-2.5">
        {!deviceSubscribed ? (
          <MagneticButton
            type="button"
            onClick={handleEnableNotifications}
            disabled={busy || !pushSupported || permission === "denied"}
            spotlightColor="rgba(191, 219, 254, 0.35)"
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold rounded-lg shadow-xs"
          >
            <Bell className="w-4 h-4" />
            <span>{busy ? "Enabling..." : "Enable Notifications"}</span>
          </MagneticButton>
        ) : (
          <button
            type="button"
            onClick={handleDisableOnDevice}
            disabled={busy}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-sm font-medium rounded-lg"
          >
            <BellOff className="w-4 h-4" />
            <span>{busy ? "Updating..." : "Disable on This Device"}</span>
          </button>
        )}

        <button
          type="button"
          onClick={handleSendTest}
          disabled={testing || !deviceSubscribed}
          className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-800 text-sm font-medium rounded-lg"
        >
          <Send className="w-4 h-4" />
          <span>{testing ? "Sending..." : "Send Test Notification"}</span>
        </button>
      </div>

      {/* Reminder time & timezone */}
      <form
        onSubmit={handleScheduleSave}
        className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-200 items-end"
      >
        <div>
          <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 mb-1">
            <Clock className="w-3.5 h-3.5 text-slate-500" />
            <span>Reminder Time</span>
          </label>
          <input
            type="time"
            required
            value={prefs.reminder_time}
            onChange={(e) => setPrefs((prev) => ({ ...prev, reminder_time: e.target.value }))}
            className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div>
          <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 mb-1">
            <Globe className="w-3.5 h-3.5 text-slate-500" />
            <span>Time Zone</span>
          </label>
          <select
            value={prefs.timezone}
            onChange={(e) => setPrefs((prev) => ({ ...prev, timezone: e.target.value }))}
            className="w-full min-h-[44px] px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            {TIMEZONE_OPTIONS.map((tz) => (
              <option key={tz} value={tz}>
                {tz}
              </option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          disabled={savingTime || loading}
          className="min-h-[44px] px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold rounded-lg"
        >
          {savingTime ? "Saving..." : "Save Schedule"}
        </button>
      </form>

      {/* Alert type switches */}
      <div className="divide-y divide-slate-200 pt-1">
        {ALERT_OPTIONS.map(({ key, label, desc }) => {
          const checked = Boolean(prefs[key]);
          return (
            <div
              key={key}
              className="py-3 flex items-center justify-between gap-4 first:pt-1 last:pb-1"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-900">{label}</p>
                <p className="text-xs text-slate-500 mt-0.5">{desc}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={checked}
                aria-label={label}
                disabled={loading}
                onClick={() => updatePreference({ [key]: !checked })}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                  checked ? "bg-blue-600" : "bg-slate-300"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                    checked ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
