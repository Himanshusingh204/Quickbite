/**
 * BackOffice.jsx — owner's ERP inside the dashboard: stock, expenses, daily sales, reports.
 * All data goes through the admin API (session cookie). Money is in whole rupees.
 */
import { useEffect, useState, useCallback } from "react";
import {
  PiPackage, PiCookingPot, PiTruck, PiShoppingBag, PiWallet,
  PiChartBar, PiCoins, PiChartLineUp, PiReceipt, PiSun, PiUsers,
  PiWarning,
} from "react-icons/pi";
import { api } from "../lib/api.js";
import { useApp } from "../store/AppStore.jsx";
import { ExportBar } from "./ExportBar.jsx";
import { printReceipt } from "./print.js";
import { useToast } from "./toast.jsx";
import { useTable } from "./useTable.jsx";
import StaffPay from "./StaffPay.jsx";

const SECTIONS = [
  ["stock",     "Stock",         PiPackage],
  ["wastage",   "Wastage",       PiWarning],
  ["recipes",   "Recipes",       PiCookingPot],
  ["suppliers", "Suppliers",     PiTruck],
  ["purchases", "Purchases",     PiShoppingBag],
  ["expenses",  "Expenses",      PiWallet],
  ["sales",     "Daily sales",   PiChartBar],
  ["shifts",    "Cash shifts",   PiCoins],
  ["reports",   "Reports",       PiChartLineUp],
  ["gst",       "Bills & GST",   PiReceipt],
  ["dayend",    "Day end",       PiSun],
  ["pay",       "Staff pay",     PiUsers],
];

const EXPENSE_CATEGORIES = ["rent", "salary", "ingredients", "utilities", "marketing", "gas", "repairs", "other"];
const UNITS = ["kg", "g", "litre", "ml", "piece", "packet"];

// Today's date in India, as YYYY-MM-DD, for date fields
const todayIST = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
const rupees = n => `₹${Number(n || 0).toLocaleString("en-IN")}`;

function Notice({ notice }) {
  if (!notice.text) return null;
  return <div className={`notice ${notice.type === "ok" ? "good" : "bad"}`} role="status">{notice.text}</div>;
}

/** Loads a list from the admin API and reloads it on demand. */
function useList(path) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(() => {
    setLoading(true);
    return api(path)
      .then(data => { setRows(data); setError(""); })
      .catch(err => setError(err.message))
      .finally(() => setLoading(false));
  }, [path]);
  useEffect(() => { load(); }, [load]);
  return { rows, loading, error, load };
}

