import { Moon, PanelLeft, RotateCcw, SlidersHorizontal, Sparkles, Sun } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { useToast } from "../context/ToastContext";
import { MagneticButton } from "../components/CursorEffects";
import InstallAppCard from "../components/InstallAppCard";
import PushNotificationsCard from "../components/PushNotificationsCard";

const EFFECT_TOGGLES = [
  {
    key: "floralBg",
    label: "Floral Page Background",
    desc: "Switch between the soft pastel floral background and a clean plain background.",
  },
  {
    key: "magnetic",
    label: "Magnetic Buttons",
    desc: "Primary buttons pull subtly (max 2px) toward the pointer and spring back on leave.",
  },
  {
    key: "spotlight",
    label: "Spotlight Hover Glow",
    desc: "A soft blue radial glow follows the cursor inside buttons and dashboard cards.",
  },
  {
    key: "tilt",
    label: "3D Summary Card Tilt",
    desc: "Dashboard summary cards tilt gently (max 4°) with your pointer.",
  },
  {
    key: "cursorRing",
    label: "Cursor Follower Ring",
    desc: "Soft trailing ring around the desktop pointer that grows over clickable buttons and links.",
  },
  {
    key: "animations",
    label: "Page & Count-Up Animations",
    desc: "Smooth route transitions, staggered cards, progress bar motion, and KPI count-ups.",
  },
];

export default function ModeSettingsPage() {
  const {
    theme,
    sidebarCompact,
    effects,
    setTheme,
    setSidebarCompact,
    updateEffect,
    resetSettings,
  } = useTheme();
  const { showToast } = useToast();

  const handleReset = () => {
    resetSettings();
    showToast("Settings restored to defaults (Light Mode + floral background).", "info");
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <SlidersHorizontal className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Mode &amp; Effects Settings</h1>
            <p className="text-sm text-slate-500">
              Arrange your theme mode, sidebar layout, and Framer Motion cursor effects.
            </p>
          </div>
        </div>

        <MagneticButton
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-sm font-medium rounded-lg shadow-xs self-start"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Reset Defaults</span>
        </MagneticButton>
      </div>

      {/* 1. Theme Mode */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-5 space-y-4">
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
            {theme === "dark" ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </span>
          <h2 className="text-base font-semibold text-slate-900">Theme Mode</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <button
            type="button"
            onClick={() => {
              setTheme("dark");
              showToast("Switched to Dark Mode.", "info");
            }}
            className={`text-left p-4 rounded-xl border-2 transition-all flex items-start gap-3 ${
              theme === "dark"
                ? "border-blue-500 bg-blue-50"
                : "border-slate-200 hover:border-slate-300"
            }`}
          >
            <div className="w-9 h-9 rounded-lg bg-slate-900 text-blue-400 flex items-center justify-center shrink-0">
              <Moon className="w-4 h-4" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">Dark Mode</p>
              <p className="text-xs text-slate-600 mt-0.5">
                Deep navy surfaces with luminous blue glow effects.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setTheme("light");
              showToast("Switched to Light Mode.", "info");
            }}
            className={`text-left p-4 rounded-xl border-2 transition-all flex items-start gap-3 ${
              theme === "light"
                ? "border-blue-600 bg-blue-50"
                : "border-slate-200 hover:border-slate-300"
            }`}
          >
            <div className="w-9 h-9 rounded-lg bg-sky-100 text-blue-600 flex items-center justify-center shrink-0">
              <Sun className="w-4 h-4" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">Light Mode</p>
              <p className="text-xs text-slate-600 mt-0.5">
                Bright clean surfaces with crisp navy text &amp; accents.
              </p>
            </div>
          </button>
        </div>
      </div>

      {/* 2. Sidebar Layout Mode */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-5 space-y-4">
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <PanelLeft className="w-4 h-4" />
          </span>
          <h2 className="text-base font-semibold text-slate-900">Navigation Layout Mode</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <button
            type="button"
            onClick={() => {
              setSidebarCompact(false);
              showToast("Sidebar set to Expanded mode.", "info");
            }}
            className={`text-left p-3.5 rounded-xl border-2 transition-all ${
              !sidebarCompact
                ? "border-blue-500 bg-blue-50"
                : "border-slate-200 hover:border-slate-300"
            }`}
          >
            <p className="text-sm font-semibold text-slate-900">Expanded Sidebar</p>
            <p className="text-xs text-slate-600 mt-0.5">Shows icons and full navigation labels.</p>
          </button>

          <button
            type="button"
            onClick={() => {
              setSidebarCompact(true);
              showToast("Sidebar set to Compact icon rail.", "info");
            }}
            className={`text-left p-3.5 rounded-xl border-2 transition-all ${
              sidebarCompact
                ? "border-blue-500 bg-blue-50"
                : "border-slate-200 hover:border-slate-300"
            }`}
          >
            <p className="text-sm font-semibold text-slate-900">Compact Icon Rail</p>
            <p className="text-xs text-slate-600 mt-0.5">Maximizes workspace width on desktop.</p>
          </button>
        </div>
      </div>

      {/* 3. Interactive Effects */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-xs p-5 space-y-4">
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-violet-50 text-violet-600 flex items-center justify-center">
            <Sparkles className="w-4 h-4" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-slate-900">Cursor &amp; Motion Effects</h2>
            <p className="text-xs text-slate-500">
              Automatically disabled on touch devices and when OS reduced motion is active.
            </p>
          </div>
        </div>

        <div className="divide-y divide-slate-200">
          {EFFECT_TOGGLES.map(({ key, label, desc }) => {
            const checked = Boolean(effects[key]);
            return (
              <div
                key={key}
                className="py-3.5 flex items-center justify-between gap-4 first:pt-1 last:pb-1"
              >
                <div>
                  <p className="text-sm font-medium text-slate-900">{label}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{desc}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={checked}
                  onClick={() => updateEffect(key, !checked)}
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

      {/* 4. Install App (PWA) & Web Push Notifications */}
      <InstallAppCard />
      <PushNotificationsCard />
    </div>
  );
}
