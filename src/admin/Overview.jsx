/**
 * Overview.jsx — at-a-glance numbers for the owner.
 */
import { useMemo } from "react";
import { useApp } from "../store/AppStore.jsx";
import { categories } from "../constants.js";

export function Overview() {
  const { menu } = useApp();

  const stats = useMemo(() => ({
    total: menu.length,
    popular: menu.filter(i => i.popular).length,
    soldOut: menu.filter(i => i.available === false).length,
    avgPrice: menu.length ? Math.round(menu.reduce((s, i) => s + i.price, 0) / menu.length) : 0,
  }), [menu]);

  const perCategory = useMemo(() => {
    const cats = categories.filter(c => c !== "all");
    const counts = Object.fromEntries(cats.map(c => [c, menu.filter(i => i.category === c).length]));
    const max = Math.max(1, ...Object.values(counts));
    return cats.map(c => ({ cat: c, count: counts[c], pct: Math.round((counts[c] / max) * 100) }));
  }, [menu]);

  return (
    <section aria-label="Overview">
      <div className="stat-cards">
        <Card label="Dishes" value={stats.total} />
        <Card label="Popular" value={stats.popular} />
        <Card label="Sold out" value={stats.soldOut} />
        <Card label="Average price" value={`₹${stats.avgPrice}`} />
      </div>

      <h3 className="admin-subtitle">Dishes per category</h3>
      <ul className="bar-list">
        {perCategory.map(({ cat, count, pct }) => (
          <li key={cat}>
            <span className="bar-label">{cat}</span>
            <span className="bar-track" aria-hidden="true"><span className="bar-fill" style={{ width: `${pct}%` }} /></span>
            <span className="bar-count">{count}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Card({ label, value }) {
  return (
    <div className="stat-card">
      <span className="stat-card-value">{value}</span>
      <span className="stat-card-label">{label}</span>
    </div>
  );
}
