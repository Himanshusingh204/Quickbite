/** Live orders board (kitchen and counter), printable kitchen ticket and bill, and table QR codes. */
import { useEffect, useRef, useState } from "react";
import { api, API_URL } from "../lib/api.js";
import { useList } from "./Inbox.jsx";
import { useApp } from "../store/AppStore.jsx";
import { useUser } from "./user.js";
import { printOnly, printReceipt } from "./print.js";
import { NewOrder, chime } from "./NewOrder.jsx";

const rupees = n => `₹${Number(n || 0).toLocaleString("en-IN")}`;
const COLUMNS = [["new", "New", "preparing", "Start cooking"], ["preparing", "Cooking", "ready", "Mark ready"], ["ready", "Ready", "served", "Mark served"], ["served", "To be paid"]];

export function Orders() {
  const { rows, error, load, act } = useList("/admin/orders");
  const [ticket, setTicket] = useState(null); // { order, bill }
  const [taking, setTaking] = useState(false);
  const [sound, setSound] = useState(() => localStorage.getItem("orderSound") === "on");
  const heard = useRef(null);
  const [autoPrint, setAutoPrint] = useState(() => localStorage.getItem("autoKot") === "on");
  const [paper, setPaper] = useState(() => localStorage.getItem("paperWidth") || "80");
  const { user } = useUser();
  const calls = useList("/admin/calls");
  const loadCalls = calls.load;
  const lastCall = useRef(null);
  useEffect(() => {
    if (!calls.rows) return;
    const newest = Math.max(0, ...calls.rows.map(c => c.id));
    if (lastCall.current !== null && newest > lastCall.current && sound) chime();
    lastCall.current = newest;
  }, [calls.rows, sound]);
  const cancel = o => {
    const reason = window.prompt(`Cancel order ${o.id}? Tell the guest why (optional).`, "");
    if (reason !== null) act(`/admin/orders/${o.id}`, "PATCH", { status: "cancelled", reason });
  };
  const openBill = o => api(`/admin/orders/${o.id}/invoice`, { method: "POST", body: {} }).then(order => { setTicket({ order, bill: true }); load(); }).catch(e => window.alert(e.message));
  const discount = o => {
    const value = window.prompt(`Discount in rupees for order ${o.id}`, o.discount || "");
    if (value !== null) act(`/admin/orders/${o.id}/discount`, "PATCH", { discount: Number(value) });
  };
  const set = (o, status, method) => act(`/admin/orders/${o.id}`, "PATCH", { status, method });

  // The server says when something changed; the slow timer covers a dropped connection
  useEffect(() => {
    const refresh = () => { load(); loadCalls(); };
    const live = new EventSource(`${API_URL}/admin/events`, { withCredentials: true });
    live.onmessage = refresh;
    const t = setInterval(refresh, 30000);
    return () => { live.close(); clearInterval(t); };
  }, [load, loadCalls]);

  const waiting = rows?.filter(o => o.status === "new").length || 0;
  useEffect(() => { document.title = waiting ? `(${waiting}) New orders | Jhatpat Bites` : "Dashboard | Jhatpat Bites"; }, [waiting]);

  useEffect(() => {
    if (!rows) return;
    const newest = Math.max(0, ...rows.map(o => o.id));
    if (heard.current !== null && newest > heard.current) {
      if (sound) chime();
      const fresh = rows.find(o => o.id === newest);
      if (autoPrint && fresh) setTicket({ order: fresh, bill: false, auto: true });
    }
    heard.current = newest;
  }, [rows, sound, autoPrint]);
  const toggleSound = on => { setSound(on); localStorage.setItem("orderSound", on ? "on" : "off"); if (on) chime(); };

  const done = rows?.filter(o => o.status === "paid" || o.status === "cancelled") || [];
  return (
    <section>
      {error && <p className="notice bad" role="alert">{error}</p>}
      <div className="admin-toolbar">
        <button className="btn" onClick={() => setTaking(t => !t)} aria-expanded={taking}>New order</button>
        <label className="check"><input type="checkbox" checked={sound} onChange={e => toggleSound(e.target.checked)} /> Sound on new orders</label>
        <label className="check"><input type="checkbox" checked={autoPrint} onChange={e => { setAutoPrint(e.target.checked); localStorage.setItem("autoKot", e.target.checked ? "on" : "off"); }} /> Print kitchen ticket for new orders</label>
        <label>Printer paper <select value={paper} onChange={e => { setPaper(e.target.value); localStorage.setItem("paperWidth", e.target.value); }}><option value="80">80 mm</option><option value="58">58 mm</option><option value="a4">A4 invoice</option></select></label>
        <p>New orders appear on their own.</p>
      </div>
      {calls.rows?.length > 0 && (
        <ul className="calls" aria-live="assertive">
          {calls.rows.map(c => (
            <li key={c.id}>
              <b>Table {c.table_name}</b> {{ waiter: "is calling a waiter", water: "asks for water", bill: "wants the bill" }[c.kind]}
              <button className="btn small" onClick={() => calls.act(`/admin/calls/${c.id}`, "PATCH")}>Done</button>
            </li>
          ))}
        </ul>
      )}
      {taking && <NewOrder onDone={() => { setTaking(false); load(); }} />}
      <div className="board">
        {COLUMNS.map(([status, title, next, action]) => {
          const list = rows?.filter(o => o.status === status).reverse() || [];
          return (
            <div className={`column col-${status}`} key={status}>
              <h2>{title} <span>{list.length}</span></h2>
              {list.length === 0 && <p className="empty drop">{{ new: "Orders from tables appear here", preparing: "Press Start cooking on a new order", ready: "Food waiting to be served", served: "Served, not yet paid" }[status]}</p>}
              {list.map(o => (
                <article className="ticket-card" key={o.id}>
                  <h3>Table {o.table_name} <span>#{o.id}, {new Date(o.at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}</span></h3>
                  <ul>{o.items.map(i => <li key={i.id}><b>{i.qty}×</b> {i.name}</li>)}</ul>
                  {o.note && <p className="low-stock">{o.note}</p>}
                  {o.phone && <p><a href={`tel:${o.phone}`}>Call {o.phone}</a></p>}
                  <p>{rupees(o.total)}{o.paid_ref && <span className="pill paid">Paid online {rupees(o.paid_amount)}</span>}</p>
                  <div className="row-actions">
                    {next && <button className="btn small" onClick={() => set(o, next)}>{action}</button>}
                    {status === "served" && !o.paid_ref && <>
                      <button className="btn small" onClick={() => set(o, "paid", "cash")}>Paid cash</button>
                      <button className="btn small" onClick={() => set(o, "paid", "digital")}>Paid UPI/card</button>
                    </>}
                    <button className="btn ghost small" onClick={() => (status === "served" ? openBill(o) : setTicket({ order: o, bill: false }))}>{status === "served" ? "Bill" : "Kitchen ticket"}</button>
                    {!o.invoice_no && !o.rzp_order && user?.permissions.includes("finance") && <button className="btn ghost small" onClick={() => discount(o)}>Discount</button>}
                    <button className="btn danger small" onClick={() => cancel(o)}>Cancel</button>
                  </div>
                </article>
              ))}
            </div>
          );
        })}
      </div>

      {ticket && <Receipt key={`${ticket.order.id}-${ticket.bill}`} {...ticket} paper={paper} onClose={() => setTicket(null)} />}

      <h2>Finished</h2>
      {done.length === 0 ? <p className="empty">No finished orders yet.</p> : (
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Table"><table className="admin-table">
          <thead><tr><th>Order</th><th>Table</th><th>Total</th><th>Status</th><th><span className="sr-only">Bill</span></th></tr></thead>
          <tbody>{done.map(o => (
            <tr key={o.id}><td>#{o.id}{o.invoice_no && ` · ${o.invoice_no}`}</td><td>{o.table_name}</td><td>{rupees(o.total)}</td><td>{o.status}{o.method && ` (${o.method})`}{o.paid_ref && o.status === "cancelled" && <span className="pill due">Paid online: refund {rupees(o.paid_amount)} in Razorpay</span>}</td>
              <td>{o.status !== "cancelled" && <button className="btn ghost small" onClick={() => openBill(o)}>Bill</button>}
                {o.rating > 0 && <p>{"★".repeat(o.rating)} {o.review} <button className="btn ghost small" onClick={() => act(`/admin/orders/${o.id}/review`, "PATCH", { hidden: !o.hidden })}>{o.hidden ? "Show review" : "Hide review"}</button></p>}</td></tr>
          ))}</tbody>
        </table></div>
      )}
    </section>
  );
}

