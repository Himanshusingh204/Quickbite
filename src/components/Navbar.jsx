import { useEffect, useState } from "react";
import { UtensilsCrossed, CalendarCheck } from "lucide-react";

const LINKS = [
  ["home", "Home"],
  ["menu", "Menu"],
  ["about", "About"],
  ["contact", "Contact"],
];

/**
 * Navbar — brand, page links, and a "Book a Table" call to action.
 * The header gets a `scrolled` class on every page, not only the home page.
 */
export function Navbar({ view, setView }) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 60);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={`site-header${scrolled ? " scrolled" : ""}`}>
      <nav className="container nav" aria-label="Main">
        <button className="brand" onClick={() => setView("home")} aria-label="Food Menu home">
          <UtensilsCrossed size={20} strokeWidth={2.3} className="brand-icon" aria-hidden="true" />
          <span>FOOD MENU</span>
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

        <button className="nav-cta" onClick={() => setView("contact")}>
          <CalendarCheck size={16} aria-hidden="true" />
          <span>Book a Table</span>
        </button>
      </nav>
    </header>
  );
}
