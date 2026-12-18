import { useEffect, useState } from "react";
import { UtensilsCrossed, CalendarCheck } from "lucide-react";
import { OpenBadge } from "./OpenBadge.jsx";

const LINKS = [
  ["home", "Home"],
  ["menu", "Menu"],
  ["about", "About"],
  ["contact", "Contact"],
];

/**
 * Navbar — brand, page links, live open status, and a "Book a Table" call to action.
 */
export function Navbar({ view, setView }) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={`site-header${scrolled ? " scrolled" : ""}`}>
      <nav className="container nav" aria-label="Main">
        <button className="brand" onClick={() => setView("home")} aria-label="Food Menu home">
          <span className="brand-badge" aria-hidden="true">
            <UtensilsCrossed size={18} strokeWidth={2.4} />
          </span>
          <span className="brand-text">FOOD MENU</span>
        </button>

        <div className="nav-links">
          {LINKS.map(([id, label]) => (
            <button
              key={id}
              className={view === id ? "active" : ""}
              aria-current={view === id ? "page" : undefined}
              onClick={() => setView(id)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="nav-right">
          <div className="nav-status">
            <OpenBadge />
          </div>
          <button className="nav-cta" onClick={() => setView("contact")}>
            <CalendarCheck size={16} aria-hidden="true" />
            <span>Book a Table</span>
          </button>
        </div>
      </nav>
    </header>
  );
}
