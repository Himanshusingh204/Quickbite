/**
 * Dish.jsx — one dish page, reached from #dish/<id>.
 * Reads the dish from the shared menu store, so no extra request is made.
 */
import { useApp } from "../store/AppStore.jsx";
import { MenuCard } from "../components/MenuCard.jsx";
import { DishTags } from "../components/DishTags.jsx";
import { catEmoji, placeholderFor, PLACEHOLDER_IMAGE } from "../constants.js";

export default function Dish({ id, setView }) {
  const { menu, loading, error, retry } = useApp();

  if (loading) {
    return <main className="page section"><div className="container"><p>Loading dish…</p></div></main>;
  }

  const item = menu.find(i => i.id === id);

  if (!item) {
    return (
      <main className="page section">
        <div className="container empty-state">
          <h2>Dish not found</h2>
          <p>{error || "This dish may have been removed or renamed."}</p>
          <div style={{ display: "flex", gap: "12px", justifyContent: "center", marginTop: "24px", flexWrap: "wrap" }}>
            {error && <button className="btn-ghost" onClick={retry}>Try again</button>}
            <button className="btn-red" onClick={() => setView("menu")}>Back to menu</button>
          </div>
        </div>
      </main>
    );
  }

  const unavailable = item.available === false;
  // Other dishes in the same category, so a visitor can keep browsing
  const related = menu.filter(i => i.category === item.category && i.id !== item.id && i.available !== false).slice(0, 4);

  return (
    <main className="page section">
      <div className="container">
        <a className="back-link" href="#menu">← Back to menu</a>

        <div className="dish-page">
          <img
            src={item.image || placeholderFor(item.category)}
            alt={item.name}
            onError={e => { if (!e.currentTarget.src.endsWith(PLACEHOLDER_IMAGE)) e.currentTarget.src = PLACEHOLDER_IMAGE; }}
          />

          <div>
            <span className="eyebrow">{catEmoji[item.category]} {item.category}</span>
            <h1 style={{ fontSize: "clamp(2rem, 4vw, 3rem)", marginBottom: "12px" }}>{item.name}</h1>

            <div className="dish-meta">
              <span className="dish-price">₹{item.price}</span>
              {item.popular && !unavailable && <span className="popular-badge">Popular</span>}
              {unavailable && <span className="popular-badge sold-out">Sold out today</span>}
            </div>

            <p style={{ lineHeight: 1.7, color: "var(--muted)" }}>{item.description}</p>
            <DishTags item={item} />

            <p style={{ marginTop: "24px", fontSize: "0.9rem", color: "var(--muted)" }}>
              Prices are in rupees and may change. Ask the team about today's availability.
            </p>

            <div className="hero-actions" style={{ marginTop: "32px" }}>
              <button className="btn-red" onClick={() => setView("contact")}>Reserve a Table</button>
            </div>
          </div>
        </div>

        {related.length > 0 && (
          <section style={{ marginTop: "72px" }} aria-labelledby="related-title">
            <h2 id="related-title" style={{ fontSize: "1.6rem", marginBottom: "24px" }}>
              More {item.category.replace(/\b\w/g, c => c.toUpperCase()).replace(/-/g, " ")}
            </h2>
            <div className="card-grid">
              {related.map(r => <MenuCard key={r.id} item={r} />)}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
