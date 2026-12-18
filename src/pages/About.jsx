/**
 * About.jsx — big hero banner, kitchen story, culinary values, and visit info.
 */
import { Flame, BadgeIndianRupee, Leaf, MapPin, Clock, ArrowRight, CalendarCheck } from "lucide-react";
import { useApp } from "../store/AppStore.jsx";
import { OpenBadge } from "../components/OpenBadge.jsx";

const VALUES = [
  { Icon: Flame,            title: "Cooked to order",   desc: "Each dish is prepared fresh when you order it, in small batches for real flavour." },
  { Icon: BadgeIndianRupee, title: "Simple prices",     desc: "No hidden charges or inflated fees — honest portions at everyday prices." },
  { Icon: Leaf,             title: "Mostly vegetarian", desc: "Clearly marked vegetarian dishes and customizable spice levels on every item." },
];

export default function About({ setView }) {
  const { settings } = useApp();
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(settings.address || "Sardarpura, Jodhpur")}`;

  return (
    <main>
      {/* ── BIG HERO BANNER ── */}
      <section className="page-hero">
        <div className="page-hero-bg" style={{ backgroundImage: "url('/photos/about.jpg')" }} aria-hidden="true" />
        <div className="page-hero-overlay" aria-hidden="true" />
        <div className="container page-hero-content">
          <span className="eyebrow">Our Story · Sardarpura, Jodhpur</span>
          <h1 className="page-hero-title">A Neighbourhood Kitchen Built on Freshness</h1>
          <p className="page-hero-lead">
            {settings.tagline || "Good food, served hot."} Every curry, dosa, tandoori snack, and dessert is made in small batches throughout the day.
          </p>
          <div className="hero-actions">
            <button className="btn-red" onClick={() => setView("menu")}>
              <span>Explore Menu</span>
              <ArrowRight size={18} aria-hidden="true" />
            </button>
            <button className="btn-ghost" onClick={() => setView("contact")}>
              <CalendarCheck size={18} aria-hidden="true" />
              <span>Book a Table</span>
            </button>
          </div>
        </div>
      </section>

      <div className="container section">
        {/* ── STORY + GALLERY SPLIT ── */}
        <div className="about-story-grid">
          <div className="about-gallery">
            <img src="/photos/dum-biryani.jpg" alt="Lucknowi Dum Biryani in clay handi" className="about-img-main" />
            <img src="/photos/kesar-rasmalai.jpg" alt="Kesar Rasmalai in hammered brass bowl" className="about-img-accent" />
          </div>
          <div className="about-text">
            <span className="eyebrow">Since Day One</span>
            <h2>Small Batches, Big Flavour</h2>
            <p>
              We started with a simple idea: serve comforting Indian, South Indian, Indo-Chinese, and street-style favourites without shortcuts. No pre-cooked gravies sitting overnight, and no complicated online markups.
            </p>
            <p>
              Whether you drop by for a quick Masala Dosa, a plate of steaming Veg Momos with friends, or a family dinner with Dal Makhani and Paneer Tikka, everything comes straight from the kitchen to your table.
            </p>
            <ul>
              <li>31+ handcrafted dishes across 7 cuisines</li>
              <li>Clearly marked Veg &amp; spice ratings (Mild to Extra Hot)</li>
              <li>Walk-ins welcome &amp; easy phone-confirmed table requests</li>
            </ul>
          </div>
        </div>

        {/* ── VALUES ── */}
        <section className="value-grid" aria-labelledby="values-title">
          <h2 id="values-title" className="sr-only">What we value</h2>
          {VALUES.map((item) => {
            const Icon = item.Icon;
            return (
              <article className="value-card" key={item.title}>
                <span className="value-icon" aria-hidden="true"><Icon size={24} /></span>
                <h3>{item.title}</h3>
                <p>{item.desc}</p>
              </article>
            );
          })}
        </section>

        {/* ── VISIT US ── */}
        <section className="visit-grid" aria-labelledby="visit-title">
          <h2 id="visit-title">Visit Us</h2>
          <div className="visit-card">
            <div>
              <h3><Clock size={14} aria-hidden="true" style={{ verticalAlign: "-2px", marginRight: 6 }} />Opening Hours</h3>
              <p>{settings.hours || "Daily: 10:00 AM – 11:00 PM"}</p>
              <OpenBadge />
            </div>
            <div>
              <h3><MapPin size={14} aria-hidden="true" style={{ verticalAlign: "-2px", marginRight: 6 }} />Address</h3>
              <p>{settings.address || "Sardarpura, Jodhpur"}</p>
              <div className="hero-actions" style={{ marginTop: "12px" }}>
                <a className="btn-ghost" style={{ padding: "10px 18px", fontSize: "0.875rem" }} href={mapsUrl} target="_blank" rel="noopener noreferrer">
                  Open in Google Maps ↗
                </a>
                <button className="btn-red" style={{ padding: "10px 18px", fontSize: "0.875rem" }} onClick={() => setView("contact")}>
                  Reserve a Table
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
