/** The full menu with search, cuisine, diet, heat, price and saved filters, grouped by cuisine. */
import { t } from "../lib/i18n.js";
import { useMemo, useState } from "react";
import { PiMagnifyingGlass, PiPrinter, PiSlidersHorizontal, PiX, PiQrCode } from "react-icons/pi";
import { PageHead } from "../components/PageHead.jsx";
import { MenuCard } from "../components/MenuCard.jsx";
import { QrModal } from "../components/QrModal.jsx";
import { HowSteps } from "../components/CartBar.jsx";
import { useApp } from "../store/AppStore.jsx";
import { useStore, savedStore } from "../store/cart.js";
import { Link } from "../lib/router.jsx";
import { categories, labelFor } from "../constants.js";

const START = { search: "", category: "all", diet: "any", heat: "any", max: 0, sort: "popular", saved: false, popular: false, available: false };
const SORTS = { low: (a, b) => a.price - b.price, high: (a, b) => b.price - a.price, name: (a, b) => a.name.localeCompare(b.name) };

export default function MenuPage() {
  const { menu, settings, loading, error, retry } = useApp();
  const saved = useStore(savedStore);
  const [f, setF] = useState(() => {
    const q = new URLSearchParams(window.location.search);
    const c = q.get("c");
    return { ...START, category: categories.includes(c) ? c : "all", saved: q.has("saved") };
  });
  const [open, setOpen] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const set = (key, value) => setF(x => ({ ...x, [key]: value }));
  const top = Math.max(100, ...menu.map(d => d.price));

  // Everything except the cuisine, so each cuisine button can show how many dishes it would give
  const pool = useMemo(() => {
    const q = f.search.trim().toLowerCase();
    return menu.filter(d =>
      (!q || `${d.name} ${d.description} ${d.ingredients || ""}`.toLowerCase().includes(q)) &&
      (f.diet === "any" || (f.diet === "veg") === (d.veg !== false)) &&
      (f.heat === "any" || (f.heat === "mild" ? d.spice <= 1 : d.spice >= 2)) &&
      (!f.max || d.price <= f.max) &&
      (!f.saved || saved.includes(d.id)) && (!f.popular || d.popular) && (!f.available || d.available !== false));
  }, [menu, f, saved]);

  const shown = useMemo(() => {
    const list = f.category === "all" ? pool : pool.filter(d => d.category === f.category);
    return SORTS[f.sort] ? [...list].sort(SORTS[f.sort]) : list;
  }, [pool, f.category, f.sort]);

  // Grouped by cuisine unless the visitor asked for a price or name order
  const groups = !SORTS[f.sort] && f.category === "all"
    ? categories.slice(1).map(c => [c, shown.filter(d => d.category === c)]).filter(g => g[1].length)
    : [[f.category, shown]];

  const active = [
    f.search && ["search", `“${f.search}”`], f.diet !== "any" && ["diet", f.diet === "veg" ? "Vegetarian" : "Non-vegetarian"],
    f.heat !== "any" && ["heat", f.heat === "mild" ? "Mild" : "Spicy"], f.max && ["max", `Up to ₹${f.max}`],
    f.saved && ["saved", "Saved"], f.popular && ["popular", "Popular"], f.available && ["available", "Available today"],
  ].filter(Boolean);

  return (
    <>
      <PageHead image="/photos/gallery/spices.jpg" title={t("The menu")}>
        <p>{t("Prices are in rupees. A green square marks vegetarian food.")}</p>
        <div className="actions">
          <button type="button" className="btn marigold" onClick={() => setShowQr(true)}><PiQrCode size={18} aria-hidden="true" /> {t("Show Menu QR")}</button>
          <Link to="/order" className="btn light">{t("Go to order page")}</Link>
          <Link to="/print-menu" className="btn light"><PiPrinter size={18} aria-hidden="true" /> {t("Print")}</Link>
        </div>
      </PageHead>
      {showQr && <QrModal path="/menu" title={`${settings.name} menu QR`} onClose={() => setShowQr(false)} />}

      <div className="filter-bar">
        <div className="wrap">
          <div className="filters">
            <label className="search">
              <PiMagnifyingGlass size={18} aria-hidden="true" /><span className="sr-only">Search dishes or ingredients</span>
              <input type="search" placeholder={t("Search a dish or ingredient")} value={f.search} onChange={e => set("search", e.target.value)} />
            </label>
            <label><span className="sr-only">Sort by</span>
              <select value={f.sort} onChange={e => set("sort", e.target.value)}>
                <option value="popular">{t("By cuisine")}</option><option value="low">{t("Price: low to high")}</option>
                <option value="high">{t("Price: high to low")}</option><option value="name">{t("Name: A to Z")}</option>
              </select>
            </label>
            <button type="button" className="btn ghost small" onClick={() => setShowQr(true)}>
              <PiQrCode size={18} aria-hidden="true" /> QR
            </button>
            <button className="btn ghost small" aria-expanded={open} aria-controls="more-filters" onClick={() => setOpen(o => !o)}>
              <PiSlidersHorizontal size={18} aria-hidden="true" /> {t("Filters")}{active.length ? ` (${active.length})` : ""}
            </button>
          </div>
          {open && (
            <div id="more-filters" className="more-filters">
              <fieldset><legend>{t("Diet")}</legend>
                {[["any", t("Any")], ["veg", t("Vegetarian")], ["nonveg", t("Non-vegetarian")]].map(([v, l]) => <label key={v} className="check"><input type="radio" name="diet" checked={f.diet === v} onChange={() => set("diet", v)} /> {l}</label>)}
              </fieldset>
              <fieldset><legend>{t("Heat")}</legend>
                {[["any", t("Any")], ["mild", t("Mild")], ["hot", t("Spicy")]].map(([v, l]) => <label key={v} className="check"><input type="radio" name="heat" checked={f.heat === v} onChange={() => set("heat", v)} /> {l}</label>)}
              </fieldset>
              <fieldset><legend>Price up to ₹{f.max || top}</legend>
                <input type="range" min="80" max={top} step="10" value={f.max || top} aria-label="Highest price" onChange={e => set("max", Number(e.target.value) >= top ? 0 : Number(e.target.value))} />
              </fieldset>
              <fieldset><legend>{t("Show only")}</legend>
                <label className="check"><input type="checkbox" checked={f.popular} onChange={e => set("popular", e.target.checked)} /> {t("Popular")}</label>
                <label className="check"><input type="checkbox" checked={f.available} onChange={e => set("available", e.target.checked)} /> {t("Available today")}</label>
                <label className="check"><input type="checkbox" checked={f.saved} onChange={e => set("saved", e.target.checked)} /> Saved ({saved.length})</label>
              </fieldset>
            </div>
          )}
          <div className="chips" role="group" aria-label="Filter by cuisine">
            {categories.map(c => (
              <button key={c} aria-pressed={f.category === c} onClick={() => set("category", c)}>
                {labelFor(c)} <small>{c === "all" ? pool.length : pool.filter(d => d.category === c).length}</small>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="wrap menu-body">
        {active.length > 0 && (
          <p className="active-filters">
            {active.map(([key, label]) => <button key={key} onClick={() => set(key, START[key])} aria-label={`Remove filter ${label}`}>{label} <PiX size={14} aria-hidden="true" /></button>)}
            <button className="clear" onClick={() => setF(START)}>{t("Clear all")}</button>
          </p>
        )}
        {!loading && !error && <HowSteps steps={["Tap Add to cart on the dishes you like", "Tap View cart at the bottom", "Send it from your table or with a booking"]} />}
        {error && <div className="notice bad" role="alert">{error} <button className="btn small" onClick={retry}>Try again</button></div>}
        {!loading && !error && <p className="count" role="status">{t(shown.length === 1 ? "{n} dish" : "{n} dishes", { n: shown.length })}</p>}
        {loading && <div className="dish-grid" aria-busy="true">{[0, 1, 2, 3, 4, 5, 6, 7].map(i => <div key={i} className="dish skeleton" />)}</div>}
        {!loading && shown.length > 0 && groups.map(([c, list]) => (
          <section key={c} aria-label={labelFor(c)}>
            <h2 className="group-title">{labelFor(c)} <small>{list.length}</small>{c !== "all" && <Link to={`/cuisine/${c}`} className="text-link">{t("Open page")}</Link>}</h2>
            <div className="dish-grid">{list.map(d => <MenuCard key={d.id} item={d} />)}</div>
          </section>
        ))}
        {!loading && !error && shown.length === 0 && (
          <div className="center pad"><h2>{t("No dishes match")}</h2><button className="btn" onClick={() => setF(START)}>{t("Clear all filters")}</button></div>
        )}
      </div>
    </>
  );
}