export default function BackOffice({ can }) {
  const [section, setSection] = useState("stock");
  const [reorderDraft, setReorderDraft] = useState({ itemId: "", qty: "" });
  const goReorder = item => {
    const suggested = Math.max(1, Math.ceil((Number(item.reorder_level || 1) * 2) - Number(item.quantity || 0)));
    setReorderDraft({ itemId: String(item.id), qty: String(suggested) });
    setSection("purchases");
  };
  return (
    <section aria-label="Back office" className="admin-panel">
      <nav className="erp-strip" aria-label="Back office sections">
        {SECTIONS.filter(([id]) => ["stock", "wastage", "recipes"].includes(id) || can("finance")).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            className={section === id ? "erp-tab is-on" : "erp-tab"}
            aria-current={section === id ? "page" : undefined}
            onClick={() => setSection(id)}
          >
            <Icon aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </nav>
      <div className="erp-body">
        {section === "stock" && <Stock canReorder={can("finance")} onReorder={goReorder} />}
        {section === "wastage" && <Wastage />}
        {section === "recipes" && <Recipes />}
        {section === "suppliers" && <Suppliers />}
        {section === "shifts" && <Shifts />}
        {section === "pay" && <StaffPay />}
        {section === "purchases" && <Purchases draft={reorderDraft} />}
        {section === "expenses" && <Expenses />}
        {section === "dayend" && <DayEnd />}
        {section === "sales" && <Sales />}
        {section === "reports" && <Reports />}
        {section === "gst" && <Gst />}
      </div>
    </section>
  );
}

// ── Stock ───────────────────────────────────────────────
function Stock({ canReorder, onReorder }) {
  const { rows, loading, error, load } = useList("/admin/inventory");
  const [notice, setNotice] = useState({ type: "", text: "" });
  const [form, setForm] = useState({ name: "", unit: "kg", quantity: "0", reorder_level: "0" });
  const [amounts, setAmounts] = useState({});
  const [query, setQuery] = useState("");
  const [onlyLow, setOnlyLow] = useState(false);
  const [picked, setPicked] = useState(() => new Set());
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  async function add(e) {
    e.preventDefault();
    try {
      await api("/admin/inventory", { method: "POST", body: { ...form, quantity: Number(form.quantity), reorder_level: Number(form.reorder_level) } });
      setForm({ name: "", unit: "kg", quantity: "0", reorder_level: "0" });
      setNotice({ type: "ok", text: "Item added." });
      load();
    } catch (err) { setNotice({ type: "error", text: err.message }); }
  }

  async function change(item, sign) {
    const amount = Number(amounts[item.id]);
    if (!amount || amount <= 0) { setNotice({ type: "error", text: `Type an amount in ${item.unit} first.` }); return; }
    try {
      await api(`/admin/inventory/${item.id}`, { method: "PATCH", body: { delta: sign * amount } });
      setAmounts(a => ({ ...a, [item.id]: "" }));
      setNotice({ type: "ok", text: `${item.name} ${sign > 0 ? "added" : "used"}: ${amount} ${item.unit}.` });
      load();
    } catch (err) { setNotice({ type: "error", text: err.message }); }
  }

  async function remove(item) {
    if (!window.confirm(`Remove ${item.name} from stock?`)) return;
    try {
      await api(`/admin/inventory/${item.id}`, { method: "DELETE", body: {} });
      setNotice({ type: "ok", text: `${item.name} removed.` });
      load();
    } catch (err) { setNotice({ type: "error", text: err.message }); }
  }

  const low = rows.filter(r => r.low).length;
  const shown = rows.filter(r => (!onlyLow || r.low) && (!query.trim() || r.name.toLowerCase().includes(query.trim().toLowerCase())));
  const togglePick = id => setPicked(p => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const allOn = shown.length > 0 && shown.every(r => picked.has(r.id));
  const toggleAll = () => setPicked(allOn ? new Set() : new Set(shown.map(r => r.id)));
  async function bulkRemove() {
    if (!window.confirm(`Remove ${picked.size} selected stock item${picked.size === 1 ? "" : "s"}?`)) return;
    await Promise.all([...picked].map(id => api(`/admin/inventory/${id}`, { method: "DELETE", body: {} }).catch(() => {})));
    setNotice({ type: "ok", text: `Removed ${picked.size} item(s).` });
    setPicked(new Set());
    load();
  }

  return (
    <div>
      <Notice notice={notice} />
      {low > 0 && <p className="low-stock" role="status">{low} item{low === 1 ? "" : "s"} at or below the reorder level.</p>}

      <form className="inline-form" onSubmit={add} aria-label="Add stock item">
        <div className="field"><label htmlFor="inv-name">Item</label><input id="inv-name" className="input" required maxLength={80} value={form.name} onChange={set("name")} /></div>
        <div className="field"><label htmlFor="inv-unit">Unit</label>
          <select id="inv-unit" className="input" value={form.unit} onChange={set("unit")}>{UNITS.map(u => <option key={u}>{u}</option>)}</select></div>
        <div className="field"><label htmlFor="inv-qty">Quantity now</label><input id="inv-qty" className="input" type="number" min="0" step="any" value={form.quantity} onChange={set("quantity")} /></div>
        <div className="field"><label htmlFor="inv-reorder">Reorder at</label><input id="inv-reorder" className="input" type="number" min="0" step="any" value={form.reorder_level} onChange={set("reorder_level")} /></div>
        <button className="btn" type="submit">Add item</button>
      </form>

      <div className="suggest">
        <span>Quick add:</span>
        {[["Paneer", "kg"], ["Cooking oil", "litre"], ["Atta", "kg"], ["Basmati rice", "kg"], ["Onions", "kg"], ["Milk", "litre"], ["Gas cylinder", "piece"]]
          .filter(([n]) => !rows.some(r => r.name.toLowerCase() === n.toLowerCase()))
          .map(([n, unit]) => <button type="button" key={n} onClick={() => { setForm(f => ({ ...f, name: n, unit })); document.getElementById("inv-qty").select(); }}>{n}</button>)}
      </div>

      {error && <div className="notice bad" role="alert">{error}</div>}
      <div className="admin-toolbar">
        <input className="input" type="search" aria-label="Search stock" placeholder="Search stock items…" value={query} onChange={e => setQuery(e.target.value)} />
        <label className="check"><input type="checkbox" checked={onlyLow} onChange={e => setOnlyLow(e.target.checked)} /> Low stock only ({low})</label>
        <ExportBar name="stock" rows={shown} />
      </div>
      {picked.size > 0 && (
        <div className="admin-toolbar bulk-bar" role="group" aria-label="Bulk stock actions">
          <span><strong>{picked.size}</strong> selected</span>
          <button className="btn danger small" onClick={bulkRemove}>Delete selected</button>
          <button className="btn ghost small" onClick={() => setPicked(new Set())}>Clear</button>
        </div>
      )}
      {loading ? <p>Loading stock…</p> : shown.length === 0 ? <p className="empty-cell">{rows.length === 0 ? "No stock items yet. Add paneer, oil, flour and so on." : "No stock items match your filter."}</p> : (
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Table">
          <table className="admin-table">
            <thead><tr><th scope="col"><input type="checkbox" checked={allOn} onChange={toggleAll} aria-label="Select all stock shown" /></th><th scope="col">Item</th><th scope="col">In stock</th><th scope="col">Reorder at</th><th scope="col">Use or add</th><th scope="col"><span className="sr-only">Remove</span></th></tr></thead>
            <tbody>
              {shown.map(r => (
                <tr key={r.id}>
                  <td><input type="checkbox" checked={picked.has(r.id)} onChange={() => togglePick(r.id)} aria-label={`Select ${r.name}`} /></td>
                  <td>{r.name}</td>
                  <td className={r.low ? "low-stock" : ""}>{r.quantity} {r.unit}{r.low ? " · low" : ""}</td>
                  <td>{r.reorder_level} {r.unit}</td>
                  <td>
                    <div className="row-actions">
                      <label className="sr-only" htmlFor={`amt-${r.id}`}>Amount for {r.name}</label>
                      <input id={`amt-${r.id}`} className="input" style={{ width: 90 }} type="number" min="0" step="any" value={amounts[r.id] || ""} onChange={e => setAmounts(a => ({ ...a, [r.id]: e.target.value }))} />
                      <button className="btn ghost small" onClick={() => change(r, +1)}>Add</button>
                      <button className="btn ghost small" onClick={() => change(r, -1)}>Use</button>
                    </div>
                  </td>
                  <td>
                    <div className="row-actions">
                      {r.low && canReorder && <button className="btn small" onClick={() => onReorder(r)}>Reorder</button>}
                      <button className="btn ghost small danger" onClick={() => remove(r)}>Remove</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ── Expenses ────────────────────────────────────────────
function Expenses() {
  const { rows, loading, error, load } = useList("/admin/expenses");
  const [notice, setNotice] = useState({ type: "", text: "" });
  const [form, setForm] = useState({ day: todayIST(), category: "ingredients", amount: "", note: "" });
  const [catFilter, setCatFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState(() => new Set());
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));
  const monthKey = todayIST().slice(0, 7);
  const thisMonth = rows.filter(r => r.day.startsWith(monthKey)).reduce((s, r) => s + r.amount, 0);
  const shown = rows.filter(r => (catFilter === "all" || r.category === catFilter) && (!query.trim() || `${r.day} ${r.category} ${r.note}`.toLowerCase().includes(query.trim().toLowerCase())));
  const togglePick = id => setPicked(p => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const { view, th, pager } = useTable(shown);
  // "Select all" means the rows on this page, so nothing out of sight gets deleted
  const allOn = view.length > 0 && view.every(r => picked.has(r.id));
  const toggleAll = () => setPicked(allOn ? new Set() : new Set(view.map(r => r.id)));
  async function bulkRemove() {
    if (!window.confirm(`Delete ${picked.size} selected expense${picked.size === 1 ? "" : "s"}?`)) return;
    await Promise.all([...picked].map(id => api(`/admin/expenses/${id}`, { method: "DELETE", body: {} }).catch(() => {})));
    setNotice({ type: "ok", text: `Deleted ${picked.size} expense(s).` });
    setPicked(new Set());
    load();
  }

  async function add(e) {
    e.preventDefault();
    try {
      await api("/admin/expenses", { method: "POST", body: { ...form, amount: Number(form.amount) } });
      setForm(f => ({ ...f, amount: "", note: "" }));
      setNotice({ type: "ok", text: "Expense saved." });
      load();
    } catch (err) { setNotice({ type: "error", text: err.message }); }
  }

  async function remove(r) {
    if (!window.confirm(`Delete this ${r.category} expense of ${rupees(r.amount)}?`)) return;
    try {
      await api(`/admin/expenses/${r.id}`, { method: "DELETE", body: {} });
      setNotice({ type: "ok", text: "Expense deleted." });
      load();
    } catch (err) { setNotice({ type: "error", text: err.message }); }
  }

  return (
    <div>
      <Notice notice={notice} />
      <p className="lead">This month so far: <strong>{rupees(thisMonth)}</strong></p>

      <form className="inline-form" onSubmit={add} aria-label="Add expense">
        <div className="field"><label htmlFor="exp-day">Date</label><input id="exp-day" className="input" type="date" required value={form.day} onChange={set("day")} /></div>
        <div className="field"><label htmlFor="exp-cat">Category</label>
          <select id="exp-cat" className="input" value={form.category} onChange={set("category")}>{EXPENSE_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}</select></div>
        <div className="field"><label htmlFor="exp-amt">Amount (₹)</label><input id="exp-amt" className="input" type="number" min="1" step="1" required value={form.amount} onChange={set("amount")} /></div>
        <div className="field"><label htmlFor="exp-note">Note</label><input id="exp-note" className="input" maxLength={200} value={form.note} onChange={set("note")} /></div>
        <button className="btn" type="submit">Save expense</button>
      </form>

      {error && <div className="notice bad" role="alert">{error}</div>}
      <div className="admin-toolbar">
        <select className="input" aria-label="Filter expense category" value={catFilter} onChange={e => setCatFilter(e.target.value)}>
          <option value="all">All categories</option>
          {EXPENSE_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        <input className="input" type="search" aria-label="Search expenses" placeholder="Search date or note…" value={query} onChange={e => setQuery(e.target.value)} />
        <ExportBar name="expenses" rows={shown} />
      </div>
      {picked.size > 0 && (
        <div className="admin-toolbar bulk-bar" role="group" aria-label="Bulk expense actions">
          <span><strong>{picked.size}</strong> selected</span>
          <button className="btn danger small" onClick={bulkRemove}>Delete selected</button>
          <button className="btn ghost small" onClick={() => setPicked(new Set())}>Clear</button>
        </div>
      )}
      {loading ? <p>Loading expenses…</p> : shown.length === 0 ? <p className="empty-cell">{rows.length === 0 ? "No expenses recorded yet." : "No expenses match your filter."}</p> : (
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Table">
          <table className="admin-table">
            <thead><tr><th scope="col"><input type="checkbox" checked={allOn} onChange={toggleAll} aria-label="Select all expenses shown" /></th>{th("day", "Date")}{th("category", "Category")}{th("amount", "Amount")}<th scope="col">Note</th><th scope="col"><span className="sr-only">Delete</span></th></tr></thead>
            <tbody>
              {view.map(r => (
                <tr key={r.id}>
                  <td><input type="checkbox" checked={picked.has(r.id)} onChange={() => togglePick(r.id)} aria-label={`Select expense ${r.id}`} /></td>
                  <td>{r.day}</td><td>{r.category}</td><td>{rupees(r.amount)}</td><td>{r.note}</td>
                  <td><button className="btn ghost small danger" onClick={() => remove(r)}>Delete</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pager}
    </div>
  );
}



// ── Daily sales ─────────────────────────────────────────
function Sales() {
  const { rows, loading, error, load } = useList("/admin/sales");
  const [notice, setNotice] = useState({ type: "", text: "" });
  const [form, setForm] = useState({ day: todayIST(), cash: "", digital: "", covers: "", note: "" });
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  async function save(e) {
    e.preventDefault();
    try {
      await api(`/admin/sales/${form.day}`, {
        method: "PUT",
        body: { cash: Number(form.cash || 0), digital: Number(form.digital || 0), covers: Number(form.covers || 0), note: form.note },
      });
      setNotice({ type: "ok", text: `Sales for ${form.day} saved.` });
      load();
    } catch (err) { setNotice({ type: "error", text: err.message }); }
  }

  async function fromOrders() {
    try {
      const s = await api(`/admin/order-summary?from=${form.day}&to=${form.day}`);
      setForm(f => ({ ...f, cash: String(s.cash), digital: String(s.digital) }));
      setNotice({ type: "ok", text: `${s.orders} paid orders on ${form.day}. Add any counter sales, then save.` });
    } catch (err) { setNotice({ type: "error", text: err.message }); }
  }

  function edit(r) {
    setForm({ day: r.day, cash: String(r.cash), digital: String(r.digital), covers: String(r.covers), note: r.note });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function remove(r) {
    if (!window.confirm(`Delete the sales record for ${r.day}?`)) return;
    try {
      await api(`/admin/sales/${r.day}`, { method: "DELETE", body: {} });
      setNotice({ type: "ok", text: `Sales for ${r.day} deleted.` });
      load();
    } catch (err) { setNotice({ type: "error", text: err.message }); }
  }

  return (
    <div>
      <Notice notice={notice} />
      <form className="inline-form" onSubmit={save} aria-label="Save daily sales">
        <div className="field"><label htmlFor="sale-day">Day</label><input id="sale-day" className="input" type="date" required value={form.day} onChange={set("day")} /></div>
        <div className="field"><label htmlFor="sale-cash">Cash (₹)</label><input id="sale-cash" className="input" type="number" min="0" step="1" value={form.cash} onChange={set("cash")} /></div>
        <div className="field"><label htmlFor="sale-digital">UPI / card (₹)</label><input id="sale-digital" className="input" type="number" min="0" step="1" value={form.digital} onChange={set("digital")} /></div>
        <div className="field"><label htmlFor="sale-covers">Guests served</label><input id="sale-covers" className="input" type="number" min="0" step="1" value={form.covers} onChange={set("covers")} /></div>
        <div className="field"><label htmlFor="sale-note">Note</label><input id="sale-note" className="input" maxLength={200} value={form.note} onChange={set("note")} /></div>
        <button className="btn" type="submit">Save day</button>
        <button className="btn ghost" type="button" onClick={fromOrders}>Fill from paid orders</button>
      </form>

      {error && <div className="notice bad" role="alert">{error}</div>}
      <ExportBar name="daily-sales" rows={rows} />
      {loading ? <p>Loading sales…</p> : rows.length === 0 ? <p className="empty-cell">No sales days recorded yet. Save today's totals above.</p> : (
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Table">
          <table className="admin-table">
            <thead><tr><th scope="col">Day</th><th scope="col">Cash</th><th scope="col">UPI / card</th><th scope="col">Total</th><th scope="col">Guests</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.day}>
                  <td>{r.day}</td><td>{rupees(r.cash)}</td><td>{rupees(r.digital)}</td><td>{rupees(r.cash + r.digital)}</td><td>{r.covers}</td>
                  <td className="row-actions">
                    <button className="btn ghost small" onClick={() => edit(r)}>Edit</button>
                    <button className="btn ghost small danger" onClick={() => remove(r)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}



// ── Reports ─────────────────────────────────────────────
function Reports() {
  const [range, setRange] = useState({ from: "", to: "" });
  const [report, setReport] = useState(null);
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const run = useCallback(() => {
    setLoading(true);
    const q = new URLSearchParams();
    if (range.from) q.set("from", range.from);
    if (range.to) q.set("to", range.to);
    api(`/admin/order-summary${q.toString() ? `?${q}` : ""}`).then(setOrders).catch(() => {});
    api(`/admin/report${q.toString() ? `?${q}` : ""}`)
      .then(r => { setReport(r); setError(""); })
      .catch(err => setError(err.message))
      .finally(() => setLoading(false));
  }, [range]);

  useEffect(() => { run(); }, [run]);

  return (
    <div>
      <form className="inline-form" onSubmit={e => { e.preventDefault(); run(); }} aria-label="Report period">
        <div className="field"><label htmlFor="rep-from">From</label><input id="rep-from" className="input" type="date" value={range.from} onChange={e => setRange(r => ({ ...r, from: e.target.value }))} /></div>
        <div className="field"><label htmlFor="rep-to">To</label><input id="rep-to" className="input" type="date" value={range.to} onChange={e => setRange(r => ({ ...r, to: e.target.value }))} /></div>
        <button className="btn" type="submit">Show report</button>
        <button className="btn ghost" type="button" onClick={() => setRange({ from: "", to: "" })}>All time</button>
      </form>

      {error && <div className="notice bad" role="alert">{error}</div>}
      {loading && !report && <p>Loading report…</p>}
      {report && (
        <>
          <div className="stat-row">
            <div className="stat-card"><span>Sales</span><b>{rupees(report.sales)}</b></div>
            <div className="stat-card"><span>Expenses</span><b>{rupees(report.expenses)}</b></div>
            <div className={`stat-card ${report.profit < 0 ? "is-neg" : ""}`}><span>Profit (sales − expenses)</span><b>{rupees(report.profit)}</b></div>
            <div className="stat-card"><span>Days recorded</span><b>{report.days}</b></div>
            <div className="stat-card"><span>Guests served</span><b>{report.covers}</b></div>
          </div>

          {orders?.top.length > 0 && <>
            <h4 style={{ marginBottom: 8 }}>Best sellers from table orders</h4>
            <ExportBar name="best-sellers" rows={orders.top} />
            <div className="table-wrap" tabIndex={0} role="region" aria-label="Table"><table className="admin-table">
              <thead><tr><th scope="col">Dish</th><th scope="col">Sold</th><th scope="col">Amount</th></tr></thead>
              <tbody>{orders.top.map(d => <tr key={d.name}><td>{d.name}</td><td>{d.qty}</td><td>{rupees(d.total)}</td></tr>)}</tbody>
            </table></div>
          </>}
          <h4 style={{ marginBottom: 8 }}>By month</h4>
          <ExportBar name="profit-and-loss" rows={report.months} />
          {report.months.length === 0 ? <p className="empty-cell">Nothing recorded in this period.</p> : (
            <div className="table-wrap" tabIndex={0} role="region" aria-label="Table">
              <table className="admin-table">
                <thead><tr><th scope="col">Month</th><th scope="col">Sales</th><th scope="col">Expenses</th><th scope="col">Profit</th></tr></thead>
                <tbody>{report.months.map(m => (
                  <tr key={m.month}><td>{m.month}</td><td>{rupees(m.sales)}</td><td>{rupees(m.spent)}</td><td className={m.profit < 0 ? "low-stock" : ""}>{rupees(m.profit)}</td></tr>
                ))}</tbody>
              </table>
            </div>
          )}

          <h4 style={{ margin: "24px 0 8px" }}>Expenses by category</h4>
          {report.byCategory.length === 0 ? <p className="empty-cell">No expenses in this period.</p> : (
            <div className="table-wrap" tabIndex={0} role="region" aria-label="Table">
              <table className="admin-table">
                <thead><tr><th scope="col">Category</th><th scope="col">Total</th></tr></thead>
                <tbody>{report.byCategory.map(c => <tr key={c.category}><td>{c.category}</td><td>{rupees(c.total)}</td></tr>)}</tbody>
              </table>
            </div>
          )}
          <p style={{ color: "var(--muted)", marginTop: 16, fontSize: "0.9rem" }}>
            Profit here is sales minus recorded expenses. It does not include tax or the cost of stock used.
          </p>
        </>
      )}
    </div>
  );
}



// ── Bills and GST ───────────────────────────────────────
function Gst() {
  const [from, setFrom] = useState(`${todayIST().slice(0, 7)}-01`);
  const [to, setTo] = useState(todayIST);
  const { rows, loading, error } = useList(`/admin/gst?from=${from}&to=${to}`);
  const creditNotes = useList(`/admin/credit-notes?from=${from}&to=${to}`);
  const paid = rows.filter(r => r.status === "paid");
  const own = paid.filter(r => !r.source);
  const sum = (list, key) => Math.round(list.reduce((s, r) => s + r[key], 0) * 100) / 100;
  const cnTotal = sum(creditNotes.rows || [], "amount");
  const netCollected = Math.max(0, sum(own, "total") - cnTotal);
  const totals = [
    ["Bills paid", paid.length],
    ["Taxable value", rupees(sum(own, "taxable"))],
    ["CGST", rupees(sum(own, "cgst"))],
    ["SGST", rupees(sum(own, "sgst"))],
    ["Credit notes", `${(creditNotes.rows || []).length} (−${rupees(cnTotal)})`],
    ["Net collected", rupees(netCollected)],
    ["Via delivery apps", rupees(sum(paid.filter(r => r.source), "total"))],
  ];
  const sheet = rows.map(r => ({
    Invoice: r.invoice_no, Date: r.invoice_day, Status: r.status, Channel: r.source || "restaurant", Subtotal: r.subtotal, Discount: r.discount,
    Taxable: r.taxable, "GST %": r.tax_rate, CGST: r.cgst, SGST: r.sgst, "Round off": r.roundOff, Total: r.total,
  }));

  const { view, th, pager } = useTable(rows);

  return (
    <div>
      <div className="inline-form">
        <div className="field"><label htmlFor="gst-from">From</label><input id="gst-from" className="input" type="date" value={from} onChange={e => setFrom(e.target.value)} /></div>
        <div className="field"><label htmlFor="gst-to">To</label><input id="gst-to" className="input" type="date" value={to} onChange={e => setTo(e.target.value)} /></div>
      </div>
      <ExportBar name={`gst-${from}-to-${to}`} rows={sheet} period={`${from} to ${to}`} />
      {error && <div className="notice bad" role="alert">{error}</div>}
      <div className="stat-row">{totals.map(([label, value]) => <div className="stat-card" key={label}><span>{label}</span><b>{value}</b></div>)}</div>
      {loading ? <p>Loading bills…</p> : rows.length === 0 ? <p className="empty-cell">No bills in these dates.</p> : (
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Bills">
          <table className="admin-table">
            <thead><tr>{th("invoice_no", "Invoice")}{th("invoice_day", "Date")}{th("status", "Status")}{th("taxable", "Taxable")}{th("tax", "CGST + SGST")}{th("total", "Total")}</tr></thead>
            <tbody>{view.map(r => <tr key={r.id}><td>{r.invoice_no}</td><td>{r.invoice_day}</td><td>{r.status}{r.source && `, ${r.source}`}</td><td>{r.taxable}</td><td>{r.tax}</td><td>{rupees(r.total)}</td></tr>)}</tbody>
          </table>
        </div>
      )}
      {pager}
    </div>
  );
}



// ── Purchases ───────────────────────────────────────────
function Purchases({ draft }) {
  const { rows, loading, error, load } = useList("/admin/purchases");
  const stock = useList("/admin/inventory");
  const [notice, setNotice] = useState({ type: "", text: "" });
  const [form, setForm] = useState({ day: todayIST(), supplier: "", itemId: draft?.itemId || "", quantity: draft?.qty || "", amount: "" });
  useEffect(() => {
    if (draft?.itemId) setForm(f => ({ ...f, itemId: String(draft.itemId), quantity: draft.qty ? String(draft.qty) : f.quantity }));
  }, [draft]);
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));
  const done = text => { setNotice({ type: "ok", text }); load(); stock.load(); };
  const fail = err => setNotice({ type: "error", text: err.message });

  function add(e) {
    e.preventDefault();
    api("/admin/purchases", { method: "POST", body: { ...form, itemId: Number(form.itemId), quantity: Number(form.quantity), amount: Number(form.amount) } })
      .then(() => { setForm(f => ({ ...f, itemId: "", quantity: "", amount: "" })); done("Purchase saved. Stock and expenses are updated."); })
      .catch(fail);
  }
  const remove = p => window.confirm(`Delete the purchase of ${p.item} from ${p.supplier}? Stock and expense are reversed.`)
    && api(`/admin/purchases/${p.id}`, { method: "DELETE", body: {} }).then(() => done("Purchase deleted.")).catch(fail);

  const { view, th, pager } = useTable(rows);

  return (
    <div>
      <Notice notice={notice} />
      <form className="inline-form" onSubmit={add} aria-label="Add purchase">
        <div className="field"><label htmlFor="pur-day">Date</label><input id="pur-day" className="input" type="date" required value={form.day} onChange={set("day")} /></div>
        <div className="field"><label htmlFor="pur-sup">Supplier</label><input id="pur-sup" className="input" required maxLength={60} list="suppliers" value={form.supplier} onChange={set("supplier")} />
          <datalist id="suppliers">{[...new Set(rows.map(r => r.supplier))].map(s => <option key={s} value={s} />)}</datalist></div>
        <div className="field"><label htmlFor="pur-item">Stock item</label>
          <select id="pur-item" className="input" required value={form.itemId} onChange={set("itemId")}>
            <option value="">Choose</option>{stock.rows.map(i => <option key={i.id} value={i.id}>{i.name} ({i.unit})</option>)}
          </select></div>
        <div className="field"><label htmlFor="pur-qty">Quantity</label><input id="pur-qty" className="input" type="number" min="0" step="any" required value={form.quantity} onChange={set("quantity")} /></div>
        <div className="field"><label htmlFor="pur-amt">Amount paid (₹)</label><input id="pur-amt" className="input" type="number" min="1" step="1" required value={form.amount} onChange={set("amount")} /></div>
        <button className="btn" type="submit">Save purchase</button>
      </form>
      {!stock.loading && stock.rows.length === 0 && <p className="lead">Add your items under Stock first.</p>}
      {error && <div className="notice bad" role="alert">{error}</div>}
      <ExportBar name="purchases" rows={rows} />
      {loading ? <p>Loading purchases…</p> : rows.length === 0 ? <p className="empty-cell">No purchases recorded yet.</p> : (
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Purchases">
          <table className="admin-table">
            <thead><tr>{th("day", "Date")}{th("supplier", "Supplier")}{th("item", "Item")}{th("quantity", "Quantity")}{th("amount", "Paid")}<th scope="col"><span className="sr-only">Delete</span></th></tr></thead>
            <tbody>{view.map(p => (
              <tr key={p.id}><td>{p.day}</td><td>{p.supplier}</td><td>{p.item}</td><td>{p.quantity} {p.unit}</td><td>{rupees(p.amount)}</td>
                <td><button className="btn ghost small danger" onClick={() => remove(p)}>Delete</button></td></tr>
            ))}</tbody>
          </table>
        </div>
      )}
      {pager}
    </div>
  );
}



// ── Day end ─────────────────────────────────────────────
function DayEnd() {
  const { settings } = useApp();
  const [day, setDay] = useState(todayIST);
  const [s, setSummary] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    setSummary(null);
    api(`/admin/order-summary?from=${day}&to=${day}`).then(r => { setSummary(r); setError(""); }).catch(e => setError(e.message));
  }, [day]);
  const lines = s ? [
    ["Bills paid", s.orders], ["Cash", s.cash], ["UPI or card", s.digital], ["Total", s.total],
    ["Discounts given", s.discount], ["GST included", s.tax],
    ["Restaurant", s.channels.restaurant], ["Zomato", s.channels.zomato], ["Swiggy", s.channels.swiggy],
  ] : [];
  return (
    <div>
      <div className="inline-form">
        <div className="field"><label htmlFor="day-end">Day</label><input id="day-end" className="input" type="date" value={day} onChange={e => setDay(e.target.value)} /></div>
        <button className="btn" disabled={!s} onClick={() => printReceipt(localStorage.getItem("paperWidth") || "80", "zreport")}>Print day report</button>
      </div>
      {error && <div className="notice bad" role="alert">{error}</div>}
      {!s ? <p>Loading…</p> : (
        <div className="receipt" id="zreport">
          <header><h2>{settings.name}</h2><p className="receipt-kind">Day report {day}</p></header>
          <table><tbody>{lines.map(([label, value]) => <tr key={label}><td>{label}</td><td>{label === "Bills paid" ? value : rupees(value)}</td></tr>)}</tbody></table>
          {s.top.length > 0 && <table><tbody>{s.top.map(d => <tr key={d.name}><td>{d.qty} × {d.name}</td><td>{rupees(d.total)}</td></tr>)}</tbody></table>}
        </div>
      )}
      <ExportBar name={`day-${day}`} rows={lines.map(([Item, Value]) => ({ Item, Value }))} period={day} withTotals={false} />
    </div>
  );
}

// ── Recipes / BOM & Auto Stock Movements ────────────────
function Recipes() {
  const { rows: recipes, load } = useList("/admin/recipes");
  const { rows: stock } = useList("/admin/inventory");
  const { rows: movements, load: loadMovements } = useList("/admin/stock-movements");
  const [menu, setMenu] = useState([]);
  const [dishId, setDishId] = useState("");
  const [itemId, setItemId] = useState("");
  const [qty, setQty] = useState("");
  const [notice, setNotice] = useState({ type: "", text: "" });

  useEffect(() => {
    api("/menu").then(list => {
      setMenu(list);
      if (list[0]) setDishId(list[0].id);
    }).catch(() => {});
  }, []);

  const currentLines = recipes.filter(r => r.dish_id === dishId);
  async function addLine(e) {
    e.preventDefault();
    const id = Number(itemId);
    const amount = Number(qty);
    if (!dishId || !id || !(amount > 0)) return;
    const next = [...currentLines.filter(l => l.item_id !== id).map(l => ({ item_id: l.item_id, qty_per_serving: l.qty_per_serving })), { item_id: id, qty_per_serving: amount }];
    try {
      await api(`/admin/recipes/${dishId}`, { method: "PUT", body: { lines: next } });
      setQty("");
      setNotice({ type: "ok", text: "Recipe line saved. Paid orders will auto-deduct this ingredient." });
      load();
    } catch (err) { setNotice({ type: "bad", text: err.message }); }
  }
  async function removeLine(lineItemId) {
    const next = currentLines.filter(l => l.item_id !== lineItemId).map(l => ({ item_id: l.item_id, qty_per_serving: l.qty_per_serving }));
    try {
      await api(`/admin/recipes/${dishId}`, { method: "PUT", body: { lines: next } });
      load();
    } catch (err) { setNotice({ type: "bad", text: err.message }); }
  }

  return (
    <div>
      <Notice notice={notice} />
      <form className="inline-form" onSubmit={addLine}>
        <div className="field"><label htmlFor="rc-dish">Dish</label><select id="rc-dish" className="input" value={dishId} onChange={e => setDishId(e.target.value)}>{menu.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></div>
        <div className="field"><label htmlFor="rc-item">Ingredient</label><select id="rc-item" className="input" value={itemId} onChange={e => setItemId(e.target.value)} required><option value="">Choose…</option>{stock.map(i => <option key={i.id} value={i.id}>{i.name} ({i.unit})</option>)}</select></div>
        <div className="field"><label htmlFor="rc-qty">Per serving</label><input id="rc-qty" className="input" type="number" step="0.01" min="0.01" value={qty} onChange={e => setQty(e.target.value)} required /></div>
        <button className="btn">Add to recipe</button>
      </form>
      <h3>Recipe for {menu.find(d => d.id === dishId)?.name || dishId}</h3>
      {currentLines.length === 0 ? <p className="empty">No ingredients linked yet. Add one above to enable automatic stock deduction on paid orders.</p> : (
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Recipe lines"><table className="admin-table">
          <thead><tr><th>Ingredient</th><th>Qty / serving</th><th><span className="sr-only">Remove</span></th></tr></thead>
          <tbody>{currentLines.map(l => <tr key={l.item_id}><td>{l.item_name}</td><td>{l.qty_per_serving} {l.unit}</td><td><button className="btn ghost small danger" onClick={() => removeLine(l.item_id)}>Remove</button></td></tr>)}</tbody>
        </table></div>
      )}
      <div className="section-head"><h3>Recent automatic stock deductions</h3><button className="btn ghost small" onClick={loadMovements}>Refresh</button></div>
      {movements.length === 0 ? <p className="empty">No stock movements recorded yet.</p> : (
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Stock movements"><table className="admin-table">
          <thead><tr><th>When</th><th>Item</th><th>Change</th><th>Reason</th></tr></thead>
          <tbody>{movements.slice(0, 30).map(m => <tr key={m.id}><td>{new Date(m.at).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })}</td><td>{m.item_name}</td><td>{m.delta}</td><td>{m.reason}</td></tr>)}</tbody>
        </table></div>
      )}
    </div>
  );
}



// ── Cash-drawer shifts (open / blind close) ─────────────
function Shifts() {
  const [data, setData] = useState({ active: null, history: [] });
  const [cash, setCash] = useState("0");
  const [note, setNote] = useState("");
  const [notice, setNotice] = useState({ type: "", text: "" });
  const load = () => api("/admin/shifts").then(setData).catch(e => setNotice({ type: "bad", text: e.message }));
  useEffect(() => { load(); }, []);

  async function submit(e) {
    e.preventDefault();
    const open = Boolean(data.active);
    const path = open ? "/admin/shifts/close" : "/admin/shifts/open";
    const body = open ? { counted_cash: Number(cash), note } : { opening_cash: Number(cash), note };
    try {
      const res = await api(path, { method: "POST", body });
      setCash("0");
      setNote("");
      setNotice({ type: "ok", text: open ? `Shift #${res.id} closed. Variance: ${rupees(res.variance)}.` : `Shift #${res.id} opened with ${rupees(res.opening_cash)}.` });
      load();
    } catch (err) { setNotice({ type: "bad", text: err.message }); }
  }

  return (
    <div>
      <Notice notice={notice} />
      <div className="card">
        <h3>{data.active ? `Shift #${data.active.id} is OPEN` : "No active shift"}</h3>
        {data.active && <p>Opened by {data.active.opened_by} at {new Date(data.active.opened_at).toLocaleString("en-IN")} with {rupees(data.active.opening_cash)} float.</p>}
        <form className="inline-form" onSubmit={submit}>
          <div className="field"><label htmlFor="sh-cash">{data.active ? "Counted cash in drawer (₹)" : "Opening float (₹)"}</label><input id="sh-cash" className="input" type="number" min="0" step="1" value={cash} onChange={e => setCash(e.target.value)} required /></div>
          <div className="field"><label htmlFor="sh-note">Note (optional)</label><input id="sh-note" className="input" value={note} onChange={e => setNote(e.target.value)} maxLength={200} /></div>
          <button className={data.active ? "btn danger" : "btn"}>{data.active ? "Close shift" : "Open shift"}</button>
        </form>
      </div>
      <h3>Shift history</h3>
      {data.history.length === 0 ? <p className="empty">No shifts recorded yet.</p> : (
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Shift history"><table className="admin-table">
          <thead><tr><th>#</th><th>Status</th><th>Opened</th><th>Float</th><th>Expected</th><th>Counted</th><th>Variance</th></tr></thead>
          <tbody>{data.history.map(s => (
            <tr key={s.id}><td>{s.id}</td><td>{s.status}</td><td>{s.opened_by} · {new Date(s.opened_at).toLocaleDateString("en-IN")}</td><td>{rupees(s.opening_cash)}</td><td>{s.status === "closed" ? rupees(s.expected_cash) : "—"}</td><td>{s.status === "closed" ? rupees(s.counted_cash) : "—"}</td><td style={{ color: s.variance < 0 ? "var(--chilli)" : undefined }}>{s.status === "closed" ? rupees(s.variance) : "—"}</td></tr>
          ))}</tbody>
        </table></div>
      )}
    </div>
  );
}

// ── Suppliers directory & purchase totals ───────────────
function Suppliers() {
  const { rows, loading, error, load } = useList("/admin/suppliers");
  const [form, setForm] = useState({ name: "", phone: "", gstin: "", email: "", terms_days: "0" });
  const [query, setQuery] = useState("");
  const [termsFilter, setTermsFilter] = useState("all");
  const [picked, setPicked] = useState(() => new Set());
  const [notice, setNotice] = useState({ type: "", text: "" });
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  async function add(e) {
    e.preventDefault();
    try {
      await api("/admin/suppliers", { method: "POST", body: { ...form, terms_days: Number(form.terms_days) || 0 } });
      setForm({ name: "", phone: "", gstin: "", email: "", terms_days: "0" });
      setNotice({ type: "ok", text: "Supplier added." });
      load();
    } catch (err) { setNotice({ type: "bad", text: err.message }); }
  }
  async function remove(id) {
    if (!window.confirm("Remove this supplier?")) return;
    try {
      await api(`/admin/suppliers/${id}`, { method: "DELETE", body: {} });
      setPicked(p => { const n = new Set(p); n.delete(id); return n; });
      setNotice({ type: "ok", text: "Supplier removed." });
      load();
    } catch (err) { setNotice({ type: "bad", text: err.message }); }
  }

  const q = query.trim().toLowerCase();
  const shown = rows.filter(s => {
    if (termsFilter === "cash" && Number(s.terms_days) > 0) return false;
    if (termsFilter === "credit" && !(Number(s.terms_days) > 0)) return false;
    if (!q) return true;
    return [s.name, s.phone, s.gstin, s.email].some(v => (v || "").toLowerCase().includes(q));
  });
  const togglePick = id => setPicked(p => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const allOn = shown.length > 0 && shown.every(s => picked.has(s.id));
  const toggleAll = () => setPicked(allOn ? new Set() : new Set(shown.map(s => s.id)));
  async function bulkRemove() {
    if (!window.confirm(`Remove ${picked.size} selected supplier${picked.size === 1 ? "" : "s"}?`)) return;
    await Promise.all([...picked].map(id => api(`/admin/suppliers/${id}`, { method: "DELETE", body: {} }).catch(() => {})));
    setNotice({ type: "ok", text: `Removed ${picked.size} supplier(s).` });
    setPicked(new Set());
    load();
  }

  return (
    <div>
      <Notice notice={notice} />
      <form className="inline-form" onSubmit={add} aria-label="Add supplier">
        <div className="field"><label htmlFor="sp-name">Supplier name</label><input id="sp-name" className="input" value={form.name} onChange={set("name")} maxLength={100} required /></div>
        <div className="field"><label htmlFor="sp-phone">Phone</label><input id="sp-phone" className="input" value={form.phone} onChange={set("phone")} maxLength={20} /></div>
        <div className="field"><label htmlFor="sp-gstin">GSTIN</label><input id="sp-gstin" className="input" value={form.gstin} onChange={set("gstin")} maxLength={15} placeholder="Optional" /></div>
        <div className="field"><label htmlFor="sp-terms">Credit days</label><input id="sp-terms" className="input" type="number" min="0" value={form.terms_days} onChange={set("terms_days")} /></div>
        <button className="btn">Add supplier</button>
      </form>
      {error && <div className="notice bad" role="alert">{error}</div>}
      <div className="admin-toolbar">
        <input className="input" type="search" aria-label="Search suppliers" placeholder="Search name, phone or GSTIN…" value={query} onChange={e => setQuery(e.target.value)} />
        <select className="input" aria-label="Filter payment terms" value={termsFilter} onChange={e => setTermsFilter(e.target.value)}>
          <option value="all">All terms</option>
          <option value="cash">Cash only</option>
          <option value="credit">Credit terms</option>
        </select>
        <ExportBar name="suppliers" rows={shown} />
      </div>
      {picked.size > 0 && (
        <div className="admin-toolbar bulk-bar" role="group" aria-label="Bulk supplier actions">
          <span><strong>{picked.size}</strong> selected</span>
          <button className="btn danger small" onClick={bulkRemove}>Delete selected</button>
          <button className="btn ghost small" onClick={() => setPicked(new Set())}>Clear</button>
        </div>
      )}
      {loading ? <p>Loading suppliers…</p> : shown.length === 0 ? <p className="empty">{rows.length === 0 ? "No suppliers added yet." : "No suppliers match your filter."}</p> : (
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Suppliers"><table className="admin-table">
          <thead><tr><th scope="col"><input type="checkbox" checked={allOn} onChange={toggleAll} aria-label="Select all suppliers shown" /></th><th scope="col">Name</th><th scope="col">Phone</th><th scope="col">GSTIN</th><th scope="col">Terms</th><th scope="col">Purchases</th><th scope="col">Total spent</th><th scope="col"><span className="sr-only">Delete</span></th></tr></thead>
          <tbody>{shown.map(s => (
            <tr key={s.id}>
              <td data-label="Select"><input type="checkbox" checked={picked.has(s.id)} onChange={() => togglePick(s.id)} aria-label={`Select ${s.name}`} /></td>
              <td data-label="Name">{s.name}</td>
              <td data-label="Phone">{s.phone || "—"}</td>
              <td data-label="GSTIN">{s.gstin || "—"}</td>
              <td data-label="Terms">{s.terms_days ? `${s.terms_days}d` : "Cash"}</td>
              <td data-label="Purchases">{s.purchase_count}</td>
              <td data-label="Total spent">{rupees(s.total_purchased)}</td>
              <td data-label=""><button className="btn ghost small danger" onClick={() => remove(s.id)}>Delete</button></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </div>
  );
}

// ── Wastage / Spoilage Log ──────────────────────────────
function Wastage() {
  const toast = useToast();
  const { rows, loading, error, load } = useList("/admin/wastage");
  const stock = useList("/admin/inventory");
  const [form, setForm] = useState({ day: todayIST(), itemId: "", quantity: "", cost: "", reason: "Spoiled" });
  const [notice, setNotice] = useState({ type: "", text: "" });
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));
  const monthKey = todayIST().slice(0, 7);
  const monthLoss = rows.filter(r => r.day.startsWith(monthKey)).reduce((s, r) => s + (r.cost || 0), 0);

  async function add(e) {
    e.preventDefault();
    try {
      await api("/admin/wastage", {
        method: "POST",
        body: { day: form.day, itemId: Number(form.itemId), quantity: Number(form.quantity), cost: Number(form.cost || 0), reason: form.reason },
      });
      setForm(f => ({ ...f, itemId: "", quantity: "", cost: "" }));
      setNotice({ type: "ok", text: "Wastage logged and stock deducted." });
      toast.success("Wastage logged. Stock ledger updated.");
      load();
      stock.load();
    } catch (err) {
      setNotice({ type: "bad", text: err.message });
      toast.error(err.message);
    }
  }

  async function undo(w) {
    try {
      await api(`/admin/wastage/${w.id}`, { method: "DELETE", body: {} });
      setNotice({ type: "ok", text: `Restored ${w.quantity} ${w.unit} of ${w.item_name}.` });
      toast.info("Wastage entry reversed.");
      load();
      stock.load();
    } catch (err) { toast.error(err.message); }
  }

  return (
    <div>
      <Notice notice={notice} />
      <p className="lead">Estimated wastage loss this month: <strong>{rupees(monthLoss)}</strong></p>
      <form className="inline-form" onSubmit={add} aria-label="Log kitchen wastage">
        <div className="field"><label htmlFor="ws-day">Date</label><input id="ws-day" className="input" type="date" value={form.day} onChange={set("day")} required /></div>
        <div className="field"><label htmlFor="ws-item">Stock item</label>
          <select id="ws-item" className="input" value={form.itemId} onChange={set("itemId")} required>
            <option value="">Choose…</option>
            {stock.rows.map(i => <option key={i.id} value={i.id}>{i.name} ({i.quantity} {i.unit})</option>)}
          </select>
        </div>
        <div className="field"><label htmlFor="ws-qty">Qty wasted</label><input id="ws-qty" className="input" type="number" min="0.01" step="any" value={form.quantity} onChange={set("quantity")} required /></div>
        <div className="field"><label htmlFor="ws-cost">Est. cost (₹)</label><input id="ws-cost" className="input" type="number" min="0" step="1" value={form.cost} onChange={set("cost")} placeholder="0" /></div>
        <div className="field"><label htmlFor="ws-reason">Reason</label>
          <select id="ws-reason" className="input" value={form.reason} onChange={set("reason")}>
            <option>Spoiled</option>
            <option>Expired</option>
            <option>Burnt / kitchen error</option>
            <option>Dropped / damaged</option>
            <option>Quality reject</option>
          </select>
        </div>
        <button className="btn" type="submit">Log wastage</button>
      </form>
      {error && <div className="notice bad" role="alert">{error}</div>}
      <ExportBar name="wastage-log" rows={rows} />
      {loading ? <p>Loading wastage log…</p> : rows.length === 0 ? <p className="empty">No wastage logged yet. Keep tracking to cut kitchen costs.</p> : (
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Wastage log"><table className="admin-table">
          <thead><tr><th>Date</th><th>Item</th><th>Qty</th><th>Est. cost</th><th>Reason</th><th>By</th><th><span className="sr-only">Undo</span></th></tr></thead>
          <tbody>{rows.map(w => (
            <tr key={w.id}>
              <td data-label="Date">{w.day}</td>
              <td data-label="Item"><strong>{w.item_name}</strong></td>
              <td data-label="Qty">{w.quantity} {w.unit}</td>
              <td data-label="Est. cost">{rupees(w.cost)}</td>
              <td data-label="Reason"><span className="status-chip amber">{w.reason}</span></td>
              <td data-label="By">{w.recorded_by || "—"}</td>
              <td data-label=""><button className="btn ghost small" onClick={() => undo(w)}>Undo</button></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </div>
  );
}

// ── Coupons / Promo Codes ───────────────────────────────
export function Coupons() {
  const toast = useToast();
  const { rows, loading, error, load } = useList("/admin/coupons");
  const [form, setForm] = useState({ code: "", kind: "percent", value: "10", min_order: "200", max_discount: "100", expires_at: "", note: "" });
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState(() => new Set());
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  const makeCode = () => {
    const words = ["TASTY", "JODHPUR", "FEAST", "WELCOME", "SPICE", "SAVE"];
    const w = words[Math.floor(Math.random() * words.length)];
    setForm(f => ({ ...f, code: `${w}${Math.floor(10 + Math.random() * 89)}` }));
  };

  async function add(e) {
    e.preventDefault();
    try {
      await api("/admin/coupons", {
        method: "POST",
        body: { ...form, value: Number(form.value), min_order: Number(form.min_order || 0), max_discount: Number(form.max_discount || 0) },
      });
      setForm({ code: "", kind: "percent", value: "10", min_order: "200", max_discount: "100", expires_at: "", note: "" });
      toast.success("Coupon created and ready to use at POS.");
      load();
    } catch (err) { toast.error(err.message); }
  }

  async function toggle(c) {
    try {
      await api(`/admin/coupons/${c.id}`, { method: "PATCH", body: { active: !c.active } });
      toast.info(`${c.code} ${c.active ? "paused" : "activated"}.`);
      load();
    } catch (err) { toast.error(err.message); }
  }

  async function remove(id) {
    try {
      await api(`/admin/coupons/${id}`, { method: "DELETE", body: {} });
      setPicked(p => { const n = new Set(p); n.delete(id); return n; });
      toast.success("Coupon deleted.");
      load();
    } catch (err) { toast.error(err.message); }
  }

  const q = query.trim().toLowerCase();
  const shown = rows.filter(c => !q || `${c.code} ${c.note}`.toLowerCase().includes(q));
  const togglePick = id => setPicked(p => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const allOn = shown.length > 0 && shown.every(c => picked.has(c.id));
  const toggleAll = () => setPicked(allOn ? new Set() : new Set(shown.map(c => c.id)));
  async function bulkRemove() {
    await Promise.all([...picked].map(id => api(`/admin/coupons/${id}`, { method: "DELETE", body: {} }).catch(() => {})));
    toast.success(`Deleted ${picked.size} coupon(s).`);
    setPicked(new Set());
    load();
  }

  return (
    <div>
      <form className="inline-form" onSubmit={add} aria-label="Create promo coupon">
        <div className="field" style={{ flex: "1 1 215px", minWidth: 200 }}>
          <label htmlFor="cp-code">Code</label>
          <div className="url-row">
            <input id="cp-code" className="input" style={{ textTransform: "uppercase", minWidth: 0, width: "100%" }} placeholder="SAVE10" maxLength={24} value={form.code} onChange={set("code")} required />
            <button type="button" className="btn ghost small" style={{ flex: "none" }} onClick={makeCode}>Auto</button>
          </div>
        </div>
        <div className="field"><label htmlFor="cp-kind">Type</label>
          <select id="cp-kind" className="input" value={form.kind} onChange={set("kind")}>
            <option value="percent">Percent (%)</option>
            <option value="flat">Flat (₹)</option>
          </select>
        </div>
        <div className="field"><label htmlFor="cp-val">{form.kind === "percent" ? "Percent off" : "Flat off (₹)"}</label><input id="cp-val" className="input" type="number" min="1" max={form.kind === "percent" ? 100 : 100000} value={form.value} onChange={set("value")} required /></div>
        <div className="field"><label htmlFor="cp-min">Min order (₹)</label><input id="cp-min" className="input" type="number" min="0" value={form.min_order} onChange={set("min_order")} /></div>
        {form.kind === "percent" && <div className="field"><label htmlFor="cp-max">Max cap (₹)</label><input id="cp-max" className="input" type="number" min="0" value={form.max_discount} onChange={set("max_discount")} /></div>}
        <div className="field"><label htmlFor="cp-exp">Expires (optional)</label><input id="cp-exp" className="input" type="date" value={form.expires_at} onChange={set("expires_at")} /></div>
        <button className="btn" type="submit">Create coupon</button>
      </form>
      {error && <div className="notice bad" role="alert">{error}</div>}
      <div className="admin-toolbar">
        <input className="input" type="search" placeholder="Search coupon code…" value={query} onChange={e => setQuery(e.target.value)} />
        <ExportBar name="coupons" rows={shown} />
      </div>
      {picked.size > 0 && (
        <div className="admin-toolbar bulk-bar">
          <span><strong>{picked.size}</strong> selected</span>
          <button className="btn danger small" onClick={bulkRemove}>Delete selected</button>
          <button className="btn ghost small" onClick={() => setPicked(new Set())}>Clear</button>
        </div>
      )}
      {loading ? <p>Loading coupons…</p> : shown.length === 0 ? <p className="empty">No promo coupons yet. Create one above to run offers &amp; happy hours.</p> : (
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Coupons"><table className="admin-table">
          <thead><tr><th><input type="checkbox" checked={allOn} onChange={toggleAll} aria-label="Select all coupons" /></th><th>Code</th><th>Offer</th><th>Min order</th><th>Expiry</th><th>Uses</th><th>Status</th><th><span className="sr-only">Delete</span></th></tr></thead>
          <tbody>{shown.map(c => (
            <tr key={c.id}>
              <td data-label="Select"><input type="checkbox" checked={picked.has(c.id)} onChange={() => togglePick(c.id)} aria-label={`Select ${c.code}`} /></td>
              <td data-label="Code"><code className="coupon-badge">{c.code}</code></td>
              <td data-label="Offer">{c.kind === "percent" ? `${c.value}% off${c.max_discount ? ` (up to ₹${c.max_discount})` : ""}` : `${rupees(c.value)} off`}</td>
              <td data-label="Min order">{c.min_order ? rupees(c.min_order) : "Any"}</td>
              <td data-label="Expiry">{c.expires_at || "No expiry"}</td>
              <td data-label="Uses">{c.uses}</td>
              <td data-label="Status">
                <button className={`pill ${c.active ? "pill-on" : "pill-off"}`} onClick={() => toggle(c)}>
                  {c.active ? "Active" : "Paused"}
                </button>
              </td>
              <td data-label=""><button className="btn ghost small danger" onClick={() => remove(c.id)}>Delete</button></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </div>
  );
}
