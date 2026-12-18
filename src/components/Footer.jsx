import { UtensilsCrossed, MapPin, Clock, Phone, ArrowUp, CalendarCheck, Lock } from "lucide-react";
import { RESTAURANT_INFO } from "../constants.js";
import { useApp } from "../store/AppStore.jsx";
import { OpenBadge } from "./OpenBadge.jsx";

export function Footer({ setView }) {
  const { settings } = useApp();
  const scrollTop = () => window.scrollTo({ top: 0, behavior: "smooth" });

  return (
    <footer className="footer">
      <div className="footer-wave" aria-hidden="true">
        <svg viewBox="0 0 1440 90" preserveAspectRatio="none" className="wave-svg">
          <defs>
            <linearGradient id="waveStroke" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#FF2D2D" stopOpacity="0.45" />
              <stop offset="50%" stopColor="#FF6B00" stopOpacity="0.7" />
              <stop offset="100%" stopColor="#FFD60A" stopOpacity="0.4" />
            </linearGradient>
          </defs>
          <path
            className="wave-back"
            d="M0,56 C320,10 640,86 960,42 C1180,14 1330,36 1440,56 L1440,90 L0,90 Z"
          />
          <path
            className="wave-front"
            d="M0,66 C360,24 720,90 1080,48 C1260,28 1370,46 1440,66 L1440,90 L0,90 Z"
          />
          <path
            fill="none"
            stroke="url(#waveStroke)"
            strokeWidth="2"
            d="M0,66 C360,24 720,90 1080,48 C1260,28 1370,46 1440,66"
          />
        </svg>
      </div>

      <div className="footer-body">
        <div className="container footer-grid">
          <div className="footer-col">
            <button className="footer-brand" onClick={() => setView("home")}>
              <span className="brand-badge" aria-hidden="true">
                <UtensilsCrossed size={16} strokeWidth={2.4} />
              </span>
              <span className="brand-text">FOOD MENU</span>
            </button>
            <p className="footer-desc">
              A neighbourhood kitchen in Sardarpura serving freshly cooked Indian, Chinese, South Indian &amp; fast-food favourites every day.
            </p>
            <div style={{ marginTop: "4px" }}>
              <OpenBadge />
            </div>
          </div>

          <nav className="footer-col" aria-label="Footer navigation">
            <h3 className="footer-heading">Explore</h3>
            <div className="footer-links">
              <button onClick={() => setView("home")}>Home</button>
              <button onClick={() => setView("menu")}>Full Menu</button>
              <button onClick={() => setView("about")}>Our Story</button>
              <button onClick={() => setView("contact")}>Reserve &amp; Contact</button>
              <button onClick={() => setView("privacy")}>Privacy</button>
            </div>
          </nav>

          <div className="footer-col">
            <h3 className="footer-heading">Visit Us</h3>
            <p className="footer-info-line">
              <MapPin size={15} aria-hidden="true" />
              <span>{settings.address || "Sardarpura, Jodhpur"}</span>
            </p>
            <p className="footer-info-line">
              <Clock size={15} aria-hidden="true" />
              <span>{settings.hours || "Daily: 10:00 AM – 11:00 PM"}</span>
            </p>
            <p className="footer-info-line">
              <Phone size={15} aria-hidden="true" />
              <span>{RESTAURANT_INFO.phone}</span>
            </p>
          </div>

          <div className="footer-col footer-actions">
            <h3 className="footer-heading">Table &amp; Admin</h3>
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
          <p className="copy">© {new Date().getFullYear()} Food Menu · Sardarpura, Jodhpur. All rights reserved.</p>
          <p className="copy">Freshly cooked to order · Dine-in &amp; table requests</p>
        </div>
      </div>
    </footer>
  );
}
