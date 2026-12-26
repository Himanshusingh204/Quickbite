/**
 * BackOffice.jsx — owner's ERP inside the dashboard: stock, expenses, daily sales, reports.
 * All data goes through the admin API (session cookie). Money is in whole rupees.
 */
import { useEffect, useState, useCallback } from "react";
import { api } from "../lib/api.js";
import { ExportBar } from "./ExportBar.jsx";
import { printReceipt } from "./print.js";
import StaffPay from "./StaffPay.jsx";

const SECTIONS = [
  ["stock", "Stock"],
  ["purchases", "Purchases"],
  ["expenses", "Expenses"],
  ["sales", "Daily sales"],
  ["reports", "Reports"],
  ["gst", "Bills and GST"],
  ["dayend", "Day end"],
  ["pay", "Staff pay"],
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
  return (
    <section aria-label="Back office" className="admin-panel">
            <p style={{ color: "var(--muted)", marginTop: "6px" }}>Stock, expenses, daily sales and reports.</p>
      <nav className="erp-tabs" aria-label="Back office sections">
        {SECTIONS.filter(([id]) => id === "stock" || can("finance")).map(([id, label]) => (
          <button key={id} className={section === id ? "btn small" : "btn ghost small"} aria-current={section === id ? "page" : undefined} onClick={() => setSection(id)}>
            {label}
          </button>
        ))}
      </nav>
      {section === "stock" && <Stock />}
      {section === "pay" && <StaffPay />}
      {section === "purchases" && <Purchases />}
      {section === "expenses" && <Expenses />}
      {section === "dayend" && <DayEnd />}
      {section === "sales" && <Sales />}
      {section === "reports" && <Reports />}
      {section === "gst" && <Gst />}
    </section>
  );
}

