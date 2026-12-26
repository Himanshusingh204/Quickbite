/** The table order in progress and saved dishes, shared by every page. */
import { useSyncExternalStore } from "react";

function createStore(storage, key, empty) {
  let value = empty;
  try { value = JSON.parse(storage().getItem(key)) ?? empty; } catch { /* storage blocked: keep in memory */ }
  const listeners = new Set();
  return {
    get: () => value,
    set(next) {
      value = typeof next === "function" ? next(value) : next;
      try { storage().setItem(key, JSON.stringify(value)); } catch { /* ignore */ }
      listeners.forEach(fn => fn());
    },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  };
}

export const cartStore = createStore(() => window.sessionStorage, "cart", {});
export const tableStore = createStore(() => window.sessionStorage, "table", "");
export const savedStore = createStore(() => window.localStorage, "saved", []);

export const useStore = store => useSyncExternalStore(store.subscribe, store.get, store.get);
export const changeQty = (id, by) => cartStore.set(c => {
  const next = { ...c, [id]: Math.min(20, Math.max(0, (c[id] || 0) + by)) };
  if (!next[id]) delete next[id];
  return next;
});
export const toggleSaved = id => savedStore.set(list => (list.includes(id) ? list.filter(x => x !== id) : [...list, id]));
