import { PiMapPin, PiClock, PiPhone, PiCalendarCheck, PiBookOpenText } from "react-icons/pi";
import { Link } from "../lib/router.jsx";
import { Logo } from "./Logo.jsx";
import { useApp } from "../store/AppStore.jsx";
import { RESTAURANT_INFO, categories, labelFor } from "../constants.js";

const COLUMNS = [
  ["Eat", [["menu", "Menu"], ["popular", "Popular dishes"], ["under-200", "Under ₹200"], ["sweets-and-drinks", "Sweets and drinks"], ["how-to-order", "Order by QR"], ["print-menu", "Printable menu"], ["allergens", "Allergen guide"], ["group-dining", "Group dining"]]],
  ["Cuisines", categories.slice(1).map(c => [`cuisine/${c}`, labelFor(c)])],
  ["Help", [["contact", "Contact us"], ["visit", "Visit us"], ["faq", "Questions"], ["about", "About us"], ["gallery", "Gallery"], ["complaints", "Complaints"], ["site-map", "All pages"]]],
];
const LEGAL = [["privacy", "Privacy"], ["cookies", "Cookies"], ["terms", "Terms of use"], ["refunds", "Refunds"], ["cancellation-policy", "Cancellations"], ["food-safety", "Food and allergies"], ["disclaimer", "Disclaimer"], ["accessibility", "Accessibility"], ["credits", "Photo credits"], ["admin", "Staff login"]];

export function Footer() {
  const { settings } = useApp();
  return (
    <footer className="footer">
      <div className="waves" aria-hidden="true"><i /><i /><i /></div>
      <div className="wrap footer-cta">
        <p>Hungry? Keep a table for tonight.</p>
        <div>
          <Link to="/contact" className="btn marigold"><PiCalendarCheck aria-hidden="true" /> Book a table</Link>
          <Link to="/menu" className="btn light"><PiBookOpenText aria-hidden="true" /> See the menu</Link>
        </div>
      </div>
      <div className="wrap footer-grid">
        <div className="footer-about">
          <p className="footer-mark"><Logo /></p>
          <p>{settings.tagline}</p>
        </div>
        {COLUMNS.map(([title, links]) => (
          <nav key={title} aria-label={title}>
            <h2>{title}</h2>
            {links.map(([to, label]) => <Link key={to} to={`/${to}`}>{label}</Link>)}
          </nav>
        ))}
        <address>
          <h2>Visit</h2>
          <p><PiMapPin aria-hidden="true" />{settings.address}</p>
          <p><PiClock aria-hidden="true" />{settings.hours}</p>
          <p><PiPhone aria-hidden="true" />{RESTAURANT_INFO.tel ? <a href={RESTAURANT_INFO.tel}>{RESTAURANT_INFO.phone}</a> : RESTAURANT_INFO.phone}</p>
        </address>
      </div>
      <div className="wrap footer-base">
        {settings.fssai && <p>FSSAI licence {settings.fssai}</p>}
        <p>© {new Date().getFullYear()} {settings.name}, Jodhpur</p>
        <nav aria-label="Legal">{LEGAL.map(([to, label]) => <Link key={to} to={`/${to}`}>{label}</Link>)}</nav>
      </div>
    </footer>
  );
}
