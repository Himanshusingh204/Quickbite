/**
 * AppStore.jsx — shared site data: the menu and the owner's site settings.
 * Public reads only. Admin writes happen in src/admin, through src/lib/api.js.
 */
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, API_URL } from "../lib/api.js";

const DEFAULT_SETTINGS = {
  hours: "Daily · 10:00 AM – 11:00 PM",
  address: "Sardarpura, Jodhpur, Rajasthan",
  name: "Jhatpat Bites",
  tagline: "Good food, served hot.",
  open_time: "10:00",
  close_time: "23:00",
  special: "",
  whatsapp: "",
  review_url: "",
};

const AppContext = createContext(null);

// The last menu seen on this device, so a return visit shows dishes at once
const cached = () => { try { return JSON.parse(localStorage.getItem("menuCache")) || {}; } catch { return {}; } };

export function AppProvider({ children }) {
  const [start] = useState(cached);
  const [menu, setMenu] = useState(start.menu || []);
  const [settings, setSettings] = useState({ ...DEFAULT_SETTINGS, ...start.settings });
  const [loading, setLoading] = useState(!start.menu?.length);
  const [error, setError] = useState(null);

  // Loads the menu and settings together. Settings failing is not fatal: defaults are shown.
  const reload = useCallback(async () => {
    setError(null);
    try {
      const [items, info] = await Promise.all([
        api("/menu"),
        api("/settings").catch(() => null),
      ]);
      setMenu(Array.isArray(items) ? items : []);
      if (info) setSettings({ ...DEFAULT_SETTINGS, ...info });
      try { localStorage.setItem("menuCache", JSON.stringify({ menu: items, settings: info })); } catch { /* storage blocked */ }
    } catch {
      setError("We couldn't load the menu right now. Please try again in a moment.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
    let es;
    try {
      es = new EventSource(`${API_URL}/live`);
      es.onmessage = () => reload();
    } catch { /* EventSource unsupported or blocked; focus fallback still runs */ }
    const onVisible = () => { if (document.visibilityState === "visible") reload(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      es?.close();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [reload]);

  return (
    <AppContext.Provider value={{ menu, settings, loading, error, retry: reload, reload }}>
      {children}
    </AppContext.Provider>
  );
}

/** useApp — hook to read the shared site data from any component */
export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside <AppProvider>");
  return ctx;
}
