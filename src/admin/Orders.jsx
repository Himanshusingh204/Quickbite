/** Live orders board (kitchen and counter), printable kitchen ticket and bill, and table QR codes. */
import { useEffect, useRef, useState } from "react";
import { api } from "../lib/api.js";
import { useList } from "./Inbox.jsx";
import { useApp } from "../store/AppStore.jsx";
import { NewOrder, chime } from "./NewOrder.jsx";

const rupees = n => `₹${Number(n || 0).toLocaleString("en-IN")}`;
const COLUMNS = [["new", "New", "preparing", "Start cooking"], ["preparing", "Cooking", "ready", "Mark ready"], ["ready", "Ready", "served", "Mark served"], ["served", "To be paid"]];

/** Prints only the element marked "printing". */
export function printOnly(element) {
  element.classList.add("printing");
  document.body.classList.add("print-one");
  const done = () => { element.classList.remove("printing"); document.body.classList.remove("print-one"); window.removeEventListener("afterprint", done); };
  window.addEventListener("afterprint", done);
  window.print();
}

export function Orders() {
  const { rows, error, load, act } = useList("/admin/orders");
  const [ticket, setTicket] = useState(null); // { order, bill }
  const [taking, setTaking] = useState(false);
  const [sound, setSound] = useState(() => localStorage.getItem("orderSound") === "on");
  const heard = useRef(null);
  const set = (o, status, method) => act(`/admin/orders/${o.id}`, "PATCH", { status, method });

  useEffect(() => { const t = setInterval(load, 10000); return () => clearInterval(t); }, [load]);

  const waiting = rows?.filter(o => o.status === "new").length || 0;
  useEffect(() => { document.title = waiting ? `(${waiting}) New orders | Neel Chulha` : "Dashboard | Neel Chulha"; }, [waiting]);

  useEffect(() => {
    if (!rows) return;
    const newest = Math.max(0, ...rows.map(o => o.id));
    if (sound && heard.current !== null && newest > heard.current) chime();
    heard.current = newest;
  }, [rows, sound]);
  const toggleSound = on => { setSound(on); localStorage.setItem("orderSound", on ? "on" : "off"); if (on) chime(); };

  const done = rows?.filter(o => o.status === "paid" || o.status === "cancelled") || [];
  return (
    <section>
      {error && <p className="notice bad" role="alert">{error}</p>}
      <div className="admin-toolbar">
        <button className="btn" onClick={() => setTaking(t => !t)} aria-expanded={taking}>New order</button>
        <label className="check"><input type="checkbox" checked={sound} onChange={e => toggleSound(e.target.checked)} /> Sound on new orders</label>
        <p>This board refreshes every 10 seconds.</p>
      </div>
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
                  <p>{rupees(o.total)}</p>
                  <div className="row-actions">
                    {next && <button className="btn small" onClick={() => set(o, next)}>{action}</button>}
                    {status === "served" && <>
                      <button className="btn small" onClick={() => set(o, "paid", "cash")}>Paid cash</button>
                      <button className="btn small" onClick={() => set(o, "paid", "digital")}>Paid UPI/card</button>
                    </>}
                    <button className="btn ghost small" onClick={() => setTicket({ order: o, bill: status === "served" })}>{status === "served" ? "Bill" : "Kitchen ticket"}</button>
                    <button className="btn danger small" onClick={() => window.confirm(`Cancel order ${o.id}?`) && set(o, "cancelled")}>Cancel</button>
                  </div>
                </article>
              ))}
            </div>
          );
        })}
      </div>

      {ticket && <Receipt {...ticket} onClose={() => setTicket(null)} />}

      <h2>Finished</h2>
      {done.length === 0 ? <p className="empty">No finished orders yet.</p> : (
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Table"><table className="admin-table">
          <thead><tr><th>Order</th><th>Table</th><th>Total</th><th>Status</th><th><span className="sr-only">Bill</span></th></tr></thead>
          <tbody>{done.map(o => (
            <tr key={o.id}><td>#{o.id}</td><td>{o.table_name}</td><td>{rupees(o.total)}</td><td>{o.status}{o.method && ` (${o.method})`}</td>
              <td><button className="btn ghost small" onClick={() => setTicket({ order: o, bill: true })}>Bill</button>
                {o.rating > 0 && <p>{"★".repeat(o.rating)} {o.review} <button className="btn ghost small" onClick={() => act(`/admin/orders/${o.id}/review`, "PATCH", { hidden: !o.hidden })}>{o.hidden ? "Show review" : "Hide review"}</button></p>}</td></tr>
          ))}</tbody>
        </table></div>
      )}
    </section>
  );
}

function Receipt({ order, bill, onClose }) {
  const { settings } = useApp();
  return (
    <div className="modal">
      <div className="receipt" role="dialog" aria-label={bill ? "Bill" : "Kitchen ticket"} id="receipt">
        <h2>{bill ? settings.name : "Kitchen ticket"}</h2>
        {bill && <p>{settings.address}</p>}
        <p>Order #{order.id}, table {order.table_name}<br />{new Date(order.at).toLocaleString("en-IN")}</p>
        <table><tbody>
          {order.items.map(i => <tr key={i.id}><td>{i.qty} × {i.name}</td>{bill && <td>{rupees(i.qty * i.price)}</td>}</tr>)}
        </tbody></table>
        {order.note && <p>Note: {order.note}</p>}
        {bill && <p className="receipt-total"><span>Total</span><b>{rupees(order.total)}</b></p>}
        {bill && <p>Thank you. Visit again.</p>}
        <div className="row-actions no-print">
          <button className="btn small" onClick={() => printOnly(document.getElementById("receipt"))}>Print</button>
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
            <figcaption><b>Table {t.name}</b><br />Scan to see the menu and order</figcaption>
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
