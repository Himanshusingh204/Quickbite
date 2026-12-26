/** Today: what needs doing, one-tap actions, numbers and charts. Money figures appear only for roles with the finance permission. */
import { useEffect, useState } from "react";
import { api } from "../lib/api.js";
import { Empty } from "./Empty.jsx";
import { useApp } from "../store/AppStore.jsx";
import { PiPlusCircle, PiForkKnife, PiQrCode, PiReceipt, PiCalendarCheck, PiChatCircleText, PiPackage, PiProhibit, PiUsers, PiCurrencyInr, PiTrendUp, PiCheckCircle, PiArrowRight } from "react-icons/pi";
import { labelFor } from "../constants.js";

const rupees = n => `₹${Number(n || 0).toLocaleString("en-IN")}`;
const dayIST = offset => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(Date.now() - offset * 86400_000));

export function Overview({ can, go }) {
  const { menu } = useApp();
  const [data, setData] = useState({ bookings: [], messages: [], sales: [], report: null, stock: [], orders: [], day: null, month: null });
  const [error, setError] = useState("");
  const [again, setAgain] = useState(0);
  const act = (path, body) => api(path, { method: "PATCH", body }).then(() => setAgain(n => n + 1)).catch(e => setError(e.message));

  useEffect(() => {
    const from = dayIST(29);
    const get = (allowed, path, empty) => (allowed ? api(path) : Promise.resolve(empty));
    Promise.all([
      get(can("bookings"), "/admin/bookings", []),
      get(can("bookings"), "/admin/messages", []),
      get(can("finance"), `/admin/sales?from=${from}`, []),
      get(can("finance"), `/admin/report?from=${from}`, null),
      get(can("stock"), "/admin/inventory", []),
      get(can("orders"), "/admin/orders", []),
      get(can("finance"), `/admin/order-summary?from=${dayIST(0)}&to=${dayIST(0)}`, null),
      get(can("finance"), `/admin/order-summary?from=${from}`, null),
    ]).then(([bookings, messages, sales, report, stock, orders, day, month]) => setData({ bookings, messages, sales, report, stock, orders, day, month }))
      .catch(e => setError(e.message));
  }, [can, again]);

  const today = dayIST(0);
  const upcoming = data.bookings.filter(b => b.day >= today && b.status !== "cancelled");
  const fresh = data.bookings.filter(b => b.status === "new");
  const unread = data.messages.filter(m => !m.handled);
  const low = data.stock.filter(i => i.low);
  const out = menu.filter(i => i.available === false);
  // [label, value, icon, tab it opens]
  const tiles = [
    data.day && ["Order sales today", rupees(data.day.total), PiReceipt, "backoffice"],
    data.day && ["Average bill today", rupees(data.day.orders ? Math.round(data.day.total / data.day.orders) : 0), PiCurrencyInr, "backoffice"],
    can("bookings") && ["New table requests", fresh.length, PiCalendarCheck, "bookings"],
    can("bookings") && ["Guests expected today", upcoming.filter(b => b.day === today).reduce((s, b) => s + b.guests, 0), PiUsers, "bookings"],
    can("bookings") && ["Unanswered messages", unread.length, PiChatCircleText, "messages"],
    can("stock") && ["Low stock items", low.length, PiPackage, "backoffice"],
    ["Sold-out dishes", out.length, PiProhibit, "dishes"],
    data.report && ["Sales, last 30 days", rupees(data.report.sales), PiCurrencyInr, "backoffice"],
    data.report && ["Profit, last 30 days", rupees(data.report.profit), PiTrendUp, "backoffice"],
  ].filter(Boolean);
  const actions = [
    can("orders") && ["Take an order", PiPlusCircle, "orders"],
    ["Mark a dish sold out", PiForkKnife, "dishes"],
    can("orders") && ["Print table QR codes", PiQrCode, "tables"],
    can("finance") && ["Add a sale or expense", PiReceipt, "backoffice"],
  ].filter(Boolean);
  const kitchen = [["new", "New"], ["preparing", "Cooking"], ["ready", "Ready"], ["served", "To be paid"]];
  const todo = [
    ...fresh.slice(0, 4).map(b => ({ key: `b${b.id}`, Icon: PiCalendarCheck, text: `${b.name}, ${b.guests} guests, ${b.day} at ${b.time}`, call: b.phone, label: "Confirm", run: () => act(`/admin/bookings/${b.id}`, { status: "confirmed" }) })),
    ...unread.slice(0, 4).map(m => ({ key: `m${m.id}`, Icon: PiChatCircleText, text: `${m.name}: ${m.message}`, call: m.phone, label: "Mark answered", run: () => act(`/admin/messages/${m.id}`, { handled: true }) })),
    ...(low.length ? [{ key: "low", Icon: PiPackage, text: `Running low: ${low.map(i => i.name).join(", ")}`, label: "Open stock", run: () => go("backoffice") }] : []),
    ...(out.length ? [{ key: "out", Icon: PiProhibit, text: `Sold out: ${out.map(i => i.name).join(", ")}`, label: "Open dishes", run: () => go("dishes") }] : []),
  ];

  const sales = Array.from({ length: 30 }, (_, i) => {
    const day = dayIST(29 - i);
    const row = data.sales.find(s => s.day === day);
    return { key: day, value: row ? row.cash + row.digital : 0 };
  });

  return (
    <>
      {error && <p className="notice bad" role="alert">{error}</p>}
      <div className="quick">
        {actions.map(([label, Icon, tab]) => <button key={label} onClick={() => go(tab)}><Icon aria-hidden="true" />{label}</button>)}
      </div>
      {can("orders") && (
        <div className="pipeline" aria-label="Kitchen now">
          {kitchen.map(([status, label]) => {
            const n = data.orders.filter(o => o.status === status).length;
            return <button key={status} className={`stage stage-${status}${n ? " busy" : ""}`} onClick={() => go("orders")}><b>{n}</b><span>{label}</span></button>;
          })}
        </div>
      )}
      <div className="todo">
        <h2>Needs attention</h2>
        {todo.length === 0 ? <Empty icon={PiCheckCircle} title="All caught up" text="New requests and messages will appear here." /> : (
          <ul>
            {todo.map(({ key, Icon, text, call, label, run }) => (
              <li key={key}>
                <Icon aria-hidden="true" /><span>{text}</span>
                {call && <a className="btn ghost small" href={`tel:${call}`}>Call</a>}
                <button className="btn small" onClick={run}>{label}</button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="tiles">
        {tiles.map(([label, value, Icon, tab]) => (
          <button className="tile" key={label} onClick={() => go(tab)}>
            <Icon aria-hidden="true" /><span>{label}</span><b>{value}</b><PiArrowRight aria-hidden="true" className="tile-go" />
          </button>
        ))}
      </div>
      <div className="charts">
        {can("finance") && <Columns title="Daily sales, last 30 days" rows={sales} />}
        {data.month && <Bars title="Best sellers, last 30 days" rows={data.month.top.map(d => [d.name, d.qty])} format={String} />}
        {data.report && <Bars title="Expenses by category, last 30 days" rows={data.report.byCategory.map(c => [c.category, c.total])} format={rupees} />}
        <Bars title="Dishes by cuisine" rows={Object.entries(menu.reduce((a, i) => ({ ...a, [i.category]: (a[i.category] || 0) + 1 }), {})).map(([c, n]) => [labelFor(c), n])} format={String} />
      </div>
    </>
  );
}

function Columns({ title, rows }) {
  const [active, setActive] = useState(null);
  const max = Math.max(...rows.map(r => r.value), 1);
  const shown = active || rows[rows.length - 1];
  return (
    <figure className="chart wide">
      <figcaption>{title}</figcaption>
      {rows.every(r => r.value === 0) ? <p className="empty">No sales recorded yet. Add them under Back office, Daily sales.</p> : (
        <>
          <p className="readout" aria-live="polite">{shown.key}: <strong>{rupees(shown.value)}</strong> <span>(peak {rupees(max)})</span></p>
          <div className="columns">
            {rows.map(r => (
              <button key={r.key} aria-label={`${r.key}: ${rupees(r.value)}`} onMouseEnter={() => setActive(r)} onFocus={() => setActive(r)}>
                <i style={{ height: `${(r.value / max) * 100}%` }} />
              </button>
            ))}
          </div>
          <p className="axis"><span>{rows[0].key}</span><span>{rows[rows.length - 1].key}</span></p>
        </>
      )}
    </figure>
  );
}

function Bars({ title, rows, format }) {
  const max = Math.max(...rows.map(r => r[1]), 1);
  return (
    <figure className="chart">
      <figcaption>{title}</figcaption>
      {rows.length === 0 ? <p className="empty">Nothing recorded yet.</p> : (
        <ul>
          {[...rows].sort((a, b) => b[1] - a[1]).map(([label, value]) => (
            <li key={label}><span>{label}</span><span className="bar"><i style={{ width: `${(value / max) * 100}%` }} /></span><b>{format(value)}</b></li>
          ))}
        </ul>
      )}
    </figure>
  );
}