// ── Stock ───────────────────────────────────────────────
function Stock() {
  const { rows, loading, error, load } = useList("/admin/inventory");
  const [notice, setNotice] = useState({ type: "", text: "" });
  const [form, setForm] = useState({ name: "", unit: "kg", quantity: "0", reorder_level: "0" });
  const [amounts, setAmounts] = useState({});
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
      <ExportBar name="stock" rows={rows} />
      {loading ? <p>Loading stock…</p> : rows.length === 0 ? <p className="empty-cell">No stock items yet. Add paneer, oil, flour and so on.</p> : (
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Table">
          <table className="admin-table">
            <thead><tr><th scope="col">Item</th><th scope="col">In stock</th><th scope="col">Reorder at</th><th scope="col">Use or add</th><th scope="col"><span className="sr-only">Remove</span></th></tr></thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.id}>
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
                  <td><button className="btn ghost small danger" onClick={() => remove(r)}>Remove</button></td>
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
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));
  const monthKey = todayIST().slice(0, 7);
  const thisMonth = rows.filter(r => r.day.startsWith(monthKey)).reduce((s, r) => s + r.amount, 0);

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
      <ExportBar name="expenses" rows={rows} />
      {loading ? <p>Loading expenses…</p> : rows.length === 0 ? <p className="empty-cell">No expenses recorded yet.</p> : (
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Table">
          <table className="admin-table">
            <thead><tr><th scope="col">Date</th><th scope="col">Category</th><th scope="col">Amount</th><th scope="col">Note</th><th scope="col"><span className="sr-only">Delete</span></th></tr></thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.id}>
                  <td>{r.day}</td><td>{r.category}</td><td>{rupees(r.amount)}</td><td>{r.note}</td>
                  <td><button className="btn ghost small danger" onClick={() => remove(r)}>Delete</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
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
  const paid = rows.filter(r => r.status === "paid");
  const own = paid.filter(r => !r.source);
  const sum = (list, key) => Math.round(list.reduce((s, r) => s + r[key], 0) * 100) / 100;
  const totals = [
    ["Bills paid", paid.length],
    ["Taxable value", sum(own, "taxable")],
    ["CGST", sum(own, "cgst")],
    ["SGST", sum(own, "sgst")],
    ["Collected", rupees(sum(own, "total"))],
    ["Via delivery apps (GST paid by app)", rupees(sum(paid.filter(r => r.source), "total"))],
  ];
  const sheet = rows.map(r => ({
    Invoice: r.invoice_no, Date: r.invoice_day, Status: r.status, Channel: r.source || "restaurant", Subtotal: r.subtotal, Discount: r.discount,
    Taxable: r.taxable, "GST %": r.tax_rate, CGST: r.cgst, SGST: r.sgst, "Round off": r.roundOff, Total: r.total,
  }));

  return (
    <div>
      <div className="inline-form">
        <div className="field"><label htmlFor="gst-from">From</label><input id="gst-from" className="input" type="date" value={from} onChange={e => setFrom(e.target.value)} /></div>
        <div className="field"><label htmlFor="gst-to">To</label><input id="gst-to" className="input" type="date" value={to} onChange={e => setTo(e.target.value)} /></div>
      </div>
      <ExportBar name={`gst-${from}-to-${to}`} rows={sheet} />
      {error && <div className="notice bad" role="alert">{error}</div>}
      <div className="stat-row">{totals.map(([label, value]) => <div className="stat-card" key={label}><span>{label}</span><b>{value}</b></div>)}</div>
      {loading ? <p>Loading bills…</p> : rows.length === 0 ? <p className="empty-cell">No bills in these dates.</p> : (
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Bills">
          <table className="admin-table">
            <thead><tr><th scope="col">Invoice</th><th scope="col">Date</th><th scope="col">Status</th><th scope="col">Taxable</th><th scope="col">CGST + SGST</th><th scope="col">Total</th></tr></thead>
            <tbody>{rows.map(r => <tr key={r.id}><td>{r.invoice_no}</td><td>{r.invoice_day}</td><td>{r.status}{r.source && `, ${r.source}`}</td><td>{r.taxable}</td><td>{r.tax}</td><td>{rupees(r.total)}</td></tr>)}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ── Purchases ───────────────────────────────────────────
function Purchases() {
  const { rows, loading, error, load } = useList("/admin/purchases");
  const stock = useList("/admin/inventory");
  const [notice, setNotice] = useState({ type: "", text: "" });
  const [form, setForm] = useState({ day: todayIST(), supplier: "", itemId: "", quantity: "", amount: "" });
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
            <thead><tr><th scope="col">Date</th><th scope="col">Supplier</th><th scope="col">Item</th><th scope="col">Quantity</th><th scope="col">Paid</th><th scope="col"><span className="sr-only">Delete</span></th></tr></thead>
            <tbody>{rows.map(p => (
              <tr key={p.id}><td>{p.day}</td><td>{p.supplier}</td><td>{p.item}</td><td>{p.quantity} {p.unit}</td><td>{rupees(p.amount)}</td>
                <td><button className="btn ghost small danger" onClick={() => remove(p)}>Delete</button></td></tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ── Day end ─────────────────────────────────────────────
function DayEnd() {
  const [day, setDay] = useState(todayIST);
  const [s, setSummary] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    setSummary(null);
    api(`/admin/order-summary?from=${day}&to=${day}`).then(r => { setSummary(r); setError(""); }).catch(e => setError(e.message));
  }, [day]);
  const lines = s ? [
    ["Bills paid", s.orders], ["Cash", rupees(s.cash)], ["UPI or card", rupees(s.digital)], ["Total", rupees(s.total)],
    ["Discounts given", rupees(s.discount)], ["GST included", rupees(s.tax)],
    ["Restaurant", rupees(s.channels.restaurant)], ["Zomato", rupees(s.channels.zomato)], ["Swiggy", rupees(s.channels.swiggy)],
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
          <h2>Day report {day}</h2>
          <table><tbody>{lines.map(([label, value]) => <tr key={label}><td>{label}</td><td>{value}</td></tr>)}</tbody></table>
          {s.top.length > 0 && <table><tbody>{s.top.map(d => <tr key={d.name}><td>{d.qty} × {d.name}</td><td>{rupees(d.total)}</td></tr>)}</tbody></table>}
        </div>
      )}
      <ExportBar name={`day-${day}`} rows={lines.map(([Item, Value]) => ({ Item, Value }))} />
    </div>
  );
}
