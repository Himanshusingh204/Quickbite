/** How trade is going, and what guests say — modern analytics layout with icon KPI cards & dish tags. */
import { useEffect, useState } from "react";
import { PiCurrencyInr, PiReceipt, PiTrendUp, PiStarFill, PiChatCircleText, PiClock } from "react-icons/pi";
import { api } from "../lib/api.js";
import { useList } from "./Inbox.jsx";
import { useApp } from "../store/AppStore.jsx";
import { ExportBar } from "./ExportBar.jsx";

const rupees = n => `₹${Number(n || 0).toLocaleString("en-IN")}`;
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function Change({ now, before }) {
  if (!before) return <small className="trend-flat">No earlier period to compare</small>;
  const pct = Math.round(((now - before) / before) * 100);
  return <small className={`trend-pill ${pct < 0 ? "down" : "up"}`}>{pct < 0 ? "▼" : "▲"} {Math.abs(pct)}% vs prior</small>;
}

function Meter({ title, rows, format }) {
  const max = Math.max(...rows.map(r => r[1]), 1);
  return (
    <figure className="chart">
      <figcaption>{title}</figcaption>
      {rows.every(r => !r[1]) ? <p className="empty">Nothing recorded in this period.</p> : (
        <ul>
          {rows.map(([label, value]) => (
            <li key={label}><span className="bar-label">{label}</span><span className="bar"><i style={{ width: `${(value / max) * 100}%` }} /></span><b>{format(value)}</b></li>
          ))}
        </ul>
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
  const unsold = dishes.filter(d => !d.sold);

  return (
    <section>
      {error && <p className="notice bad" role="alert">{error}</p>}
      <div className="admin-toolbar">
        <div className="seg-row" role="group" aria-label="Insights period">
          {[7, 30, 90].map(d => (
            <button key={d} type="button" className={days === d ? "on accent" : undefined} onClick={() => setDays(d)}>
              Last {d} days
            </button>
          ))}
        </div>
        <span className="hint" style={{ marginLeft: "auto" }}><PiClock aria-hidden="true" style={{ verticalAlign: "-2px" }} /> Paid orders only</span>
      </div>
      {data && <>
        <div className="ov-kpi-grid insights-kpis">
          {[
            ["Total sales", "sales", rupees, PiCurrencyInr, "blue"],
            ["Paid orders", "orders", String, PiReceipt, "emerald"],
            ["Average bill", "average", rupees, PiTrendUp, "amber"],
          ].map(([label, key, format, Icon, tone]) => (
            <div className={`ov-kpi tone-${tone}`} key={key}>
              <div className="ov-kpi-top"><span className="ov-kpi-ic"><Icon aria-hidden="true" /></span></div>
              <span className="ov-kpi-label">{label}</span>
              <b className="ov-kpi-val">{format(data.now[key])}</b>
              <Change now={data.now[key]} before={data.before[key]} />
            </div>
          ))}
        </div>
        <div className="charts">
          <Meter title="Sales by day of the week" rows={data.weekdays.map((v, i) => [DAYS[i], v])} format={rupees} />
          <Meter title="Busiest hours (orders)" rows={data.hours.map((v, h) => [`${String(h).padStart(2, "0")}:00`, v]).filter(r => r[1])} format={String} />
          <Meter title="Top selling dishes" rows={dishes.slice(0, 8).filter(d => d.sold).map(d => [d.dish, d.sold])} format={String} />
          <figure className="chart">
            <figcaption>No orders yet ({unsold.length})</figcaption>
            {unsold.length === 0 ? <p className="empty">Every dish sold at least once!</p> : (
              <div className="chip-cloud">
                {unsold.map(d => <span key={d.dish} className="dish-chip">{d.dish}</span>)}
              </div>
            )}
          </figure>
        </div>
        <div style={{ marginTop: 18 }}>
          <ExportBar name="dish-sales" rows={dishes} />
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
