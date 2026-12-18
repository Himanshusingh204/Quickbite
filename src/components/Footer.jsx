import { UtensilsCrossed, MapPin, ArrowUp, CalendarCheck, Lock } from "lucide-react";

export function Footer({ setView }) {
  const scrollTop = () => window.scrollTo({ top: 0, behavior: "smooth" });

  return (
    <footer className="footer">
      <div className="footer-wave" aria-hidden="true">
        <svg viewBox="0 0 1440 120" preserveAspectRatio="none" className="wave-svg">
          <path
            className="wave-layer wave-back"
            d="M0,48 C240,110 480,0 720,54 C960,108 1200,18 1440,62 L1440,120 L0,120 Z"
          />
          <path
            className="wave-layer wave-mid"
            d="M0,72 C320,16 640,112 960,52 C1180,10 1320,44 1440,76 L1440,120 L0,120 Z"
          />
          <path
            className="wave-layer wave-front"
            d="M0,88 C360,42 720,116 1080,68 C1260,44 1380,62 1440,80 L1440,120 L0,120 Z"
          />
        </svg>
      </div>

      <div className="footer-body">
        <div className="container footer-grid">
          <div className="footer-col">
            <button className="footer-brand" onClick={() => setView("home")}>
              <UtensilsCrossed size={20} strokeWidth={2.3} aria-hidden="true" />
              <span>FOOD MENU</span>
            </button>
            <p className="footer-desc">
              Freshly prepared Indian, Chinese, South Indian &amp; fast-food favourites cooked to order every day.
            </p>
            <p className="footer-loc">
              <MapPin size={14} aria-hidden="true" />
              <span>Sardarpura, Jodhpur · Dine-in &amp; Table Requests</span>
            </p>
          </div>

          <nav className="footer-col" aria-label="Footer navigation">
            <h3 className="footer-heading">Explore</h3>
            <div className="footer-links">
              <button onClick={() => setView("home")}>Home</button>
              <button onClick={() => setView("menu")}>Menu</button>
              <button onClick={() => setView("about")}>About</button>
              <button onClick={() => setView("contact")}>Contact</button>
              <button onClick={() => setView("privacy")}>Privacy</button>
            </div>
          </nav>

          <div className="footer-col footer-actions">
            <h3 className="footer-heading">Visit &amp; Manage</h3>
            <div className="footer-btn-row">
              <button className="btn-red footer-cta" onClick={() => setView("contact")}>
                <CalendarCheck size={16} aria-hidden="true" />
                <span>Reserve a Table</span>
              </button>
              <button className="btn-ghost footer-top-btn" onClick={scrollTop} aria-label="Back to top">
                <ArrowUp size={16} aria-hidden="true" />
                <span>Top</span>
              </button>
            </div>
            <button className="admin-link" onClick={() => setView("admin")}>
              <Lock size={12} aria-hidden="true" />
              <span>Owner login</span>
            </button>
          </div>
        </div>

        <div className="container footer-bottom">
          <p className="copy">© {new Date().getFullYear()} Food Menu. All rights reserved.</p>
          <p className="copy">Freshly cooked daily · No online ordering fees</p>
        </div>
      </div>
    </footer>
  );
}
