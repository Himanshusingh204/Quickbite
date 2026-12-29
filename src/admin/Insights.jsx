/** How trade is going (charts and dish profit), and what guests say. */
import { useEffect, useState } from "react";
import { PiStarFill, PiChatCircleText } from "react-icons/pi";
import { api } from "../lib/api.js";
import { useList } from "./Inbox.jsx";
import { useApp } from "../store/AppStore.jsx";
import { ExportBar } from "./ExportBar.jsx";
import { Panel, Columns, Ranked, dayColumns } from "./Charts.jsx";
import { useTable } from "./useTable.jsx";
import { labelFor } from "../constants.js";

const rupees = n => `₹${Math.round(n || 0).toLocaleString("en-IN")}`;
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function Change({ now, before }) {
  if (!before) return <small>No earlier period to compare</small>;
  const pct = Math.round(((now - before) / before) * 100);
  return <small className={pct < 0 ? "down" : "up"}>{pct < 0 ? "▼" : "▲"} {Math.abs(pct)}% on the period before</small>;
}

function DishTable({ rows, period }) {
  const { view, th, pager } = useTable(rows, 10);
  return (
    <Panel title="Every dish" note="Profit needs a recipe and a purchase price for each ingredient." wide>
      <ExportBar name="dish-sales" period={period} rows={rows.map(r => ({ dish: r.dish, category: r.category, sold: r.sold, sales: r.sales, cost: r.cost ?? "", profit: r.profit ?? "" }))} />
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Dish sales"><table className="admin-table">
        <thead><tr>{th("dish", "Dish")}{th("category", "Category")}{th("sold", "Sold")}{th("sales", "Sales")}{th("cost", "Ingredient cost")}{th("profit", "Profit")}</tr></thead>
        <tbody>{view.map(r => (
          <tr key={r.id}><td>{r.dish}</td><td>{r.category}</td><td>{r.sold}</td><td>{rupees(r.sales)}</td>
            <td>{r.cost === null ? "—" : rupees(r.cost)}</td><td className={r.profit < 0 ? "low-stock" : ""}>{r.profit === null ? "—" : rupees(r.profit)}</td></tr>
        ))}</tbody>
      </table></div>
      {pager}
    </Panel>
  );
}