const money = n => Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function Receipt({ order, bill, paper, auto, onClose }) {
  const { settings } = useApp();
  useEffect(() => { if (auto) printReceipt(paper); }, [auto, paper]);
  const taxed = bill && order.tax > 0;
  const platform = order.source && (order.source === "zomato" ? "Zomato" : "Swiggy");
  return (
    <div className="modal">
      <div className={bill ? "receipt" : "receipt kot"} role="dialog" aria-label={bill ? "Bill" : "Kitchen ticket"} id="receipt">
        <header>
          <h2>{bill ? settings.name : "Kitchen ticket"}</h2>
          {bill && <p>{settings.address}{settings.gstin && <><br />GSTIN {settings.gstin}</>}{settings.fssai && <><br />FSSAI {settings.fssai}</>}</p>}
          {bill && <p className="receipt-kind">{taxed ? "Tax invoice" : "Cash receipt"}</p>}
        </header>
        <dl>
          {bill && <><dt>Bill no</dt><dd>{order.invoice_no}</dd></>}
          <dt>Order</dt><dd>#{order.id}</dd>
          <dt>{order.source ? "Source" : "Table"}</dt><dd>{order.table_name}</dd>
          <dt>Date</dt><dd>{new Date(order.at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</dd>
        </dl>
        <table>
          <thead><tr><th>Qty</th><th>Item</th>{bill && <><th>Rate</th><th>Amount</th></>}</tr></thead>
          <tbody>
            {order.items.map(i => <tr key={i.id}><td>{i.qty}</td><td>{i.name}</td>{bill && <><td>{money(i.price)}</td><td>{money(i.qty * i.price)}</td></>}</tr>)}
          </tbody>
        </table>
        {order.note && <p className="receipt-note">Note: {order.note}</p>}
        {bill && (
          <div className="receipt-sums">
            <p><span>Subtotal</span><span>{money(order.subtotal)}</span></p>
            {order.discount > 0 && <p><span>Discount</span><span>-{money(order.discount)}</span></p>}
            {taxed && <>
              <p><span>Taxable value (SAC 9963)</span><span>{money(order.taxable)}</span></p>
              <p><span>CGST {order.tax_rate / 2}%</span><span>{money(order.cgst)}</span></p>
              <p><span>SGST {order.tax_rate / 2}%</span><span>{money(order.sgst)}</span></p>
            </>}
            {order.roundOff !== 0 && <p><span>Round off</span><span>{money(order.roundOff)}</span></p>}
          </div>
        )}
        {bill && <p className="receipt-total"><span>Total</span><b>{rupees(order.total)}</b></p>}
        {bill && (order.paid_ref || order.method) && <p className="receipt-paid">Paid {order.paid_ref ? "online" : order.method === "cash" ? "in cash" : "by UPI/card"}</p>}
        {bill && taxed && Boolean(order.tax_inclusive) && <p><small>Menu prices include GST.</small></p>}
        {bill && platform && <p><small>Ordered on {platform}. GST is paid by {platform}.</small></p>}
        {bill && order.upi && <p className="receipt-upi"><img src={order.upi} alt="UPI payment QR code" /><br />Scan to pay by UPI</p>}
        {bill && <footer><p>* * * Thank you, visit again * * *</p>{settings.review_url && <p><small>How did we do? {settings.review_url}</small></p>}</footer>}
        <div className="row-actions no-print">
          <button className="btn small" onClick={() => printReceipt(paper)}>Print</button>
          <button className="btn ghost small" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}

export function Tables({ canEdit }) {
  const { settings } = useApp();
  const { rows, error, load, act } = useList("/admin/tables");
  const [name, setName] = useState("");
  const [problem, setProblem] = useState("");

  async function add(e) {
    e.preventDefault();
    try { await api("/admin/tables", { method: "POST", body: { name } }); setName(""); setProblem(""); load(); }
    catch (err) { setProblem(err.message); }
  }

  return (
    <section>
      {canEdit && (
        <form className="admin-toolbar" onSubmit={add}>
          <label>Table name or number <input value={name} onChange={e => setName(e.target.value)} maxLength={20} required /></label>
          <button className="btn">Add table</button>
        </form>
      )}
      {(error || problem) && <p className="notice bad" role="alert">{error || problem}</p>}
      {rows?.length === 0 && <p className="empty">Add a table to get its QR code, then print it and place it on the table.</p>}
      {rows?.length > 0 && <button className="btn ghost" onClick={() => printOnly(document.getElementById("qr-sheet"))}>Print all QR cards</button>}
      <div className="qr-sheet" id="qr-sheet">
        {rows?.map(t => (
          <figure key={t.id} className="qr-card">
            <h2>{settings.name}</h2>
            <img src={t.qr} alt={`QR code for table ${t.name}`} />
            <figcaption><span className="scan">Scan to order</span><b>Table {t.name}</b><p className="steps">1. Open your camera · 2. Pick dishes · 3. Send to the kitchen</p></figcaption>
            <div className="row-actions no-print">
              <a className="btn ghost small" href={t.url} target="_blank" rel="noreferrer">Open</a>
              <a className="btn ghost small" href={t.qr} download={`table-${t.name}.png`}>Download</a>
              {canEdit && <>
                <button className="btn ghost small" onClick={() => window.confirm("Make a new code? The printed one will stop working.") && act(`/admin/tables/${t.id}/renew`, "POST")}>New code</button>
                <button className="btn danger small" onClick={() => window.confirm(`Delete table ${t.name}?`) && act(`/admin/tables/${t.id}`, "DELETE")}>Delete</button>
              </>}
            </div>
          </figure>
        ))}
      </div>
    </section>
  );
}
