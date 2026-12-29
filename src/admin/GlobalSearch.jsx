/** Top-bar search across dishes, orders and guests. Picking a result opens its screen, already filtered. */
import { useState } from "react";
import { PiMagnifyingGlass } from "react-icons/pi";
import { api } from "../lib/api.js";
import { useApp } from "../store/AppStore.jsx";

export function GlobalSearch({ can, onPick }) {
  const { menu } = useApp();
  const [q, setQ] = useState("");
  const [data, setData] = useState({ orders: [], guests: [] });
  // Fetched when the box is opened, so the lists are current and nothing loads until it is used
  const load = () => Promise.all([
    can("orders") ? api("/admin/orders") : [],
    can("bookings") ? api("/admin/customers") : [],
  ]).then(([orders, guests]) => setData({ orders, guests })).catch(() => {});

  const text = q.trim().toLowerCase();
  const has = (...values) => values.some(v => String(v || "").toLowerCase().includes(text));
  const found = text.length < 1 ? [] : [
    ...data.orders.filter(o => has(`#${o.id}`, o.invoice_no, o.table_name, o.phone)).slice(0, 5).map(o => ({
      key: `o${o.id}`, tab: "orders", find: String(o.id), title: `Order #${o.id}`, sub: `Table ${o.table_name} · ${o.status} · ₹${o.total}`,
    })),
    ...data.guests.filter(c => has(c.name, c.phone)).slice(0, 5).map(c => ({ key: `c${c.key}`, tab: "customers", find: c.phone, title: c.name, sub: c.phone })),
    ...menu.filter(d => has(d.name)).slice(0, 5).map(d => ({ key: `d${d.id}`, tab: "dishes", find: d.name, title: d.name, sub: `Dish · ₹${d.price}` })),
  ];
  const pick = r => { setQ(""); onPick(r.tab, r.find); };

  return (
    <div className="global-search" onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setQ(""); }}>
      <PiMagnifyingGlass aria-hidden="true" />
      <input className="input" type="search" aria-label="Search orders, guests and dishes" placeholder="Search orders, guests, dishes…" value={q}
        onFocus={load} onChange={e => setQ(e.target.value)}
        onKeyDown={e => { if (e.key === "Escape") setQ(""); if (e.key === "Enter" && found[0]) pick(found[0]); }} />
      {text && (
        <ul>
          {found.length === 0 && <li className="none">Nothing found.</li>}
          {found.map(r => <li key={r.key}><button type="button" onClick={() => pick(r)}><b>{r.title}</b><small>{r.sub}</small></button></li>)}
        </ul>
      )}
    </div>
  );
}
