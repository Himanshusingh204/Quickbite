/** Command palette (Ctrl+K / Cmd+K): quick search & jump across pages, dishes, and theme toggle. */
import { useEffect, useRef, useState } from "react";
import { PiMagnifyingGlass, PiMoon, PiSun, PiArrowRight } from "react-icons/pi";
import { navigate } from "../lib/router.jsx";
import { useApp } from "../store/AppStore.jsx";

const STATIC_COMMANDS = [
  ["/", "Home"],
  ["/menu", "Browse full menu"],
  ["/popular", "Popular dishes"],
  ["/under-200", "Dishes under ₹200"],
  ["/sweets-and-drinks", "Sweets and drinks"],
  ["/order", "Order or book for your table (no QR needed)"],
  ["/download", "Download apps (Mac, Windows, Linux, iOS, Android)"],
  ["/contact", "Book a table & contact"],
  ["/gallery", "Photo gallery"],
  ["/about", "About Jhatpat Bites"],
  ["/allergens", "Allergen guide"],
  ["/faq", "Questions & answers"],
  ["/admin", "Owner dashboard (staff login)"],
];

export function CommandPalette() {
  const { menu } = useApp();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [dark, setDark] = useState(() => {
    try { return localStorage.getItem("theme") === "dark"; } catch { return false; }
  });
  const inputRef = useRef(null);
  const lastFocusRef = useRef(null);

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    try { localStorage.setItem("theme", dark ? "dark" : "light"); } catch { /* ignore */ }
  }, [dark]);

  const close = () => {
    setOpen(false);
    setQuery("");
    // Restore focus cleanly to whatever element opened the palette
    requestAnimationFrame(() => lastFocusRef.current?.focus?.());
  };

  useEffect(() => {
    const onKey = e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (!open) {
          lastFocusRef.current = document.activeElement;
          setOpen(true);
        } else {
          close();
        }
      } else if (e.key === "Escape" && open) {
        close();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    if (open) requestAnimationFrame(() => inputRef.current?.focus());
  }, [open]);

  if (!open) return null;
  const q = query.trim().toLowerCase();
  const pages = STATIC_COMMANDS.filter(([, label]) => !q || label.toLowerCase().includes(q));
  const dishes = q ? menu.filter(d => d.name.toLowerCase().includes(q)).slice(0, 6) : [];

  const go = to => { close(); navigate(to); };

  return (
    <div className="cmdk-backdrop" role="presentation" onClick={e => { if (e.target === e.currentTarget) close(); }}>
      <div className="cmdk" role="dialog" aria-modal="true" aria-label="Quick search and commands">
        <div className="cmdk-head">
          <PiMagnifyingGlass aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search dishes, pages, or commands…"
            aria-label="Search dishes, pages, or commands"
          />
          <kbd>ESC</kbd>
        </div>
        <div className="cmdk-list" role="listbox">
          <button type="button" className="cmdk-item" onClick={() => { setDark(d => !d); close(); }}>
            {dark ? <PiSun aria-hidden="true" /> : <PiMoon aria-hidden="true" />}
            <span>Switch to {dark ? "light" : "dark"} mode</span>
          </button>
          {dishes.map(d => (
            <button key={d.id} type="button" className="cmdk-item" onClick={() => go(`/dish/${d.id}`)}>
              <span>{d.name}</span>
              <small>₹{d.price}</small>
            </button>
          ))}
          {pages.map(([to, label]) => (
            <button key={to} type="button" className="cmdk-item" onClick={() => go(to)}>
              <span>{label}</span>
              <PiArrowRight aria-hidden="true" />
            </button>
          ))}
          {pages.length === 0 && dishes.length === 0 && <p className="cmdk-empty">No matches for “{query}”.</p>}
        </div>
      </div>
    </div>
  );
}
