import { createContext, useContext, useEffect, useState } from "react";

const STORAGE_KEY = "expense_advisor_mode_settings";

const DEFAULT_SETTINGS = {
  theme: "light",
  sidebarCompact: false,
  effects: {
    floralBg: true,
    magnetic: true,
    spotlight: true,
    tilt: true,
    cursorRing: true,
    animations: true,
  },
};

const ThemeContext = createContext(null);

function loadStoredSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      theme: parsed.theme === "dark" ? "dark" : "light",
      sidebarCompact: Boolean(parsed.sidebarCompact),
      effects: {
        ...DEFAULT_SETTINGS.effects,
        ...(parsed.effects || {}),
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function ThemeProvider({ children }) {
  const [settings, setSettings] = useState(loadStoredSettings);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove("floral");
    if (settings.theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore storage quota errors
    }
  }, [settings]);

  const setTheme = (theme) =>
    setSettings((prev) => ({ ...prev, theme: theme === "light" ? "light" : "dark" }));

  const toggleTheme = () =>
    setSettings((prev) => ({ ...prev, theme: prev.theme === "dark" ? "light" : "dark" }));

  const setSidebarCompact = (val) =>
    setSettings((prev) => ({ ...prev, sidebarCompact: Boolean(val) }));

  const updateEffect = (key, value) =>
    setSettings((prev) => ({
      ...prev,
      effects: { ...prev.effects, [key]: Boolean(value) },
    }));

  const resetSettings = () => setSettings(DEFAULT_SETTINGS);

  return (
    <ThemeContext.Provider
      value={{
        theme: settings.theme,
        isDark: settings.theme === "dark",
        sidebarCompact: settings.sidebarCompact,
        effects: settings.effects,
        setTheme,
        toggleTheme,
        setSidebarCompact,
        updateEffect,
        resetSettings,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
