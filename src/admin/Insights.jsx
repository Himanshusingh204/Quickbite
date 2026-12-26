/** How trade is going, and what guests say. */
import { useEffect, useState } from "react";
import { api } from "../lib/api.js";
import { useList } from "./Inbox.jsx";
import { useApp } from "../store/AppStore.jsx";
import { ExportBar } from "./ExportBar.jsx";

const rupees = n => `₹${Number(n || 0).toLocaleString("en-IN")}`;
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function Change({ now, before }) {
  if (!before) return <small>no earlier sales to compare</small>;
  const pct = Math.round(((now - before) / before) * 100);
  return <small className={pct < 0 ? "down" : "up"}>{pct < 0 ? "▼" : "▲"} {Math.abs(pct)}% on the days before</small>;
}

function Meter({ title, rows, format }) {
  const max = Math.max(...rows.map(r => r[1]), 1);
  return (
    <figure className="chart">
      <figcaption>{title}</figcaption>
      {rows.every(r => !r[1]) ? <p className="empty">Nothing recorded yet.</p> : (
        <ul>{rows.map(([label, value]) => <li key={label}><span>{label}</span><span className="bar"><i style={{ width: `${(value / max) * 100}%` }} /></span><b>{format(value)}</b></li>)}</ul>
      )}
    </figure>
  );
}

export function Insights() {
  const { menu } = useApp();
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => { api(`/admin/insights?days=${days}`).then(d => { setData(d); setError(""); }).catch(e => setError(e.message)); }, [days]);
  const dishes = data ? menu.map(d => ({ dish: d.name, sold: data.sold[d.id] || 0, sales: (data.sold[d.id] || 0) * d.price })).sort((a, b) => b.sold - a.sold) : [];
  return (
    <section>
      {error && <p className="notice bad" role="alert">{error}</p>}
      <div className="admin-toolbar">
        <label>Period <select value={days} onChange={e => setDays(Number(e.target.value))}><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option></select></label>
        <p>Counts paid orders.</p>
      </div>
      {data && <>
        <div className="stat-row">
          {[["Sales", "sales", rupees], ["Orders", "orders", String], ["Average bill", "average", rupees]].map(([label, key, format]) => (
            <div className={`stat-card accent-${key}`} key={key}><span>{label}</span><b>{format(data.now[key])}</b><Change now={data.now[key]} before={data.before[key]} /></div>
          ))}
        </div>
        <div className="charts">
          <Meter title="Sales by day of the week" rows={data.weekdays.map((v, i) => [DAYS[i], v])} format={rupees} />
          <Meter title="Busiest hours (orders)" rows={data.hours.map((v, h) => [`${String(h).padStart(2, "0")}:00`, v]).filter(r => r[1])} format={String} />
          <Meter title="Top dishes" rows={dishes.slice(0, 8).filter(d => d.sold).map(d => [d.dish, d.sold])} format={String} />
          <figure className="chart">
            <figcaption>Not ordered in this period</figcaption>
            <p>{dishes.filter(d => !d.sold).map(d => d.dish).join(", ") || "Every dish sold."}</p>
          </figure>
        </div>
        <ExportBar name="dish-sales" rows={dishes} />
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
      <div className="stat-row">
        <div className="stat-card accent-sales"><span>Average rating</span><b>{average} ★</b></div>
        <div className="stat-card accent-orders"><span>Ratings</span><b>{rows?.length ?? 0}</b></div>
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
