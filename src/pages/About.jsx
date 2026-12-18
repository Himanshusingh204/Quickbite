/**
 * About.jsx — who we are, what we cook, hours and location.
 * Hours, address and tagline come from the owner's saved settings (dashboard), not from code.
 */
import { Flame, BadgeIndianRupee, Leaf } from "lucide-react";
import { useApp } from "../store/AppStore.jsx";

const VALUES = [
  { Icon: Flame,            title: "Cooked to order",   desc: "Each dish is made when you order it, in small batches." },
  { Icon: BadgeIndianRupee, title: "Simple prices",     desc: "We keep prices plain, so you know what you will pay." },
  { Icon: Leaf,             title: "Mostly vegetarian", desc: "Most of our menu is vegetarian. Ask us about any dish." },
];

export default function About({ setView }) {
  const { settings } = useApp();
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(settings.address || "Sardarpura, Jodhpur")}`;

  return (
    <main className="page section">
      <div className="container">
        <div className="about-grid">
          <img src="/photos/about.jpg" alt="Our kitchen and dining counter" width="800" height="600" />
          <div className="about-text">
            <span className="eyebrow">About us</span>
            <h1 className="page-title">A neighbourhood kitchen</h1>
            <p className="lead">{settings.tagline || "Good food, served hot."}</p>
            <p>We cook the menu every day, in small batches, and keep the prices simple. Come in to eat, or call ahead to reserve a table.</p>
          </div>
        </div>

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

        <section className="visit-grid" aria-labelledby="visit-title">
          <h2 id="visit-title">Visit us</h2>
          <div className="visit-card">
            <div>
              <h3>Hours</h3>
              <p>{settings.hours}</p>
            </div>
            <div>
              <h3>Address</h3>
              <p>{settings.address}</p>
              <a href={mapsUrl} target="_blank" rel="noopener noreferrer">
                Open in Maps<span className="sr-only"> (opens in a new tab)</span> ↗
              </a>
            </div>
          </div>
        </section>

        <div className="hero-actions" style={{ marginTop: "48px" }}>
          <button className="btn-red" onClick={() => setView("menu")}>See the menu</button>
          <button className="btn-ghost" onClick={() => setView("contact")}>Reserve a table</button>
        </div>
      </div>
    </main>
  );
}
