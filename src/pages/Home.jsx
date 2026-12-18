/**
 * Home.jsx — landing page.
 * Sections: hero, why-us strip, popular dishes (category filter), about strip.
 */
import { useMemo, useState } from "react";
import { Flame, Zap, Leaf, BadgeIndianRupee, ArrowRight, CalendarCheck, Sparkles } from "lucide-react";
import { MenuCard } from "../components/MenuCard.jsx";
import { DishTags } from "../components/DishTags.jsx";
import { OpenBadge } from "../components/OpenBadge.jsx";
import { useApp } from "../store/AppStore.jsx";
import { categories, catEmoji, placeholderFor } from "../constants.js";

const WHY_ITEMS = [
  { Icon: Flame,            title: "Made to Order",     desc: "Cooked when you order, not kept warm." },
  { Icon: Zap,              title: "Quick Service",     desc: "Ask the team for a rough wait time at the counter." },
  { Icon: Leaf,             title: "Fresh Ingredients", desc: "Vegetables and dairy bought fresh, most days." },
  { Icon: BadgeIndianRupee, title: "Fair Prices",       desc: "Good food at prices students and families can afford." },
];

export default function Home({ setView }) {
  const { menu, settings, loading, error, retry } = useApp();
  const [homeCat, setHomeCat] = useState("all");

  // Today's special: the dish the owner picked in the dashboard, if it is on the menu today
  const special = useMemo(
    () => menu.find(i => i.id === settings.special && i.available !== false) || null,
    [menu, settings.special]
  );

  // Popular dishes, optionally filtered by category, capped at six
  const featured = useMemo(() => {
    const popular = menu.filter(i => i.popular && i.available !== false);
    const list = homeCat === "all" ? popular : popular.filter(i => i.category === homeCat);
    return list.slice(0, 6);
  }, [homeCat, menu]);

  return (
    <main>

      {/* ── HERO ── */}
      <section className="hero">
        <div className="hero-bg" />
        <div className="hero-bg-img" role="img" aria-label="Restaurant hero image (placeholder)" />
        <div className="hero-glow" />
        <div className="container" style={{ position: "relative", zIndex: 1 }}>
          <div className="hero-content">
            <span className="eyebrow">Food Menu · Sardarpura, Jodhpur</span>
            <div style={{ marginBottom: "20px" }}><OpenBadge /></div>
            <h1>Good Food,<br /><span>Served Hot.</span></h1>
            <p>Snacks, main course, Chinese, South Indian, desserts and drinks. Come in, or call to reserve a table.</p>
            <div className="hero-actions">
              <button className="btn-red" onClick={() => setView("menu")}>
                <span>View Full Menu</span>
                <ArrowRight size={18} aria-hidden="true" />
              </button>
              <button className="btn-ghost" onClick={() => setView("contact")}>
                <CalendarCheck size={18} aria-hidden="true" />
                <span>Reserve a Table</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ── TODAY'S SPECIAL (only when the owner picks one) ── */}
      {special && (
        <section className="section" aria-labelledby="special-title">
          <div className="container">
            <div className="special-card">
              <img
                src={special.image || placeholderFor(special.category)}
                alt=""
                onError={e => { e.currentTarget.src = "/placeholders/dish-default.svg"; }}
              />
              <div>
                <span className="eyebrow"><Sparkles size={14} aria-hidden="true" /> Today&apos;s special</span>
                <h2 id="special-title" style={{ fontSize: "clamp(1.8rem, 3.5vw, 2.6rem)", marginBottom: "12px" }}>
                  <a href={`#dish/${special.id}`}>{special.name}</a>
                </h2>
                <p style={{ color: "var(--muted)", lineHeight: 1.7 }}>{special.description}</p>
                <p style={{ margin: "16px 0", fontWeight: 800, color: "var(--red)", fontSize: "1.3rem" }}>₹{special.price}</p>
                <DishTags item={special} />
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ── WHY US ── */}
      <section className="why-strip">
        <div className="container why-grid">
          {WHY_ITEMS.map((item) => {
            const Icon = item.Icon;
            return (
              <div className="why-item" key={item.title}>
                <span className="why-icon" aria-hidden="true"><Icon size={22} /></span>
                <div><h3>{item.title}</h3><p>{item.desc}</p></div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ── POPULAR DISHES ── */}
      <section className="section">
        <div className="container">
          <div className="section-header">
            <div>
              <span className="eyebrow">Popular Dishes</span>
              <h2>Most Ordered</h2>
              <p>A few dishes people ask for most often.</p>
            </div>
            <button className="btn-ghost" onClick={() => setView("menu")}>See All →</button>
          </div>

          <div className="category-tabs" style={{ marginBottom: "32px" }} role="group" aria-label="Filter popular dishes">
            {categories.slice(0, 5).map(cat => (
              <button
                key={cat}
                className={homeCat === cat ? "selected" : ""}
                aria-pressed={homeCat === cat}
                onClick={() => setHomeCat(cat)}
              >
                {catEmoji[cat]} {cat}
              </button>
            ))}
          </div>

          {error && (
            <div className="notice notice-error" role="alert">
              <span>{error}</span>
              <button className="btn-ghost" onClick={retry}>Try again</button>
            </div>
          )}

          {loading && !error && <div className="card-grid" aria-busy="true">{[0, 1, 2].map(i => <div key={i} className="menu-card skeleton" />)}</div>}

          {!loading && !error && (
            featured.length > 0
              ? <div className="card-grid">{featured.map(item => <MenuCard key={item.id} item={item} />)}</div>
              : (
                <div className="empty-state">
                  <p>No popular dishes in this category yet.</p>
                  <button className="btn-ghost" style={{ marginTop: "16px" }} onClick={() => setHomeCat("all")}>Show all</button>
                </div>
              )
          )}
        </div>
      </section>

      {/* ── ABOUT ── */}
      <section className="about-strip section">
        <div className="container about-grid">
          <img src="/photos/about.jpg" alt="Our kitchen and dining counter" />
          <div className="about-text">
            <span className="eyebrow">About Us</span>
            <h2>Our Kitchen</h2>
            <p>A neighbourhood restaurant in Sardarpura. We cook the menu every day, in small batches, and we keep the prices simple.</p>
            <ul>
              <li>Dishes made to order</li>
              <li>Vegetarian menu</li>
              <li>Dine in, or call ahead to reserve</li>
            </ul>
            <button className="btn-red" style={{ marginTop: "32px" }} onClick={() => setView("contact")}>Visit Us</button>
          </div>
        </div>
      </section>

    </main>
  );
}
