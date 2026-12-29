/** Flagship Overview: executive KPI bento, live kitchen pipeline, compact attention feed, quick action cards & charts. */
import { useEffect, useState } from "react";
import { api } from "../lib/api.js";
import { Empty } from "./Empty.jsx";
import { useApp } from "../store/AppStore.jsx";
import { useToast } from "./toast.jsx";
import {
  PiPlusCircle, PiForkKnife, PiQrCode, PiReceipt, PiCalendarCheck, PiChatCircleText,
  PiPackage, PiProhibit, PiUsers, PiCurrencyInr, PiTrendUp, PiCheckCircle,
  PiArrowUpRight, PiCookingPot, PiFlame, PiBellRinging, PiChartBar,
} from "react-icons/pi";
import { labelFor } from "../constants.js";
import { SalesTrend, PaymentMix, TopDishes, RecentOrders, TableFloor } from "./DashWidgets.jsx";

const rupees = n => `₹${Number(n || 0).toLocaleString("en-IN")}`;
const dayIST = offset => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(Date.now() - offset * 86400_000));

export function Overview({ can, go }) {
  const { menu, settings } = useApp();
  const toast = useToast();
  const [data, setData] = useState({ bookings: [], messages: [], sales: [], report: null, stock: [], orders: [], day: null, trend: null, tables: [] });
  const [error, setError] = useState("");
  const [again, setAgain] = useState(0);
  const act = (path, body, okMsg) => api(path, { method: "PATCH", body }).then(() => { setAgain(n => n + 1); if (okMsg) toast.success(okMsg); }).catch(e => { setError(e.message); toast.error(e.message); });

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
      get(can("finance"), "/admin/insights?days=30", null),
      get(can("orders"), "/tables/public", []),
    ]).then(([bookings, messages, sales, report, stock, orders, day, trend, tables]) => setData({ bookings, messages, sales, report, stock, orders, day, trend, tables }))
      .catch(e => setError(e.message));
  }, [can, again]);

  const today = dayIST(0);
  const upcoming = data.bookings.filter(b => b.day >= today && b.status !== "cancelled");
  const fresh = data.bookings.filter(b => b.status === "new");
  const unread = data.messages.filter(m => !m.handled);
  const low = data.stock.filter(i => i.low);
  const out = menu.filter(i => i.available === false);

  // today against yesterday, from the same paid orders the trend chart draws
  const [prev, now] = data.trend?.daily.slice(-2) || [];
  const change = now && prev?.sales ? Math.round(((now.sales - prev.sales) / prev.sales) * 100) : null;
  const versus = change === null ? "" : `, ${change >= 0 ? "up" : "down"} ${Math.abs(change)}% on yesterday`;

  const kpis = [
    data.day && { label: "Order sales today", value: rupees(data.day.total), sub: `${data.day.orders} paid bill${data.day.orders === 1 ? "" : "s"}${versus}`, icon: PiReceipt, tone: "blue", tab: "orders" },
    data.day && { label: "Average bill", value: rupees(data.day.orders ? Math.round(data.day.total / data.day.orders) : 0), sub: "Today's ticket size", icon: PiCurrencyInr, tone: "amber", tab: "insights" },
    can("bookings") && { label: "Guests expected", value: upcoming.filter(b => b.day === today).reduce((s, b) => s + b.guests, 0), sub: `${fresh.length} new request${fresh.length === 1 ? "" : "s"}`, icon: PiUsers, tone: "emerald", tab: "bookings" },
    can("bookings") && { label: "Open messages", value: unread.length, sub: unread.length ? "Needs reply" : "Inbox clear", icon: PiChatCircleText, tone: unread.length ? "rose" : "slate", tab: "messages" },
    can("stock") && { label: "Low stock items", value: low.length, sub: low.length ? "Reorder soon" : "Stock healthy", icon: PiPackage, tone: low.length ? "rose" : "emerald", tab: "backoffice" },
    { label: "Sold-out dishes", value: out.length, sub: `${menu.length - out.length} of ${menu.length} live`, icon: PiProhibit, tone: out.length ? "amber" : "blue", tab: "dishes" },
    data.report && { label: "Sales (30 days)", value: rupees(data.report.sales), sub: `${data.report.days} recorded day${data.report.days === 1 ? "" : "s"}`, icon: PiChartBar, tone: "blue", tab: "backoffice" },
    data.report && { label: "Profit (30 days)", value: rupees(data.report.profit), sub: "Sales minus expenses", icon: PiTrendUp, tone: data.report.profit < 0 ? "rose" : "emerald", tab: "backoffice" },
  ].filter(Boolean);

  const actions = [
    can("orders") && { label: "Take an order", hint: "POS / Counter / Table", icon: PiPlusCircle, tab: "orders", primary: true },
    { label: "Manage menu", hint: "Add dishes & photos", icon: PiForkKnife, tab: "dishes" },
    can("orders") && { label: "Table QR codes", hint: "Print & rotate codes", icon: PiQrCode, tab: "tables" },
    can("finance") && { label: "Accounts & GST", hint: "Sales, shifts & bills", icon: PiReceipt, tab: "backoffice" },
  ].filter(Boolean);

  const kitchen = [
    ["new", "New", "rose", PiBellRinging],
    ["preparing", "Cooking", "amber", PiFlame],
    ["ready", "Ready", "emerald", PiCookingPot],
    ["served", "To be paid", "blue", PiReceipt],
  ];

  const todo = [
    ...fresh.slice(0, 4).map(b => ({ key: `b${b.id}`, Icon: PiCalendarCheck, text: `${b.name} · ${b.guests} guests · ${b.day} at ${b.time}`, call: b.phone, label: "Confirm", run: () => act(`/admin/bookings/${b.id}`, { status: "confirmed" }, `Confirmed booking for ${b.name}.`) })),
    ...unread.slice(0, 4).map(m => ({ key: `m${m.id}`, Icon: PiChatCircleText, text: `${m.name}: ${m.message}`, call: m.phone, label: "Mark answered", run: () => act(`/admin/messages/${m.id}`, { handled: true }, `Marked ${m.name}'s message answered.`) })),
    ...(low.length ? [{ key: "low", Icon: PiPackage, text: `Running low: ${low.map(i => i.name).join(", ")}`, label: "Open stock", run: () => go("backoffice") }] : []),
    ...(out.length ? [{ key: "out", Icon: PiProhibit, text: `Sold out: ${out.map(i => i.name).join(", ")}`, label: "Open dishes", run: () => go("dishes") }] : []),
  ];

  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", hourCycle: "h23" }).format(new Date()));
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const todayPretty = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "long", day: "numeric", month: "long" }).format(new Date());

  const sales = Array.from({ length: 30 }, (_, i) => {
    const day = dayIST(29 - i);
    const row = data.sales.find(s => s.day === day);
    return { key: day, value: row ? row.cash + row.digital : 0 };
  });

  const autoOn = [
    settings.auto_sync_sales !== "0",
    settings.auto_soldout_zero_stock === "1",
    settings.auto_expire_coupons !== "0",
    settings.auto_reset_soldout !== "0",
  ].filter(Boolean).length;

  return (
    <div className="ov-wrap">
      <section className="ov-banner">
        <div className="ov-banner-copy">
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 10 }}>
            <span className="ov-date-pill" style={{ marginBottom: 0 }}>{todayPretty}</span>
            <span className="ov-auto-pill">{autoOn}/4 automations ON</span>
          </div>
          <h2>{greeting}, {settings.name}</h2>
          <p>{todo.length ? `${todo.length} task${todo.length === 1 ? "" : "s"} waiting for your review.` : "Kitchen, tables, and inbox are all running smoothly."}</p>
        </div>
        <div className="ov-banner-stats">
          {data.day && (
            <div className="ov-hero-stat">
              <span>Today&apos;s revenue</span>
              <strong>{rupees(data.day.total)}</strong>
            </div>
          )}
          <div className="ov-hero-stat">
            <span>Live dishes</span>
            <strong>{menu.length - out.length}<em>/{menu.length}</em></strong>
          </div>
        </div>
      </section>

      {error && <p className="notice bad" role="alert">{error}</p>}

      <div className="ov-actions">
        {actions.map(({ label, hint, icon: Icon, tab, primary }) => (
          <button key={label} type="button" className={`ov-action${primary ? " is-primary" : ""}`} onClick={() => go(tab)}>
            <span className="ov-action-ic"><Icon aria-hidden="true" /></span>
            <span className="ov-action-txt"><strong>{label}</strong><small>{hint}</small></span>
            <PiArrowUpRight className="ov-action-go" aria-hidden="true" />
          </button>
        ))}
      </div>

      <div className="ov-kpi-grid">
        {kpis.map(({ label, value, sub, icon: Icon, tone, tab }) => (
          <button type="button" className={`ov-kpi tone-${tone}`} key={label} onClick={() => go(tab)}>
            <div className="ov-kpi-top">
              <span className="ov-kpi-ic"><Icon aria-hidden="true" /></span>
              <PiArrowUpRight className="ov-kpi-arrow" aria-hidden="true" />
            </div>
            <span className="ov-kpi-label">{label}</span>
            <b className="ov-kpi-val">{value}</b>
            <small className="ov-kpi-sub">{sub}</small>
          </button>
        ))}
      </div>

      {data.trend && (
        <div className="ov-split">
          <SalesTrend daily={data.trend.daily} />
          <PaymentMix methods={data.trend.methods} />
        </div>
      )}

      <div className="ov-mid-grid">
        {can("orders") && (
          <section className="ov-panel" aria-label="Kitchen pipeline">
            <div className="ov-panel-head">
              <h3><PiCookingPot aria-hidden="true" /> Live kitchen</h3>
              <button type="button" className="btn ghost small" onClick={() => go("orders")}>Open board</button>
            </div>
            <div className="ov-kitchen-list">
              {kitchen.map(([status, label, tone, Icon]) => {
                const n = data.orders.filter(o => o.status === status).length;
                return (
                  <button key={status} type="button" className={`ov-k-row tone-${tone}${n ? " is-busy" : ""}`} onClick={() => go("orders")}>
                    <span className="ov-k-ic"><Icon aria-hidden="true" /></span>
                    <span className="ov-k-label">{label}</span>
                    <b>{n}</b>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        <section className="ov-panel" aria-label="Needs attention">
          <div className="ov-panel-head">
            <h3><PiBellRinging aria-hidden="true" /> Needs attention</h3>
            <span className={`status-chip ${todo.length ? "amber" : "emerald"}`}>{todo.length ? `${todo.length} pending` : "All clear"}</span>
          </div>
          {todo.length === 0 ? (
            <div className="ov-allclear">
              <Empty icon={PiCheckCircle} title="All caught up" text="New bookings, messages, or low-stock alerts appear here." />
            </div>
          ) : (
            <ul className="ov-todo-list">
              {todo.map(({ key, Icon, text, call, label, run }) => (
                <li key={key}>
                  <span className="ov-todo-ic"><Icon aria-hidden="true" /></span>
                  <span className="ov-todo-txt">{text}</span>
                  <div className="row-actions">
                    {call && <a className="btn ghost small" href={`tel:${call}`}>Call</a>}
                    <button className="btn small" onClick={run}>{label}</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {can("orders") && <TableFloor tables={data.tables} orders={data.orders} go={go} />}

      {(can("orders") || data.trend) && (
        <div className="ov-split even">
          {can("orders") && <RecentOrders orders={data.orders} go={go} />}
          {data.trend && <TopDishes items={data.trend.items} menu={menu} go={go} />}
        </div>
      )}

      <div className="charts">
        {/* sales typed into the ledger by hand, for shops that bill outside this system */}
        {can("finance") && data.trend?.now.orders === 0 && <Columns title="Daily sales, last 30 days" rows={sales} />}
        {data.report && <Bars title="Expenses by category" rows={data.report.byCategory.map(c => [labelFor(c.category), c.total])} format={rupees} />}
        <Bars title="Menu by cuisine" rows={Object.entries(menu.reduce((a, i) => ({ ...a, [i.category]: (a[i.category] || 0) + 1 }), {})).map(([c, n]) => [labelFor(c), n])} format={String} />
      </div>
    </div>
  );
}

function Columns({ title, rows }) {
  const [active, setActive] = useState(null);
  const max = Math.max(...rows.map(r => r.value), 1);
  const shown = active || rows[rows.length - 1];
  return (
    <figure className="chart wide">
      <div className="chart-head">
        <figcaption>{title}</figcaption>
        {!rows.every(r => r.value === 0) && (
          <p className="readout" aria-live="polite">{shown.key}: <strong>{rupees(shown.value)}</strong> <span>(peak {rupees(max)})</span></p>
        )}
      </div>
      {rows.every(r => r.value === 0) ? <p className="empty">No sales recorded yet. Log them under Back office → Daily sales.</p> : (
        <>
          <div className="columns">
            {rows.map(r => (
              <button key={r.key} aria-label={`${r.key}: ${rupees(r.value)}`} onMouseEnter={() => setActive(r)} onFocus={() => setActive(r)}>
                <i style={{ height: `${Math.max((r.value / max) * 100, r.value ? 6 : 0)}%` }} />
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
            <li key={label}><span className="bar-label">{label}</span><span className="bar"><i style={{ width: `${(value / max) * 100}%` }} /></span><b>{format(value)}</b></li>
          ))}
        </ul>
      )}
    </figure>
  );
}
