/**
 * Menu.jsx — full menu page: search, category filter, result count, loading and error states.
 */
import { useMemo, useState } from "react";
import { Search, Printer, UtensilsCrossed } from "lucide-react";
import { MenuCard } from "../components/MenuCard.jsx";
import { useApp } from "../store/AppStore.jsx";
import { categories, catEmoji } from "../constants.js";

export default function MenuPage() {
  const { menu, loading, error, retry } = useApp();
  const [category, setCategory] = useState("all");
  const [search, setSearch]     = useState("");
  const [vegOnly, setVegOnly]   = useState(false);

  const filtered = useMemo(() => {
    let result = category === "all" ? menu : menu.filter(i => i.category === category);
    if (vegOnly) result = result.filter(i => i.veg !== false);
    const q = search.trim().toLowerCase();
    if (q) {
      result = result.filter(i =>
        i.name.toLowerCase().includes(q) ||
        i.description.toLowerCase().includes(q)
      );
    }
    return result;
  }, [category, menu, search, vegOnly]);

  return (
    <main className="page section">
      <div className="container">

        <div className="section-header">
          <div>
            <span className="eyebrow">Full Menu</span>
            <h2>Everything We Serve</h2>
            <p>{loading ? "Loading dishes…" : `${menu.length} dishes across all categories.`}</p>
          </div>
        </div>

        {error && (
          <div className="notice notice-error" role="alert">
            <span>{error}</span>
            <button className="btn-ghost" onClick={retry}>Try again</button>
          </div>
        )}

        <div className="search-bar-wrap">
          <Search size={18} className="search-icon" aria-hidden="true" />
          <label htmlFor="menu-search" className="sr-only">Search dishes</label>
          <input
            id="menu-search"
            className="search-bar"
            type="search"
            placeholder="Search dishes, e.g. paneer, dosa, burger"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          {search && (
            <button className="search-clear" onClick={() => setSearch("")} aria-label="Clear search">✕</button>
          )}
        </div>

        <div className="filter-row">
          <button
            className="btn-ghost small"
            aria-pressed={vegOnly}
            onClick={() => setVegOnly(v => !v)}
          >
            <span className="veg-mark is-veg" aria-hidden="true" style={{ marginRight: 8, verticalAlign: "middle" }} />
            Vegetarian only
          </button>
          <button className="btn-ghost small" onClick={() => window.print()}>
            <Printer size={15} aria-hidden="true" />
            <span>Print or save as PDF</span>
          </button>
        </div>

        <div className="category-tabs" role="group" aria-label="Filter by category">
          {categories.map(cat => (
            <button
              key={cat}
              className={category === cat ? "selected" : ""}
              aria-pressed={category === cat}
              onClick={() => setCategory(cat)}
            >
              {catEmoji[cat]} {cat}
            </button>
          ))}
        </div>

        {!loading && (
          <p className="result-count">
            Showing <strong>{filtered.length}</strong> dishes{search.trim() && ` for "${search.trim()}"`}
          </p>
        )}

        {loading && <div className="card-grid" aria-busy="true">{[0, 1, 2].map(i => <div key={i} className="menu-card skeleton" />)}</div>}

        {!loading && filtered.length > 0 && (
          <div className="card-grid">{filtered.map(item => <MenuCard key={item.id} item={item} />)}</div>
        )}

        {!loading && !error && filtered.length === 0 && (
          <div className="empty-state">
            <p style={{ marginBottom: "8px", opacity: 0.7 }}><UtensilsCrossed size={40} aria-hidden="true" /></p>
            <h3>No dishes found</h3>
            <p>Try a different search term or category.</p>
            <button className="btn-ghost" style={{ marginTop: "20px" }} onClick={() => { setSearch(""); setCategory("all"); }}>
              Clear filters
            </button>
          </div>
        )}

      </div>
    </main>
  );
}
