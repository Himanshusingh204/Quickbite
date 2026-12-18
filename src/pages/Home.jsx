/**
 * Home.jsx — landing page.
 * Sections: 2-column hero showcase, why-us strip, category visual explorer,
 * popular dishes, dining guide, and about strip.
 */
import { useMemo, useState } from "react";
import {
  Flame,
  Zap,
  Leaf,
  BadgeIndianRupee,
  ArrowRight,
  CalendarCheck,
  Sparkles,
  Clock,
  Users,
  ShieldCheck,
} from "lucide-react";
import { MenuCard } from "../components/MenuCard.jsx";
import { DishTags } from "../components/DishTags.jsx";
import { OpenBadge } from "../components/OpenBadge.jsx";
import { useApp } from "../store/AppStore.jsx";
import { categories, catEmoji, placeholderFor } from "../constants.js";

const WHY_ITEMS = [
  { Icon: Flame,            title: "Made to Order",     desc: "Cooked fresh when you order, never kept sitting warm." },
  { Icon: Zap,              title: "Quick Counter Service", desc: "Ask our team for live prep times at the counter." },
  { Icon: Leaf,             title: "Fresh Ingredients", desc: "Vegetables, paneer, and dairy sourced fresh daily." },
  { Icon: BadgeIndianRupee, title: "Honest Prices",     desc: "Generous portions priced fairly for students & families." },
];

const CATEGORY_CARDS = [
  { id: "snacks",       label: "Snacks & Tandoor", img: "/photos/paneer-tikka.jpg",   note: "Paneer Tikka, Kebabs" },
  { id: "main-course",  label: "Main Course",      img: "/photos/dal-makhani.jpg",    note: "Dal Makhani, Biryanis" },
  { id: "chinese",      label: "Indo-Chinese",     img: "/photos/chili-paneer.jpg",   note: "Chili Paneer, Noodles" },
  { id: "south-indian", label: "South Indian",     img: "/photos/butter-dosa.jpg",    note: "Masala Dosa, Idli" },
  { id: "fast-food",    label: "Fast Food",        img: "/photos/veg-burger.jpg",     note: "Burgers, Pizzas, Momos" },
  { id: "desserts",     label: "Desserts",         img: "/photos/kesar-rasmalai.jpg", note: "Rasmalai, Halwa" },
  { id: "drinks",       label: "Drinks & Shakes",  img: "/photos/hazelnut-frappe.jpg",note: "Frappes, Mojito, Lassi" },
];

