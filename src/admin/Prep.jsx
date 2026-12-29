/** Tomorrow's prep: likely plates from the same weekday in past weeks, and what to buy to cook them. */
import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api.js";
import { useApp } from "../store/AppStore.jsx";
import { printReport } from "./print.js";

const tomorrow = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(Date.now() + 86400_000);
const round = n => Math.round(n * 100) / 100;
const RUSH = [[1, "Normal day"], [1.25, "Busy: festival or weekend rush (+25%)"], [1.5, "Very busy (+50%)"], [0.75, "Quiet: rain or holiday (-25%)"]];

export function Prep() {
  const { settings } = useApp();
  const [day, setDay] = useState(tomorrow);
  const [rush, setRush] = useState(1);
  const [data, setData] = useState(null);
  const [changed, setChanged] = useState({}); // dish id → portions typed by the cook
  const [error, setError] = useState("");

  const load = useCallback(() => {
    api(`/admin/prep?day=${day}`).then(d => { setData(d); setChanged({}); setError(""); }).catch(e => setError(e.message));
  }, [day]);
  useEffect(load, [load]);

  const dishes = (data?.dishes || []).map(d => ({ ...d, plan: changed[d.id] ?? Math.ceil(d.portions * rush) }));
  const need = new Map();
  for (const l of data?.lines || []) {
    const plan = dishes.find(d => d.id === l.dish_id)?.plan;
    if (plan) need.set(l.item_id, (need.get(l.item_id) || 0) + l.qty * plan);
  }
  const stock = (data?.items || []).filter(i => need.has(i.id))
    .map(i => ({ ...i, needed: round(need.get(i.id)), buy: round(Math.max(0, need.get(i.id) - i.quantity)) }))
    .sort((a, b) => b.buy - a.buy);
  const buy = stock.filter(i => i.buy > 0);
  const noRecipe = dishes.filter(d => !(data?.lines || []).some(l => l.dish_id === d.id)).length;
  const message = `${settings.name}: shopping for ${day}\n${buy.map(i => `• ${i.name}: ${i.buy} ${i.unit}`).join("\n")}`;

  return (
    <section className="an">
      {error && <p className="notice bad" role="alert">{error}</p>}
      <div className="an-bar">
        <label className="prep-pick">Prepare for <input className="input" type="date" value={day} onChange={e => e.target.value && setDay(e.target.value)} /></label>
        <label className="prep-pick">Expected <select className="input" value={rush} onChange={e => { setRush(Number(e.target.value)); setChanged({}); }}>{RUSH.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <p>{data && (data.weeks ? `Average of ${data.weeks} earlier ${data.weekday}${data.weeks > 1 ? "s" : ""}` : "No earlier sales on this weekday yet")}</p>
      </div>
      {data && !data.weeks && <p className="empty">Once orders are marked paid on a {data.weekday}, the plan for the next one appears here.</p>}
      {dishes.length > 0 && <div className="an-grid">
        <figure className="an-panel">
          <div className="an-head"><figcaption>Portions to prepare</figcaption><span>Change any number</span></div>
          <div className="table-wrap" tabIndex={0} role="region" aria-label="Portions to prepare"><table className="admin-table">
            <thead><tr><th>Dish</th><th>Portions</th></tr></thead>
            <tbody>{dishes.map(d => (
              <tr key={d.id}><td>{d.name}</td><td><input className="input prep-qty" type="number" min="0" aria-label={`Portions of ${d.name}`} value={d.plan} onChange={e => setChanged(c => ({ ...c, [d.id]: Math.max(0, Number(e.target.value) || 0) }))} /></td></tr>
            ))}</tbody>
          </table></div>
          <button type="button" className="btn ghost small" onClick={() => printReport(`Kitchen prep for ${day}`, dishes.map(d => ({ dish: d.name, portions: d.plan })), settings.name, { withTotals: false, image: settings.logo_url })}>Print for the kitchen</button>
        </figure>
        <figure className="an-panel">
          <div className="an-head"><figcaption>Shopping list</figcaption><span>Compared with your stock</span></div>
          {stock.length === 0 ? <p className="empty">Add recipes in Back office, Recipes, to see which ingredients you need.</p> : <>
            <div className="table-wrap" tabIndex={0} role="region" aria-label="Ingredients needed"><table className="admin-table">
              <thead><tr><th>Ingredient</th><th>Need</th><th>In stock</th><th>Buy</th></tr></thead>
              <tbody>{stock.map(i => <tr key={i.id}><td>{i.name}</td><td>{i.needed} {i.unit}</td><td>{round(i.quantity)}</td><td className={i.buy ? "low-stock" : ""}>{i.buy || "Enough"}</td></tr>)}</tbody>
            </table></div>
            {buy.length > 0 && <a className="btn small" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(message)}`}>Send list on WhatsApp</a>}
          </>}
          {noRecipe > 0 && <p className="hint">{noRecipe} of these dishes have no recipe, so their ingredients are not counted.</p>}
        </figure>
      </div>}
    </section>
  );
}
