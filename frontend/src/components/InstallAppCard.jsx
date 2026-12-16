import { useEffect, useState } from "react";
import { Download, Smartphone } from "lucide-react";

function isStandaloneMode() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    Boolean(window.navigator?.standalone)
  );
}

function isIosDevice() {
  if (typeof navigator === "undefined") return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

export function usePwaInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [installed, setInstalled] = useState(isStandaloneMode);

  useEffect(() => {
    const onPrompt = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const promptInstall = async () => {
    if (!deferredPrompt) return false;
    deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    return choice?.outcome === "accepted";
  };

  return {
    installed,
    canPrompt: Boolean(deferredPrompt),
    isIos: isIosDevice(),
    promptInstall,
  };
}

export default function InstallAppCard() {
  const { installed, canPrompt, isIos, promptInstall } = usePwaInstall();

  if (installed) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-5 flex items-center gap-3">
        <span className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
          <Smartphone className="w-4 h-4" />
        </span>
        <div>
          <p className="text-sm font-semibold text-slate-900">App Installed</p>
          <p className="text-xs text-slate-500">
            Running in standalone PWA mode.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-5 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 mt-0.5">
            <Download className="w-4 h-4" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-slate-900">Install App (PWA)</h2>
            <p className="text-xs text-slate-600 mt-0.5">
              {canPrompt
                ? "Install Expense Advisor on your home screen or desktop for offline access and alerts."
                : isIos
                ? "On iPhone/iPad Safari: tap the Share button, then choose 'Add to Home Screen'. Required for iOS push notifications."
                : "Use Chrome or Edge's Install icon in the address bar (or browser menu -> Install App) to install."}
            </p>
          </div>
        </div>

        {canPrompt && (
          <button
            type="button"
            onClick={promptInstall}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-lg shadow-xs shrink-0"
          >
            <Download className="w-4 h-4" />
            <span>Install App</span>
          </button>
        )}
      </div>
    </div>
  );
}
