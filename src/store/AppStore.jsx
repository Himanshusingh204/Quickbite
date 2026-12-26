/**
 * AppStore.jsx — shared site data: the menu and the owner's site settings.
 * Public reads only. Admin writes happen in src/admin, through src/lib/api.js.
 */
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "../lib/api.js";

const DEFAULT_SETTINGS = {
  hours: "Daily · 10:00 AM – 11:00 PM",
  address: "Sardarpura, Jodhpur, Rajasthan",
  name: "Neel Chulha",
  tagline: "Good food, served hot.",
  open_time: "10:00",
  close_time: "23:00",
  special: "",
  whatsapp: "",
  review_url: "",
};

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [menu, setMenu] = useState([]);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Loads the menu and settings together. Settings failing is not fatal: defaults are shown.
  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [items, info] = await Promise.all([
        api("/menu"),
        api("/settings").catch(() => null),
      ]);
      setMenu(Array.isArray(items) ? items : []);
      if (info) setSettings({ ...DEFAULT_SETTINGS, ...info });
    } catch {
      setError("We couldn't load the menu right now. Please try again in a moment.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { reload(); }, [reload]);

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
