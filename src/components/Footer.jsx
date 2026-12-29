import { PiMapPin, PiClock, PiPhone, PiCalendarCheck, PiBookOpenText } from "react-icons/pi";
import { Link } from "../lib/router.jsx";
import { Logo } from "./Logo.jsx";
import { useApp } from "../store/AppStore.jsx";
import { RESTAURANT_INFO } from "../constants.js";
import { placeOf } from "../lib/place.js";

const EXPLORE = [
  ["menu", "Menu"],
  ["popular", "Popular dishes"],
  ["order", "Order / Book table"],
  ["download", "Download apps"],
  ["about", "About us"],
];
const INFO = [
  ["contact", "Contact"],
  ["allergens", "Allergens"],
  ["faq", "FAQ"],
  ["privacy", "Privacy"],
  ["admin", "Staff login"],
];

export function Footer() {
  const { settings } = useApp();
  return (
    <footer className="footer footer-min">
      <div className="wrap footer-cta">
        <p>Hungry? Keep a table for tonight.</p>
        <div>
          <Link to="/contact" className="btn marigold"><PiCalendarCheck aria-hidden="true" /> Book a table</Link>
          <Link to="/menu" className="btn light"><PiBookOpenText aria-hidden="true" /> See the menu</Link>
        </div>
      </div>

      <div className="wrap footer-min-grid">
        <div className="footer-about">
          <p className="footer-mark"><Logo /></p>
          <p>{settings.tagline}</p>
          {(settings.instagram_url || settings.facebook_url || settings.email) && (
            <p className="footer-social">
              {settings.email && <a href={`mailto:${settings.email}`}>Email</a>}
              {settings.instagram_url && <a href={settings.instagram_url} target="_blank" rel="noopener noreferrer">Instagram</a>}
              {settings.facebook_url && <a href={settings.facebook_url} target="_blank" rel="noopener noreferrer">Facebook</a>}
            </p>
          )}
        </div>

        <nav aria-label="Explore">
          <h2>Explore</h2>
          {EXPLORE.map(([to, label]) => <Link key={to} to={`/${to}`}>{label}</Link>)}
        </nav>

        <nav aria-label="Info">
          <h2>Info</h2>
          {INFO.map(([to, label]) => <Link key={to} to={`/${to}`}>{label}</Link>)}
        </nav>

        <address>
          <h2>Visit</h2>
          <p><PiMapPin aria-hidden="true" />{settings.address}</p>
          <p><PiClock aria-hidden="true" />{settings.hours}</p>
          <p><PiPhone aria-hidden="true" />{RESTAURANT_INFO.tel ? <a href={RESTAURANT_INFO.tel}>{RESTAURANT_INFO.phone}</a> : RESTAURANT_INFO.phone}</p>
        </address>
      </div>

      <div className="wrap footer-base">
        <p>© {new Date().getFullYear()} {settings.name}{placeOf(settings.address).city && `, ${placeOf(settings.address).city}`}{settings.fssai ? ` · FSSAI ${settings.fssai}` : ""}</p>
        <nav aria-label="Legal">
          <Link to="/terms">Terms</Link>
          <Link to="/cookies">Cookies</Link>
          <Link to="/credits">Credits</Link>
          <Link to="/site-map">All pages</Link>
        </nav>
      </div>
    </footer>
  );
}
