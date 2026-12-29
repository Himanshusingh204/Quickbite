import { t, setLang, useLang } from "../lib/i18n.js";
import { useState, useEffect, useRef } from "react";
import { PiList, PiX, PiHouse, PiBookOpenText, PiCalendarCheck, PiQrCode, PiCaretDown, PiMoon, PiSun } from "react-icons/pi";
import { Link } from "../lib/router.jsx";
import { OpenBadge } from "./OpenBadge.jsx";
import { Logo } from "./Logo.jsx";
import { useStore, tableStore } from "../store/cart.js";

const LINKS = [["menu", "Menu"], ["about", "About"], ["gallery", "Gallery"], ["contact", "Contact"]];
const MORE = [["download", "Download apps"], ["how-to-order", "Order by QR"], ["group-dining", "Group dining"], ["allergens", "Allergen guide"]];
const TABS = [["", "Home", PiHouse], ["menu", "Menu", PiBookOpenText], ["contact", "Book", PiCalendarCheck], ["order", "Order", PiQrCode]];

export function Navbar({ page }) {
  const [open, setOpen] = useState(false);
  const more = useRef(null);
  const table = useStore(tableStore);
  const lang = useLang();
  const [dark, setDark] = useState(() => {
    try { return localStorage.getItem("theme") === "dark"; } catch { return false; }
  });
  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.dataset.theme = next ? "dark" : "light";
    try { localStorage.setItem("theme", next ? "dark" : "light"); } catch { /* ignore */ }
  };
  const close = () => { setOpen(false); if (more.current) more.current.open = false; };
  useEffect(close, [page]);
  const link = ([id, label]) => <Link key={id} to={`/${id}`} aria-current={page === id ? "page" : undefined} onClick={close}>{t(label)}</Link>;

  return (
    <>
      <nav className="tabbar glass" aria-label="Quick links">
        {TABS.map(([id, label, Icon]) => (
          <Link key={label} to={`/${id}`} aria-current={page === id ? "page" : undefined}><Icon aria-hidden="true" />{t(label)}</Link>
        ))}
      </nav>
      <header className="header glass" onKeyDown={e => e.key === "Escape" && close()}>
        <div className="scroll-progress" aria-hidden="true" />
        <nav className="wrap nav" aria-label="Main">
          <Link to="/" className="brand"><Logo /></Link>
          <div id="nav-links" className={`nav-links${open ? " open" : ""}`}>
            {LINKS.map(link)}
            <details className="nav-more" ref={more}>
              <summary>{t("More")} <PiCaretDown aria-hidden="true" /></summary>
              <div>{MORE.map(link)}</div>
            </details>
          </div>
          <span className="nav-status"><OpenBadge /></span>
          <Link to={table ? "/order" : "/how-to-order"} className="btn ghost nav-order"><PiQrCode aria-hidden="true" /> {t("Order")}</Link>
          <Link to="/contact" className="btn marigold nav-book">{t("Book a table")}</Link>
          <button type="button" className="nav-theme" onClick={toggleTheme} aria-label={dark ? "Switch to light mode" : "Switch to dark mode"} title={dark ? "Light mode" : "Dark mode"}>{dark ? <PiSun aria-hidden="true" /> : <PiMoon aria-hidden="true" />}</button>
          <button type="button" className="nav-lang" onClick={() => setLang(lang === "hi" ? "en" : "hi")} lang={lang === "hi" ? "en" : "hi"} aria-label={lang === "hi" ? "Switch to English" : "हिन्दी में देखें"}>{lang === "hi" ? "EN" : "हि"}</button>
          <button className="nav-toggle" aria-expanded={open} aria-controls="nav-links" aria-label="Menu" onClick={() => setOpen(o => !o)}>
            {open ? <PiX /> : <PiList />}
          </button>
        </nav>
      </header>
    </>
  );
}
