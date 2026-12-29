/** Live orders board (kitchen and counter), printable kitchen ticket and bill, and table QR codes. */
import { useEffect, useRef, useState } from "react";
import { api, API_URL } from "../lib/api.js";
import { useList } from "./Inbox.jsx";
import { useApp } from "../store/AppStore.jsx";
import { useUser } from "./user.js";
import { printOnly, printReceipt } from "./print.js";
import { PiPlus, PiPrinter, PiSpeakerHigh, PiQrCode, PiDownloadSimple, PiArrowsClockwise, PiTrash, PiArrowSquareOut, PiBellRinging, PiFlame, PiCookingPot, PiReceipt, PiMagnifyingGlass, PiClock } from "react-icons/pi";
import { useTable } from "./useTable.jsx";
import { NewOrder, chime } from "./NewOrder.jsx";
import { useToast } from "./toast.jsx";
import { ConfirmModal, FormModal } from "./ConfirmModal.jsx";

function ageBadge(iso, now) {
  const mins = Math.max(0, Math.floor((now - Date.parse(iso)) / 60000));
  const tone = mins >= 20 ? "rose" : mins >= 10 ? "amber" : "emerald";
  return { mins, tone, label: mins < 1 ? "Just now" : mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins}m` };
}

const rupees = n => `₹${Number(n || 0).toLocaleString("en-IN")}`;
const formatTable = name => (/^table\s/i.test(String(name || "")) ? name : `Table ${name}`);
const COLUMNS = [
  ["new", "New", "preparing", "Start cooking", PiBellRinging],
  ["preparing", "Cooking", "ready", "Mark ready", PiFlame],
  ["ready", "Ready", "served", "Mark served", PiCookingPot],
  ["served", "To be paid", "", "", PiReceipt],
];

export function Orders({ find = "" }) {
  const { settings: shop } = useApp();
  const { rows, error, load, act } = useList("/admin/orders");
  const toast = useToast();
  const [ticket, setTicket] = useState(null); // { order, bill }
  const [taking, setTaking] = useState(false);
  const [sound, setSound] = useState(() => localStorage.getItem("orderSound") === "on");
  const heard = useRef(null);
  const [autoPrint, setAutoPrint] = useState(() => localStorage.getItem("autoKot") === "on");
  const [paper, setPaper] = useState(() => localStorage.getItem("paperWidth") || "80");
  const [doneQuery, setDoneQuery] = useState(find);
  const [doneStatus, setDoneStatus] = useState("all");
  const [activeQuery, setActiveQuery] = useState(find);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [modal, setModal] = useState(null); // { type: 'cancel'|'discount', order }
  const { user } = useUser();
  useEffect(() => {
    const t = setInterval(() => setNowTick(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);
  const calls = useList("/admin/calls");
  const loadCalls = calls.load;
  const lastCall = useRef(null);
  useEffect(() => {
    if (!calls.rows) return;
    const newest = Math.max(0, ...calls.rows.map(c => c.id));
    if (lastCall.current !== null && newest > lastCall.current && sound) chime();
    lastCall.current = newest;
  }, [calls.rows, sound]);
  const cancel = o => setModal({ type: "cancel", order: o });
  const openBill = o => api(`/admin/orders/${o.id}/invoice`, { method: "POST", body: {} }).then(order => { setTicket({ order, bill: true }); load(); }).catch(e => toast.error(e.message));
  const discount = o => setModal({ type: "discount", order: o });
  const set = (o, status, method) => act(`/admin/orders/${o.id}`, "PATCH", { status, method }).then(() => toast.success(`Order #${o.id} marked ${status}${method ? ` (${method})` : ""}.`));

  // The server says when something changed; the slow timer covers a dropped connection
  useEffect(() => {
    const refresh = () => { load(); loadCalls(); };
    const live = new EventSource(`${API_URL}/admin/events`, { withCredentials: true });
    live.onmessage = refresh;
    const t = setInterval(refresh, 30000);
    return () => { live.close(); clearInterval(t); };
  }, [load, loadCalls]);

  const waiting = rows?.filter(o => o.status === "new").length || 0;
  useEffect(() => { document.title = waiting ? `(${waiting}) New orders | ${shop.name}` : `Dashboard | ${shop.name}`; }, [waiting, shop.name]);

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

  const dq = doneQuery.trim().toLowerCase();
  const done = (rows?.filter(o => o.status === "paid" || o.status === "cancelled") || []).filter(o => {
    if (doneStatus !== "all" && o.status !== doneStatus) return false;
    if (!dq) return true;
    return [String(o.id), o.invoice_no, o.table_name, o.method, o.phone].some(v => (v || "").toLowerCase().includes(dq));
  });
  const { view: donePage, th, pager } = useTable(done);
  const totalDone = rows?.filter(o => o.status === "paid" || o.status === "cancelled").length || 0;
  return (
    <section>
      {error && <p className="notice bad" role="alert">{error}</p>}
      <div className="admin-toolbar orders-toolbar">
        <button className="btn" onClick={() => setTaking(t => !t)} aria-expanded={taking}><PiPlus aria-hidden="true" /> New order</button>
        <label className="chip-toggle"><input type="checkbox" checked={sound} onChange={e => toggleSound(e.target.checked)} /><PiSpeakerHigh aria-hidden="true" /> Sound alert</label>
        <label className="chip-toggle"><input type="checkbox" checked={autoPrint} onChange={e => { setAutoPrint(e.target.checked); localStorage.setItem("autoKot", e.target.checked ? "on" : "off"); }} /><PiPrinter aria-hidden="true" /> Auto-print KOT</label>
        <select className="input paper-select" aria-label="Printer paper size" value={paper} onChange={e => { setPaper(e.target.value); localStorage.setItem("paperWidth", e.target.value); }}><option value="80">80 mm thermal</option><option value="58">58 mm thermal</option><option value="a4">A4 invoice</option></select>
        <div className="search-field" style={{ maxWidth: 220 }}>
          <PiMagnifyingGlass aria-hidden="true" />
          <input className="input" type="search" aria-label="Filter active tickets" placeholder="Filter table / dish…" value={activeQuery} onChange={e => setActiveQuery(e.target.value)} />
        </div>
        <span className="live-dot-badge"><i aria-hidden="true" /> Live sync</span>
      </div>
      {calls.rows?.length > 0 && (
        <ul className="calls" aria-live="assertive">
          {calls.rows.map(c => (
            <li key={c.id}>
              <b>{formatTable(c.table_name)}</b> {{ waiter: "is calling a waiter", water: "asks for water", bill: "wants the bill" }[c.kind]}
              <button className="btn small" onClick={() => calls.act(`/admin/calls/${c.id}`, "PATCH")}>Done</button>
            </li>
          ))}
        </ul>
      )}
      {taking && <NewOrder onDone={() => { setTaking(false); load(); }} />}
      <div className="board">
        {COLUMNS.map(([status, title, next, action, ColIcon]) => {
          const aq = activeQuery.trim().toLowerCase();
          const list = (rows?.filter(o => o.status === status).reverse() || []).filter(o =>
            !aq || `${o.id} ${o.table_name} ${o.items.map(i => i.name).join(" ")}`.toLowerCase().includes(aq)
          );
          return (
            <div className={`column col-${status}`} key={status}>
              <h2><span className="col-title"><ColIcon aria-hidden="true" />{title}</span><span className="col-count">{list.length}</span></h2>
              {list.length === 0 && <div className="empty drop"><ColIcon aria-hidden="true" /><p>{{ new: "Table orders appear here", preparing: "Press Start cooking on a ticket", ready: "Dishes ready for pickup", served: "Awaiting payment" }[status]}</p></div>}
              {list.map(o => {
                const age = ageBadge(o.at, nowTick);
                return (
                <article className="ticket-card" key={o.id}>
                  <div className="ticket-top">
                    <h3>{formatTable(o.table_name)} <span>#{o.id}</span></h3>
                    <span className={`aging-badge ${age.tone}`} title={`Ordered at ${new Date(o.at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`}>
                      <PiClock aria-hidden="true" /> {age.label}
                    </span>
                  </div>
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
                );
              })}
            </div>
          );
        })}
      </div>

      {ticket && <Receipt key={`${ticket.order.id}-${ticket.bill}`} {...ticket} paper={paper} onClose={() => setTicket(null)} />}

      <div className="section-head" style={{ marginTop: 8 }}>
        <h2>Finished orders</h2>
        {totalDone > 0 && (
          <div className="admin-toolbar" style={{ marginBottom: 0 }}>
            <div className="search-field">
              <PiMagnifyingGlass aria-hidden="true" />
              <input className="input" type="search" aria-label="Search finished orders" placeholder="Order #, bill # or table…" value={doneQuery} onChange={e => setDoneQuery(e.target.value)} />
            </div>
            <select className="input" aria-label="Filter finished order status" value={doneStatus} onChange={e => setDoneStatus(e.target.value)}>
              <option value="all">All ({totalDone})</option>
              <option value="paid">Paid</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
        )}
      </div>
      {done.length === 0 ? <p className="empty">{totalDone === 0 ? "No finished orders yet." : "No finished orders match your filter."}</p> : (
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Finished orders"><table className="admin-table">
          <thead><tr>{th("id", "Order")}{th("table_name", "Table")}{th("total", "Total")}{th("status", "Status")}<th><span className="sr-only">Bill</span></th></tr></thead>
          <tbody>{donePage.map(o => (
            <tr key={o.id}>
              <td data-label="Order">
                <details className="order-more" open={find === String(o.id) || undefined}>
                  <summary><strong>#{o.id}</strong>{o.invoice_no && <span className="cell-sub">{o.invoice_no}</span>}</summary>
                  <ul>{o.items.map(i => <li key={i.id}>{i.qty} × {i.name} <span>{rupees(i.qty * i.price)}</span></li>)}</ul>
                  <p>{new Date(o.at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}{o.phone && ` · ${o.phone}`}</p>
                  {o.note && <p>Note: {o.note}</p>}
                  {o.cancel_reason && <p>Reason: {o.cancel_reason}</p>}
                </details>
              </td>
              <td data-label="Table">{o.table_name}</td>
              <td data-label="Total"><strong>{rupees(o.total)}</strong></td>
              <td data-label="Status">
                <span className={`status-chip ${o.status === "paid" ? "emerald" : "rose"}`}>
                  {o.status === "paid" ? `Paid${o.method ? ` · ${o.method}` : ""}` : "Cancelled"}
                </span>
                {o.paid_ref && o.status === "cancelled" && <span className="pill due">Refund {rupees(o.paid_amount)} in Razorpay</span>}
              </td>
              <td data-label="Actions" style={{ textAlign: "right" }}>
                {o.status !== "cancelled" && <button className="btn ghost small" onClick={() => openBill(o)}><PiReceipt aria-hidden="true" /> Bill</button>}
                {o.rating > 0 && <p className="cell-sub">{"★".repeat(o.rating)} {o.review} <button className="btn ghost small" onClick={() => act(`/admin/orders/${o.id}/review`, "PATCH", { hidden: !o.hidden })}>{o.hidden ? "Show" : "Hide"}</button></p>}
              </td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      {pager}

      <FormModal
        open={modal?.type === "cancel"}
        title={`Cancel order #${modal?.order?.id}?`}
        subtitle="Optional message shown on the guest's order tracker."
        fields={[{ key: "reason", label: "Reason (optional)", placeholder: "e.g. Out of paneer today", maxLength: 120 }]}
        initial={{ reason: "" }}
        submitLabel="Cancel order"
        danger
        onCancel={() => setModal(null)}
        onSubmit={vals => {
          const o = modal.order;
          setModal(null);
          act(`/admin/orders/${o.id}`, "PATCH", { status: "cancelled", reason: vals.reason || "" }).then(() => toast.info(`Order #${o.id} cancelled.`));
        }}
      />

      <FormModal
        open={modal?.type === "discount"}
        title={`Discount for order #${modal?.order?.id}`}
        subtitle="Enter a whole-rupee discount before the bill is numbered."
        fields={[{ key: "discount", label: "Discount amount (₹)", type: "number", min: 0, step: 1, required: true }]}
        initial={{ discount: modal?.order?.discount || 0 }}
        submitLabel="Apply discount"
        onCancel={() => setModal(null)}
        onSubmit={vals => {
          const o = modal.order;
          const amount = Number(vals.discount);
          if (!Number.isInteger(amount) || amount < 0) return "Enter a whole rupee amount.";
          setModal(null);
          act(`/admin/orders/${o.id}/discount`, "PATCH", { discount: amount }).then(() => toast.success(`Discount applied to order #${o.id}.`));
        }}
      />
    </section>
  );
}

const money = n => Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function Receipt({ order: initialOrder, bill, paper, auto, onClose }) {
  const { settings } = useApp();
  const { user } = useUser();
  const [order, setOrder] = useState(initialOrder);
  const [note, setNote] = useState("");
  const [modal, setModal] = useState(null);
  useEffect(() => { if (auto) printReceipt(paper); }, [auto, paper]);
  const taxed = bill && order.tax > 0;
  const platform = order.source && (order.source === "zomato" ? "Zomato" : "Swiggy");
  const canFinance = user?.permissions.includes("finance");

  const reloadInvoice = () =>
    api(`/admin/orders/${order.id}/invoice`, { method: "POST", body: {} })
      .then(fresh => { setOrder(fresh); setNote(""); })
      .catch(e => setNote(e.message));

  const editCustomer = () => setModal({ type: "b2b" });
  const issueCreditNote = () => {
    const credited = (order.creditNotes || []).reduce((s, c) => s + c.amount, 0);
    const max = order.total - credited;
    if (max <= 0) { setNote("This invoice has already been fully credited."); return; }
    setModal({ type: "credit", max });
  };
  const addSplitPayment = () => {
    const paid = (order.payments || []).reduce((s, p) => s + p.amount, 0);
    const remaining = order.total - paid;
    if (remaining <= 0) { setNote("Order is already fully paid."); return; }
    setModal({ type: "split", remaining });
  };

  return (
    <div className="modal">
      <div className={bill ? "receipt" : "receipt kot"} role="dialog" aria-label={bill ? "Bill" : "Kitchen ticket"} id="receipt">
        <header>
          {bill && <img className="receipt-logo" src={settings.logo_url || "/brand/mark.png"} alt="" width="40" height="40" />}
          <h2>{bill ? settings.name : "Kitchen ticket"}</h2>
          {!bill && <p className="kot-table">{order.source ? order.table_name : formatTable(order.table_name)} · #{order.id}</p>}
          {bill && <p>{settings.address}{settings.gstin && <><br />GSTIN {settings.gstin}</>}{settings.fssai && <><br />FSSAI {settings.fssai}</>}</p>}
          {bill && <p className="receipt-kind">{taxed ? "Tax invoice" : "Cash receipt"}</p>}
        </header>
        <dl>
          {bill && <><dt>Bill no</dt><dd>{order.invoice_no}</dd></>}
          <dt>Order</dt><dd>#{order.id}</dd>
          <dt>{order.source ? "Source" : "Table"}</dt><dd>{order.table_name}</dd>
          <dt>Date</dt><dd>{new Date(order.at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</dd>
          {bill && taxed && <><dt>Place of supply</dt><dd>{order.place_of_supply || settings.place_of_supply || "Rajasthan (08)"}</dd></>}
          {bill && order.customer_name && <><dt>Bill to</dt><dd>{order.customer_name}</dd></>}
          {bill && order.customer_gstin && <><dt>Customer GSTIN</dt><dd>{order.customer_gstin}</dd></>}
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
              <p><span>Taxable value (SAC {order.sac || "996331"})</span><span>{money(order.taxable)}</span></p>
              <p><span>CGST {order.tax_rate / 2}%</span><span>{money(order.cgst)}</span></p>
              <p><span>SGST {order.tax_rate / 2}%</span><span>{money(order.sgst)}</span></p>
            </>}
            {order.roundOff !== 0 && <p><span>Round off</span><span>{money(order.roundOff)}</span></p>}
          </div>
        )}
        {bill && <p className="receipt-total"><span>Total</span><b>{rupees(order.total)}</b></p>}
        {bill && order.amountWords && <p className="receipt-words"><small>{order.amountWords}</small></p>}
        {bill && (order.paid_ref || order.method) && <p className="receipt-paid">Paid {order.paid_ref ? "online" : order.method === "cash" ? "in cash" : "by UPI/card"}</p>}
        {bill && taxed && <p><small>Reverse charge: No{order.tax_inclusive ? " · Menu prices include GST." : ""}</small></p>}
        {bill && platform && <p><small>Ordered on {platform}. GST is paid by {platform}.</small></p>}
        {bill && order.creditNotes?.length > 0 && (
          <div className="receipt-cn">
            <small><b>Credit Notes</b></small>
            {order.creditNotes.map(cn => (
              <p key={cn.id}><small>{cn.note_no} ({cn.note_day})</small><small>-{rupees(cn.amount)}</small></p>
            ))}
          </div>
        )}
        {bill && order.payments?.length > 0 && (
          <div className="receipt-cn">
            <small><b>Split Payments</b></small>
            {order.payments.map(p => (
              <p key={p.id}><small>{p.method === "cash" ? "Cash" : "UPI/Card"}</small><small>{rupees(p.amount)}</small></p>
            ))}
          </div>
        )}
        {bill && order.upi && <p className="receipt-upi"><img src={order.upi} alt="UPI payment QR code" /><br />Scan to pay by UPI</p>}
        {bill && <p className="receipt-sign"><small>For {settings.name} · Authorised Signatory</small></p>}
        {bill && <footer><p>{settings.receipt_footer || "* * * Thank you, visit again * * *"}</p>{settings.review_url && <p><small>How did we do? {settings.review_url}</small></p>}</footer>}
        {note && <p className="notice bad no-print" role="alert">{note}</p>}
        <div className="row-actions no-print">
          <button className="btn small" onClick={() => printReceipt(paper)}>Print</button>
          {bill && order.status !== "paid" && <button className="btn ghost small" onClick={addSplitPayment}>Split pay</button>}
          {bill && <button className="btn ghost small" onClick={editCustomer}>B2B / GSTIN</button>}
          {bill && canFinance && <button className="btn danger small" onClick={issueCreditNote}>Credit note</button>}
          <button className="btn ghost small" onClick={onClose}>Close</button>
        </div>
      </div>

      <FormModal
        open={modal?.type === "b2b"}
        title="B2B / GSTIN details"
        fields={[
          { key: "customer_name", label: "Customer / Company name", placeholder: "Optional" },
          { key: "customer_gstin", label: "15-char GSTIN", maxLength: 15, placeholder: "22AAAAA0000A1Z5" },
        ]}
        initial={{ customer_name: order.customer_name || "", customer_gstin: order.customer_gstin || "" }}
        submitLabel="Save to invoice"
        onCancel={() => setModal(null)}
        onSubmit={vals => {
          setModal(null);
          api(`/admin/orders/${order.id}/customer`, { method: "PATCH", body: { ...vals, place_of_supply: order.place_of_supply || "" } })
            .then(reloadInvoice).catch(e => setNote(e.message));
        }}
      />
      <FormModal
        open={modal?.type === "credit"}
        title="Issue credit note"
        subtitle={`Up to ₹${modal?.max || 0} remaining on ${order.invoice_no}.`}
        fields={[
          { key: "amount", label: "Amount (₹)", type: "number", min: 1, max: modal?.max, step: 1, required: true },
          { key: "reason", label: "Reason", placeholder: "Order adjustment", maxLength: 200 },
        ]}
        initial={{ amount: modal?.max || 0, reason: "Order adjustment" }}
        submitLabel="Issue credit note"
        danger
        onCancel={() => setModal(null)}
        onSubmit={vals => {
          setModal(null);
          api(`/admin/orders/${order.id}/credit-note`, { method: "POST", body: { amount: Number(vals.amount), reason: vals.reason } })
            .then(reloadInvoice).catch(e => setNote(e.message));
        }}
      />
      <FormModal
        open={modal?.type === "split"}
        title="Record split payment"
        subtitle={`Remaining due: ₹${modal?.remaining || 0}`}
        fields={[
          { key: "amount", label: "Amount (₹)", type: "number", min: 1, max: modal?.remaining, step: 1, required: true },
          { key: "method", label: "Method", type: "select", options: [["cash", "Cash"], ["digital", "UPI / Card"]] },
        ]}
        initial={{ amount: modal?.remaining || 0, method: "cash" }}
        submitLabel="Record payment"
        onCancel={() => setModal(null)}
        onSubmit={vals => {
          setModal(null);
          api(`/admin/orders/${order.id}/payments`, { method: "POST", body: { method: vals.method, amount: Number(vals.amount) } })
            .then(reloadInvoice).catch(e => setNote(e.message));
        }}
      />
    </div>
  );
}

export function Tables({ canEdit }) {
  const { settings } = useApp();
  const toast = useToast();
  const { rows, error, load, act } = useList("/admin/tables");
  const [name, setName] = useState("");
  const [problem, setProblem] = useState("");
  const [confirmState, setConfirmState] = useState(null);

  async function add(e) {
    e.preventDefault();
    try { await api("/admin/tables", { method: "POST", body: { name } }); toast.success(`Table "${name}" created with QR code.`); setName(""); setProblem(""); load(); }
    catch (err) { setProblem(err.message); toast.error(err.message); }
  }

  return (
    <section>
      <div className="admin-toolbar tables-toolbar">
        {canEdit && (
          <form className="tables-add-form" onSubmit={add}>
            <input className="input" aria-label="Table name or number" placeholder="e.g. 12, Terrace, Booth A" value={name} onChange={e => setName(e.target.value)} maxLength={20} required />
            <button className="btn"><PiPlus aria-hidden="true" /> Add table</button>
          </form>
        )}
        {rows?.length > 0 && <button className="btn ghost" onClick={() => printOnly(document.getElementById("qr-sheet"))}><PiPrinter aria-hidden="true" /> Print all QR cards</button>}
      </div>
      {(error || problem) && <p className="notice bad" role="alert">{error || problem}</p>}
      {rows?.some(t => /\/\/(localhost|127\.)/.test(t.url)) && <p className="notice bad" role="alert">These codes point to this computer only, so a guest&apos;s phone cannot open them. Set SITE_URL to your web address (or open the dashboard by it) before printing.</p>}
      {rows?.length === 0 && (
        <div className="empty-state">
          <PiQrCode aria-hidden="true" />
          <h3>No tables yet</h3>
          <p>Add a table above to generate its instant QR ordering tent card.</p>
        </div>
      )}
      <div className="qr-sheet" id="qr-sheet">
        {rows?.map(t => (
          <figure key={t.id} className="qr-card">
            <div className="qr-card-head">
              <img src={settings.logo_url || "/brand/mark.png"} alt="" width="28" height="28" />
              <h2>{settings.name}</h2>
            </div>
            <div className="qr-frame">
              <img src={t.qr} alt={`QR code for ${formatTable(t.name)}`} />
            </div>
            <figcaption>
              <span className="scan">Scan to order</span>
              <b>{formatTable(t.name)}</b>
              <p className="steps">1. Point camera · 2. Pick dishes · 3. Send to kitchen</p>
            </figcaption>
            <div className="qr-actions no-print">
              <a className="btn ghost small" href={t.url} target="_blank" rel="noreferrer"><PiArrowSquareOut aria-hidden="true" /> Open</a>
              <a className="btn ghost small" href={t.qr} download={`table-${t.name}.png`}><PiDownloadSimple aria-hidden="true" /> PNG</a>
              {canEdit && <>
                <button className="btn ghost small" onClick={() => setConfirmState({ title: `Renew QR for ${formatTable(t.name)}?`, message: "The currently printed QR code will stop working immediately.", confirmLabel: "Renew QR", onConfirm: () => { setConfirmState(null); act(`/admin/tables/${t.id}/renew`, "POST"); } })}><PiArrowsClockwise aria-hidden="true" /> Renew</button>
                <button className="btn danger small" onClick={() => setConfirmState({ title: `Delete ${formatTable(t.name)}?`, message: "This removes the table and disables its QR code.", confirmLabel: "Delete table", danger: true, onConfirm: () => { setConfirmState(null); act(`/admin/tables/${t.id}`, "DELETE"); } })}><PiTrash aria-hidden="true" /> Delete</button>
              </>}
            </div>
          </figure>
        ))}
      </div>
      <ConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.title}
        message={confirmState?.message}
        confirmLabel={confirmState?.confirmLabel}
        danger={confirmState?.danger}
        onConfirm={confirmState?.onConfirm}
        onCancel={() => setConfirmState(null)}
      />
    </section>
  );
}