export function Insights() {
  const { menu } = useApp();
  const [days, setDays] = useState(30);
  const [custom, setCustom] = useState({ from: "", to: "" });
  const [range, setRange] = useState(null); // a chosen { from, to }, else the last `days`
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const query = range ? `from=${range.from}&to=${range.to}` : `days=${days}`;
    api(`/admin/insights?${query}`).then(d => { setData(d); setError(""); }).catch(e => setError(e.message));
  }, [days, range]);

  // Dishes on the menu, plus any sold in this period that have since been removed
  const onMenu = new Map(menu.map(d => [String(d.id), d]));
  const ids = data ? [...new Set([...onMenu.keys(), ...Object.keys(data.items)])] : [];
  const dishes = ids.map(id => {
    const now = onMenu.get(id), past = data.items[id];
    const sold = past?.qty || 0, sales = past?.sales || 0;
    const unit = data.costs[id];
    const cost = unit === undefined ? null : Math.round(unit * sold);
    return { id, dish: now?.name || past.name, category: now ? labelFor(now.category) : "Removed", sold, sales, cost, profit: cost === null ? null : sales - cost };
  }).sort((a, b) => b.sales - a.sales);
  const unsold = dishes.filter(d => !d.sold).length;
  const byCategory = [...dishes.reduce((m, d) => m.set(d.category, (m.get(d.category) || 0) + d.sales), new Map())].filter(r => r[1]).sort((a, b) => b[1] - a[1]);
  const top = dishes.filter(d => d.sold).slice(0, 6);
  const hours = data ? data.hours.map((v, h) => ({ key: h, label: `${h}:00`, value: v, tip: `${h}:00: ${v} order${v === 1 ? "" : "s"}` })) : [];
  const first = hours.findIndex(h => h.value), last = hours.findLastIndex(h => h.value);
  const weekdays = data ? [1, 2, 3, 4, 5, 6, 0].map(d => ({ key: d, label: DAYS[d], value: data.weekdays[d], tip: `${DAYS[d]}: ${rupees(data.weekdays[d])}` })) : [];
  const quiet = !data?.now.orders;

  return (
    <section className="an">
      {error && <p className="notice bad" role="alert">{error}</p>}
      <div className="an-bar">
        <div className="an-seg" role="group" aria-label="Insights period">
          {[7, 30, 90].map(d => <button key={d} type="button" aria-pressed={!range && days === d} onClick={() => { setRange(null); setDays(d); }}>{d} days</button>)}
        </div>
        <form className={`an-range${range ? " on" : ""}`} onSubmit={e => { e.preventDefault(); setRange({ ...custom }); }}>
          <input className="input" type="date" aria-label="From" required value={custom.from} max={custom.to || undefined} onChange={e => setCustom(c => ({ ...c, from: e.target.value }))} />
          <span>to</span>
          <input className="input" type="date" aria-label="To" required value={custom.to} min={custom.from || undefined} onChange={e => setCustom(c => ({ ...c, to: e.target.value }))} />
          <button className="btn ghost small">Apply</button>
        </form>
        <p>{data && `${data.from} to ${data.to}, paid orders only`}</p>
      </div>
      {data && <>
        <dl className="an-kpis">
          <div><dt>Sales</dt><dd>{rupees(data.now.sales)}</dd><Change now={data.now.sales} before={data.before.sales} /></div>
          <div><dt>Paid orders</dt><dd>{data.now.orders}</dd><Change now={data.now.orders} before={data.before.orders} /></div>
          <div><dt>Average bill</dt><dd>{rupees(data.now.average)}</dd><Change now={data.now.average} before={data.before.average} /></div>
          <div><dt>Best seller</dt><dd className="name">{top[0]?.dish || "None yet"}</dd><small>{top[0] ? `${top[0].sold} sold, ${rupees(top[0].sales)}` : ""}</small></div>
        </dl>
        <div className="an-grid">
          <Panel title="Daily sales" wide empty={quiet}><Columns points={dayColumns(data.daily)} format={rupees} label="Sales for each day" /></Panel>
          <Panel title="Top dishes by sales" empty={quiet}><Ranked rows={top.map(d => [d.dish, d.sales])} /></Panel>
          <Panel title="Sales by category" empty={quiet}><Ranked rows={byCategory} /></Panel>
          <Panel title="Orders by hour" empty={quiet}><Columns points={hours.slice(Math.max(first, 0), last + 1)} label="Orders for each hour" /></Panel>
          <Panel title="Sales by weekday" empty={quiet}><Columns points={weekdays} format={rupees} label="Sales for each weekday" /></Panel>
          <Panel title="How guests paid" empty={quiet}><Ranked rows={[["Cash", data.methods.cash], ["UPI or card", data.methods.card], ["Online", data.methods.online]]} /></Panel>
          <Panel title="Dishes with no sales"><p className="an-big">{unsold}</p><p>of {dishes.length} dishes. Sort the table below by "Sold" to see them.</p></Panel>
          <DishTable rows={dishes} period={`${data.from} to ${data.to}`} />
        </div>
      </>}
    </section>
  );
}

export function Reviews() {
  const { rows, error, act } = useList("/admin/reviews");
  const average = rows?.length ? (rows.reduce((s, r) => s + r.rating, 0) / rows.length).toFixed(1) : "–";
  return (
    <section>
      {error && <p className="notice bad" role="alert">{error}</p>}
      <div className="ov-kpi-grid" style={{ maxWidth: 520, marginBottom: 20 }}>
        <div className="ov-kpi tone-amber">
          <div className="ov-kpi-top"><span className="ov-kpi-ic"><PiStarFill aria-hidden="true" /></span></div>
          <span className="ov-kpi-label">Average rating</span>
          <b className="ov-kpi-val">{average} ★</b>
        </div>
        <div className="ov-kpi tone-blue">
          <div className="ov-kpi-top"><span className="ov-kpi-ic"><PiChatCircleText aria-hidden="true" /></span></div>
          <span className="ov-kpi-label">Total reviews</span>
          <b className="ov-kpi-val">{rows?.length ?? 0}</b>
        </div>
      </div>
      {rows?.length === 0 && <p className="empty">Guests can rate a meal after a table order is paid.</p>}
      <ul className="review-list">
        {rows?.map(r => (
          <li key={r.id} className={r.hidden ? "is-hidden" : ""}>
            <b className="stars-shown">{"★".repeat(r.rating)}</b>
            <span>{r.review || "No comment"}<small>Table {r.table_name}, order #{r.id}, {r.day}</small></span>
            <button className="btn ghost small" onClick={() => act(`/admin/orders/${r.id}/review`, "PATCH", { hidden: !r.hidden })}>{r.hidden ? "Show on website" : "Hide"}</button>
          </li>
        ))}
      </ul>
    </section>
  );
}
