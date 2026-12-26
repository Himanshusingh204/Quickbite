/** Map, hours and every way to reach the restaurant, including its Google listing and reviews. */
import { PiMapPin, PiClock, PiPhone, PiNavigationArrow, PiStar, PiPencilSimpleLine, PiWhatsappLogo, PiCalendarCheck } from "react-icons/pi";
import { Link } from "../lib/router.jsx";
import { useApp } from "../store/AppStore.jsx";
import { OpenBadge } from "./OpenBadge.jsx";
import { RESTAURANT_INFO } from "../constants.js";

export function FindUs({ title = "Find us", book = true }) {
  const { settings } = useApp();
  const address = encodeURIComponent(settings.address);
  const listing = encodeURIComponent(`${settings.name}, ${settings.address}`);
  const outside = { target: "_blank", rel: "noopener noreferrer" };

  return (
    <section className="find-us" aria-labelledby="find-title">
      <div className="wrap find-grid">
        <div className="find-info reveal">
          <h2 id="find-title">{title}</h2>
          <OpenBadge />
          <ul>
            <li><PiMapPin aria-hidden="true" /><span>{settings.address}</span></li>
            <li><PiClock aria-hidden="true" /><span>{settings.hours}</span></li>
            <li><PiPhone aria-hidden="true" /><span>{RESTAURANT_INFO.phone}</span></li>
          </ul>
          <div className="find-buttons">
            <a className="btn" href={`https://www.google.com/maps/dir/?api=1&destination=${address}`} {...outside}><PiNavigationArrow aria-hidden="true" /> Get directions</a>
            <a className="btn ghost" href={`https://www.google.com/maps/search/?api=1&query=${listing}`} {...outside}><PiStar aria-hidden="true" /> Reviews on Google</a>
            {settings.review_url && <a className="btn ghost" href={settings.review_url} {...outside}><PiPencilSimpleLine aria-hidden="true" /> Write a review</a>}
            {RESTAURANT_INFO.tel && <a className="btn ghost" href={RESTAURANT_INFO.tel}><PiPhone aria-hidden="true" /> Call</a>}
            {settings.whatsapp && <a className="btn ghost" href={`https://wa.me/${settings.whatsapp}`} {...outside}><PiWhatsappLogo aria-hidden="true" /> WhatsApp</a>}
            {settings.zomato_url && <a className="btn ghost" href={settings.zomato_url} {...outside}>Order on Zomato</a>}
            {settings.swiggy_url && <a className="btn ghost" href={settings.swiggy_url} {...outside}>Order on Swiggy</a>}
            {book && <Link className="btn marigold" to="/contact"><PiCalendarCheck aria-hidden="true" /> Book a table</Link>}
          </div>
        </div>
        <iframe className="find-map" title="Google map of the restaurant" src={`https://maps.google.com/maps?q=${address}&z=15&output=embed`} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" />
      </div>
    </section>
  );
}