export default function Home({ setView }) {
  const { menu, settings, loading, error, retry } = useApp();
  const [homeCat, setHomeCat] = useState("all");

  const special = useMemo(
    () => menu.find(i => i.id === settings.special && i.available !== false) || null,
    [menu, settings.special]
  );

  const featured = useMemo(() => {
    const popular = menu.filter(i => i.popular && i.available !== false);
    const list = homeCat === "all" ? popular : popular.filter(i => i.category === homeCat);
    return list.slice(0, 6);
  }, [homeCat, menu]);

  return (
    <main>

      {/* ── HERO (2-column balanced showcase) ── */}
      <section className="hero">
        <div className="hero-bg" />
        <div className="hero-bg-img" role="img" aria-label="Freshly prepared Indian and multi-cuisine dishes" />
        <div className="hero-glow" />
        <div className="container hero-grid">
          <div className="hero-content">
            <span className="eyebrow">Sardarpura, Jodhpur</span>
            <div style={{ marginBottom: "18px" }}><OpenBadge /></div>
            <h1>Good Food,<br /><span>Served Hot.</span></h1>
            <p className="hero-lead">
              Handcrafted Indian curries, sizzling tandoori snacks, crispy dosas, Indo-Chinese, and desserts — cooked to order every day.
            </p>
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

            <div className="hero-stats">
              <div className="stat">
                <b>{menu.length || 31}+</b>
                <span>Fresh Dishes</span>
              </div>
              <div className="stat">
                <b>7</b>
                <span>Cuisines</span>
              </div>
              <div className="stat">
                <b>10–11</b>
                <span>Daily Hours</span>
              </div>
            </div>
          </div>

          <div className="hero-showcase" aria-hidden="true">
            <div className="showcase-main">
              <img src="/photos/paneer-tikka.jpg" alt="" />
              <div className="showcase-pill">
                <span className="showcase-tag">Chef&apos;s Favourite</span>
                <strong>Classic Paneer Tikka · ₹320</strong>
              </div>
            </div>
            <div className="showcase-sub">
              <div className="showcase-mini">
                <img src="/photos/dal-makhani.jpg" alt="" />
                <span>Dal Makhani</span>
              </div>
              <div className="showcase-mini">
                <img src="/photos/butter-dosa.jpg" alt="" />
                <span>Masala Dosa</span>
              </div>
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
                <p style={{ margin: "16px 0", fontWeight: 800, color: "var(--orange)", fontSize: "1.35rem" }}>₹{special.price}</p>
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

      {/* ── BROWSE BY CUISINE (Visual Photo Cards) ── */}
      <section className="section">
        <div className="container">
          <div className="section-header">
            <div>
              <span className="eyebrow">Cuisines</span>
              <h2>Explore Our Kitchen</h2>
              <p>Tap any category to jump straight to those dishes.</p>
            </div>
            <button className="btn-ghost" onClick={() => setView("menu")}>Full Menu <ArrowRight size={16} aria-hidden="true" /></button>
          </div>

          <div className="cat-showcase">
            {CATEGORY_CARDS.map((c) => (
              <button
                key={c.id}
                className="cat-photo-card"
                onClick={() => setView("menu")}
              >
                <img src={c.img} alt="" loading="lazy" />
                <div className="cat-photo-overlay">
                  <strong>{c.label}</strong>
                  <span>{c.note}</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ── POPULAR DISHES ── */}
      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="section-header">
            <div>
              <span className="eyebrow">Popular Dishes</span>
              <h2>Most Ordered</h2>
              <p>A few dishes people ask for most often.</p>
            </div>
            <button className="btn-ghost" onClick={() => setView("menu")}>See All <ArrowRight size={16} aria-hidden="true" /></button>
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

      {/* ── DINING GUIDE (Useful Guest Info) ── */}
      <section className="section" style={{ paddingTop: 0 }}>
        <div className="container">
          <div className="info-banner-grid">
            <article className="info-card">
              <span className="value-icon" aria-hidden="true"><ShieldCheck size={22} /></span>
              <h3>Dietary &amp; Spice Guide</h3>
              <p>Every dish shows a clear Vegetarian mark and spice rating from Mild to Extra Hot. Use the Veg-only filter on the Menu page anytime.</p>
            </article>
            <article className="info-card">
              <span className="value-icon" aria-hidden="true"><Clock size={22} /></span>
              <h3>Opening Hours &amp; Fresh Stock</h3>
              <p>{settings.hours || "Open daily 10:00 AM – 11:00 PM"}. Sold-out items reset automatically at opening time each morning.</p>
            </article>
            <article className="info-card">
              <span className="value-icon" aria-hidden="true"><Users size={22} /></span>
              <h3>Family &amp; Group Tables</h3>
              <p>Planning dinner with friends or family? Send a table request for 1 to 50 guests and we will call to confirm your seating.</p>
            </article>
          </div>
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
              <li>Mostly vegetarian menu with clear spice levels</li>
              <li>Dine in, or call ahead to reserve</li>
            </ul>
            <div className="hero-actions" style={{ marginTop: "28px" }}>
              <button className="btn-red" onClick={() => setView("contact")}>Visit Us</button>
              <button className="btn-ghost" onClick={() => setView("about")}>Our Story</button>
            </div>
          </div>
        </div>
      </section>

    </main>
  );
}
