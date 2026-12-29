/** The menu a guest orders from: search, veg filter, cuisine chips and big add buttons. */
import { useState } from "react";
import { PiMinus, PiPlus, PiMagnifyingGlass } from "react-icons/pi";
import { t } from "../lib/i18n.js";
import { categories, labelFor, placeholderFor, thumb } from "../constants.js";
import { fallback } from "../components/MenuCard.jsx";
import { Link } from "../lib/router.jsx";
import { useStore, cartStore, changeQty } from "../store/cart.js";

export function Stepper({ id, name, qty }) {
  return (
    <div className="stepper">
      <button type="button" onClick={() => changeQty(id, -1)} aria-label={`One less ${name}`}><PiMinus aria-hidden="true" /></button>
      <b aria-live="polite">{qty}</b>
      <button type="button" onClick={() => changeQty(id, 1)} aria-label={`One more ${name}`}><PiPlus aria-hidden="true" /></button>
    </div>
  );
}

export function OrderMenu({ menu, loading }) {
  const cart = useStore(cartStore);
  const [category, setCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [vegOnly, setVegOnly] = useState(false);
  const q = search.trim().toLowerCase();
  const shown = menu.filter(d =>
    (category === "all" || d.category === category) &&
    (!vegOnly || d.veg !== false) &&
    (!q || `${d.name} ${d.description}`.toLowerCase().includes(q)));
  const groups = categories.slice(1).map(c => [c, shown.filter(d => d.category === c)]).filter(([, list]) => list.length);

  return (
    <div className="om">
      <div className="om-tools">
        <div className="om-find">
          <label className="om-search">
            <PiMagnifyingGlass aria-hidden="true" />
            <input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder={t("Search a dish")} aria-label={t("Search a dish")} />
          </label>
          <button type="button" className="om-veg" aria-pressed={vegOnly} onClick={() => setVegOnly(v => !v)}><span className="veg-mark is-veg" aria-hidden="true" /> {t("Veg only")}</button>
        </div>
        <div className="chips" role="group" aria-label="Cuisine">
          {categories.map(c => <button key={c} type="button" aria-pressed={category === c} onClick={() => setCategory(c)}>{labelFor(c)}</button>)}
        </div>
      </div>

      {loading && !menu.length && <ul className="om-list">{[0, 1, 2, 3].map(i => <li key={i} className="skeleton skeleton-row" aria-hidden="true" />)}</ul>}
      {!loading && !groups.length && (
        <p className="om-none">{t("No dish matches that.")} <button type="button" className="btn ghost small" onClick={() => { setSearch(""); setCategory("all"); setVegOnly(false); }}>{t("Show everything")}</button></p>
      )}

      {groups.map(([c, list]) => (
        <section key={c} aria-label={labelFor(c)}>
          <h2 className="om-group">{labelFor(c)}</h2>
          <ul className="om-list">
            {list.map(d => (
              <li key={d.id} className={d.available === false ? "is-off" : cart[d.id] ? "is-picked" : ""}>
                <div className="om-text">
                  <span className={`veg-mark ${d.veg !== false ? "is-veg" : "is-nonveg"}`} role="img" aria-label={d.veg !== false ? "Vegetarian" : "Non-vegetarian"} />
                  <h3><Link to={`/dish/${d.id}`}>{d.name}</Link></h3>
                  <strong>₹{d.price}</strong>
                  <p>{d.description}</p>
                </div>
                <div className="om-shot">
                  <img src={thumb(d.image) || placeholderFor(d.category)} alt="" loading="lazy" onError={fallback} />
                  {d.available === false ? <span className="flag off">{t("Sold out")}</span>
                    : cart[d.id] ? <Stepper id={d.id} name={d.name} qty={cart[d.id]} />
                      : <button type="button" className="om-add" onClick={() => changeQty(d.id, 1)} aria-label={`Add ${d.name}`}>{t("Add")} <PiPlus aria-hidden="true" /></button>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** The picked dishes, the same in every cart: photo, name, quantity and line total. */
export function CartLines({ lines }) {
  return (
    <ul className="cart-lines">
      {lines.map(l => (
        <li key={l.id}>
          <img src={thumb(l.image) || placeholderFor(l.category)} alt="" width="60" height="60" onError={fallback} />
          <span><b>{l.name}</b><small>{t("₹{price} each", { price: l.price })}</small></span>
          <Stepper id={l.id} name={l.name} qty={l.qty} />
          <strong>₹{l.qty * l.price}</strong>
        </li>
      ))}
    </ul>
  );
}
