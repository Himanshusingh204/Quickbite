/** Overview widgets: sales trend, payment mix, best sellers with photos, recent orders and the table floor. */
import { useState } from "react";
import { PiChartLineUp, PiWallet, PiTrophy, PiClockCounterClockwise, PiArmchair } from "react-icons/pi";
import { thumb, placeholderFor } from "../constants.js";
import { fallback } from "../components/MenuCard.jsx";

const rupees = n => `₹${Number(n || 0).toLocaleString("en-IN")}`;
const dayLabel = d => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const STATUS = { new: ["New", "rose"], preparing: ["Cooking", "amber"], ready: ["Ready", "emerald"], served: ["To be paid", "blue"], paid: ["Paid", "emerald"], cancelled: ["Cancelled", "rose"] };

function Panel({ title, icon: Icon, action, className = "", children }) {
  return (
    <section className={`ov-panel ${className}`} aria-label={title}>
      <div className="ov-panel-head">
        <h3><Icon aria-hidden="true" /> {title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

/** One series (paid order sales), so no legend: the title names it. */
export function SalesTrend({ daily }) {
  const [days, setDays] = useState(7);
  const [active, setActive] = useState(null);
  const rows = daily.slice(-days);
  const max = Math.max(...rows.map(r => r.sales), 1);
  const i = active === null || active >= rows.length ? rows.length - 1 : active;
  const shown = rows[i];
  const x = n => (rows.length === 1 ? 50 : (n / (rows.length - 1)) * 100);
  const y = v => 100 - (v / max) * 92;
  const line = rows.map((r, n) => `${n ? "L" : "M"}${x(n)} ${y(r.sales)}`).join(" ");
  const total = rows.reduce((s, r) => s + r.sales, 0);
  const point = e => {
    const box = e.currentTarget.getBoundingClientRect();
    setActive(Math.max(0, Math.min(rows.length - 1, Math.round(((e.clientX - box.left) / box.width) * (rows.length - 1)))));
  };
  const key = e => {
    const step = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
    if (step) { e.preventDefault(); setActive(Math.max(0, Math.min(rows.length - 1, i + step))); }
  };

  return (
    <Panel title="Sales trend" icon={PiChartLineUp} className="ov-trend" action={
      <div className="ov-seg" role="group" aria-label="Range">
        {[7, 30].map(d => <button key={d} type="button" aria-pressed={days === d} onClick={() => { setDays(d); setActive(null); }}>{d} days</button>)}
      </div>
    }>
      <p className="ov-trend-total"><b>{rupees(total)}</b> <span>from paid orders in {days} days</span></p>
      <p className="ov-trend-read" aria-live="polite">{dayLabel(shown.day)}: <strong>{rupees(shown.sales)}</strong>, {shown.orders} order{shown.orders === 1 ? "" : "s"}</p>
      <div className="ov-plot" tabIndex={0} role="img" aria-label={`Sales for ${days} days. Use the arrow keys to read each day.`} onPointerMove={point} onPointerDown={point} onPointerLeave={() => setActive(null)} onKeyDown={key}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path className="ov-area" d={`${line} L${x(rows.length - 1)} 100 L${x(0)} 100 Z`} />
          <path className="ov-line" d={line} />
        </svg>
        <span className="ov-cross" style={{ left: `${x(i)}%` }} />
        <span className="ov-dot" style={{ left: `${x(i)}%`, top: `${y(shown.sales)}%` }} />
      </div>
      <p className="axis"><span>{dayLabel(rows[0].day)}</span><span>{dayLabel(rows[rows.length - 1].day)}</span></p>
      <details className="ov-data">
        <summary>View as table</summary>
        <table><thead><tr><th>Day</th><th>Orders</th><th>Sales</th></tr></thead>
          <tbody>{rows.map(r => <tr key={r.day}><td>{dayLabel(r.day)}</td><td>{r.orders}</td><td>{rupees(r.sales)}</td></tr>)}</tbody></table>
      </details>
    </Panel>
  );
}

export function PaymentMix({ methods }) {
  const rows = [["UPI or card at counter", methods.card], ["Cash", methods.cash], ["Paid online", methods.online]];
  const total = rows.reduce((s, r) => s + r[1], 0);
  return (
    <Panel title="Payment mix" icon={PiWallet}>
      {!total ? <p className="empty">Paid bills from the last 30 days show here.</p> : (
        <ul className="ov-mix">
          {rows.map(([label, value]) => (
            <li key={label}>
              <span>{label}</span><b>{Math.round((value / total) * 100)}%</b>
              <i><em style={{ width: `${(value / total) * 100}%` }} /></i>
              <small>{rupees(value)}</small>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export function TopDishes({ items, menu, go }) {
  const top = Object.entries(items).sort((a, b) => b[1].qty - a[1].qty).slice(0, 5);
  return (
    <Panel title="Best sellers, 30 days" icon={PiTrophy} action={<button type="button" className="btn ghost small" onClick={() => go("insights")}>All dishes</button>}>
      {!top.length ? <p className="empty">Your best sellers appear after the first paid order.</p> : (
        <ol className="ov-dishes">
          {top.map(([id, d]) => {
            const dish = menu.find(m => String(m.id) === id);
            return (
              <li key={id}>
                <img src={thumb(dish?.image) || placeholderFor(dish?.category)} alt="" loading="lazy" onError={fallback} />
                <span><b>{d.name}</b><small>{d.qty} sold</small></span>
                <strong>{rupees(d.sales)}</strong>
              </li>
            );
          })}
        </ol>
      )}
    </Panel>
  );
}

export function RecentOrders({ orders, go }) {
  const list = orders.slice(0, 6);
  return (
    <Panel title="Recent orders" icon={PiClockCounterClockwise} action={<button type="button" className="btn ghost small" onClick={() => go("orders")}>All orders</button>}>
      {!list.length ? <p className="empty">No orders yet. Take one with “Take an order”.</p> : (
        <ul className="ov-recent">
          {list.map(o => {
            const [label, tone] = STATUS[o.status] || [o.status, "blue"];
            return (
              <li key={o.id}>
                <span><b>{/^\d+$/.test(o.table_name) ? `Table ${o.table_name}` : o.table_name}</b><small>{o.items.map(x => `${x.qty}× ${x.name}`).join(", ")}</small></span>
                <span className={`status-chip ${tone}`}>{label}</span>
                <strong>{rupees(o.total)}</strong>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

/** Which tables are busy right now, from the orders that are not yet paid. */
export function TableFloor({ tables, orders, go }) {
  if (!tables.length) return null;
  const open = tables.map(t => {
    const mine = orders.filter(o => o.table_name === t.name && !["paid", "cancelled"].includes(o.status));
    // the least finished order decides the colour
    const status = ["new", "preparing", "ready", "served"].find(s => mine.some(o => o.status === s));
    return { ...t, status, due: mine.reduce((s, o) => s + o.total, 0) };
  });
  const busy = open.filter(t => t.status).length;
  return (
    <Panel title="Tables right now" icon={PiArmchair} action={<span className="status-chip blue">{busy} of {open.length} busy</span>}>
      <ul className="ov-floor">
        {open.map(t => (
          <li key={t.id}>
            <button type="button" className={t.status ? `tone-${STATUS[t.status][1]}` : ""} onClick={() => go("orders")}>
              <b>{t.name}</b>
              <small>{t.status ? `${STATUS[t.status][0]}, ${rupees(t.due)}` : "Free"}</small>
            </button>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
