/** Ordering from the table. The QR code on each table opens /order?t=<secret>. Payment is at the counter. */
import { t } from "../lib/i18n.js";
import { useEffect, useMemo, useRef, useState } from "react";
import { PiMinus, PiPlus, PiCheckCircleFill } from "react-icons/pi";
import { api } from "../lib/api.js";
import { useApp } from "../store/AppStore.jsx";
import { categories, labelFor, placeholderFor, thumb } from "../constants.js";
import { fallback } from "../components/MenuCard.jsx";
import { Link } from "../lib/router.jsx";
import { useStore, cartStore, tableStore, changeQty as change } from "../store/cart.js";

const STEPS = [["new", "Sent to the kitchen"], ["preparing", "Being cooked"], ["ready", "Ready"], ["served", "Served"], ["paid", "Paid"]];
// Kept for half a day, so closing the browser tab does not lose a meal that is still cooking
const stored = () => { try { return (JSON.parse(localStorage.getItem("myOrders")) || []).filter(o => Date.now() - o.at < 12 * 3600_000); } catch { return []; } };
// Sent with each order, so a second tap or a retry can never make two
const newKey = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, "0")).join("");
const CALLS = [["waiter", "Call a waiter"], ["water", "Bring water"], ["bill", "Bring the bill"]];

function useOnline() {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => { window.removeEventListener("online", update); window.removeEventListener("offline", update); };
  }, []);
  return online;
}

export default function Order() {
  const { menu, loading, reload } = useApp();
  const token = useState(() => new URLSearchParams(window.location.search).get("t") || tableStore.get())[0];
  const [table, setTable] = useState(null);
  const [problem, setProblem] = useState("");
  const cart = useStore(cartStore);
  const [note, setNote] = useState("");
  const [phone, setPhone] = useState("");
  const [category, setCategory] = useState("all");
  const [busy, setBusy] = useState(false);
  const [mine, setMine] = useState(stored);
  const [totals, setTotals] = useState({}); // what each live order costs, for the running total
  const [called, setCalled] = useState("");
  const online = useOnline();
  const key = useRef("");
  useEffect(() => { key.current = ""; }, [cart, note]); // a changed order is a new order

  useEffect(() => {
    if (!token) return;
    api(`/tables/${token}`)
      .then(t => { setTable(t); tableStore.set(token); })
      .catch(e => { setProblem(e.message); tableStore.set(""); });
  }, [token]);

  const lines = useMemo(() => menu.filter(d => cart[d.id] && d.available !== false).map(d => ({ ...d, qty: cart[d.id] })), [menu, cart]);
  const total = lines.reduce((s, l) => s + l.price * l.qty, 0);
  // Dishes picked earlier that the kitchen can no longer make
  const gone = loading ? [] : menu.filter(d => cart[d.id] && d.available === false);
  const running = mine.reduce((s, o) => s + (totals[o.code] || 0), 0);

  const callStaff = (kind, label) => api(`/tables/${token}/call`, { method: "POST", body: { kind } })
    .then(() => setCalled(t("{what}: our staff have been told.", { what: label })))
    .catch(e => setCalled(e.message));

  async function place() {
    setBusy(true);
    setProblem("");
    try {
      key.current ||= newKey();
      const res = await api("/orders", { method: "POST", body: { table: token, note, phone, key: key.current, expect: total, items: lines.map(l => ({ id: l.id, qty: l.qty })) } });
      const next = [{ code: res.code, at: Date.now() }, ...mine.filter(o => o.code !== res.code)].slice(0, 8);
      try { localStorage.setItem("myOrders", JSON.stringify(next)); } catch { /* storage blocked: tracked until the page closes */ }
      setMine(next);
      cartStore.set({});
      setNote("");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      setProblem(e.message);
      if (e.status === 404) { setTable(null); tableStore.set(""); } // the code was replaced or the table removed
      else api(`/tables/${token}`).then(setTable).catch(() => {});
      reload();
    } finally { setBusy(false); }
  }

  if (!token || (!table && problem)) {
    return <NoQrBooking menu={menu} problem={problem} lines={lines} total={total} />;
  }

  const shown = menu.filter(d => category === "all" || d.category === category);
  return (
    <div className="wrap order-page">
      <h1>{table ? t("Table {name}", { name: table.name }) : t("Loading your table…")}</h1>
      <p className="lead">{t("Pick your dishes and send them to the kitchen. Pay at the counter when you finish.")}</p>
      {!online && <p className="notice bad" role="status">{t("You are offline. Your picks are kept; send them when the connection is back.")}</p>}
      {table && /Android|iPhone|iPad/.test(navigator.userAgent) && <p><a className="btn ghost small" href={`jhatpatbites://order?t=${encodeURIComponent(token)}`}>{t("Have our app? Open this table in it")}</a></p>}
      {table?.blocked && <p className="notice bad" role="status">{table.blocked}</p>}
      {table && (
        <div className="table-calls" role="group" aria-label="Ask our staff">
          {CALLS.map(([kind, label]) => <button key={kind} className="btn ghost small" onClick={() => callStaff(kind, t(label))}>{t(label)}</button>)}
          {called && <p role="status">{called}</p>}
        </div>
      )}
      {mine.map(o => <Tracker key={o.code} code={o.code} onTotal={setTotals} />)}
      {mine.length > 1 && running > 0 && <p className="table-total">{t("Your orders together:")} <b>₹{running}</b> {t("before any discount or tax")}</p>}
      {problem && lines.length === 0 && <p className="notice bad" role="alert">{problem}</p>}
      {gone.length > 0 && <p className="notice bad" role="status">{t("Now sold out and left out of your order: {names}.", { names: gone.map(d => d.name).join(", ") })}</p>}

      <div className="chips sticky" role="group" aria-label="Cuisine">
        {categories.map(c => <button key={c} aria-pressed={category === c} onClick={() => setCategory(c)}>{labelFor(c)}</button>)}
      </div>
      {loading && <p>Loading the menu…</p>}
      <ul className="order-list">
        {shown.map(d => (
          <li key={d.id} className={d.available === false ? "is-unavailable" : ""}>
            <img src={thumb(d.image) || placeholderFor(d.category)} alt="" loading="lazy" onError={fallback} />
            <div>
              <h2><Link to={`/dish/${d.id}`}>{d.name}</Link></h2>
              <p><span className={`veg-mark ${d.veg !== false ? "is-veg" : "is-nonveg"}`} role="img" aria-label={d.veg !== false ? "Vegetarian" : "Non-vegetarian"} /> ₹{d.price}</p>
            </div>
            {d.available === false ? <span className="flag off">{t("Sold out")}</span> : cart[d.id] ? (
              <div className="stepper">
                <button onClick={() => change(d.id, -1)} aria-label={`One less ${d.name}`}><PiMinus size={16} /></button>
                <b aria-live="polite">{cart[d.id]}</b>
                <button onClick={() => change(d.id, 1)} aria-label={`One more ${d.name}`}><PiPlus size={16} /></button>
              </div>
            ) : <button className="btn ghost small" onClick={() => change(d.id, 1)} aria-label={`Add ${d.name}`}>{t("Add")}</button>}
          </li>
        ))}
      </ul>

      {lines.length > 0 && (
        <div className="cart glass">
          <details>
            <summary>{t(lines.length === 1 && lines[0].qty === 1 ? "1 item, ₹{total}" : "{n} items, ₹{total}", { n: lines.reduce((s, l) => s + l.qty, 0), total })}</summary>
            <ul>{lines.map(l => <li key={l.id}>{l.qty} × {l.name} <span>₹{l.qty * l.price}</span></li>)}</ul>
            <label className="field"><span>{t("Note for the kitchen")}</span><input value={note} maxLength={200} onChange={e => setNote(e.target.value)} placeholder={t("Less spicy, no onion")} /></label>
          </details>
          {problem && <p className="notice bad" role="alert">{problem}</p>}
          <label className="field"><span>{t("Your mobile number")}</span><input type="tel" inputMode="numeric" autoComplete="tel" value={phone} maxLength={14} onChange={e => setPhone(e.target.value)} placeholder={t("Staff may call to confirm")} /></label>
          <button className="btn marigold" onClick={place} disabled={busy || !table || !online || Boolean(table.blocked)}>{busy ? t("Sending…") : t("Send order")}</button>
        </div>
      )}
    </div>
  );
}

function Review({ code, onDone }) {
  const [rating, setRating] = useState(0);
  const [review, setReview] = useState("");
  const [error, setError] = useState("");
  const send = () => api(`/orders/${code}/review`, { method: "POST", body: { rating, review } }).then(() => onDone(rating)).catch(e => setError(e.message));
  return (
    <div>
      <div className="stars" role="group" aria-label={t("Rate your meal")}>
        {[1, 2, 3, 4, 5].map(n => <button key={n} aria-pressed={rating >= n} aria-label={`${n} stars`} onClick={() => setRating(n)}>★</button>)}
      </div>
      <label className="field"><span>{t("Tell us about it (shown on our website)")}</span><input value={review} maxLength={240} onChange={e => setReview(e.target.value)} /></label>
      {error && <p className="notice bad" role="alert">{error}</p>}
      <button className="btn small" disabled={!rating} onClick={send}>{t("Send review")}</button>
    </div>
  );
}

/** Razorpay's window is only downloaded when a guest chooses to pay. */
const loadCheckout = () => new Promise((resolve, reject) => {
  if (window.Razorpay) return resolve();
  const script = document.createElement("script");
  script.src = "https://checkout.razorpay.com/v1/checkout.js";
  script.onload = () => resolve();
  script.onerror = () => { script.remove(); reject(new Error("The payment window could not load. Please pay at the counter.")); };
  document.body.appendChild(script);
});

async function payOnline(code, setPaying, setError, done) {
  setPaying(true);
  setError("");
  try {
    await loadCheckout();
    const p = await api(`/orders/${code}/pay`, { method: "POST", body: {} });
    new window.Razorpay({
      key: p.key, order_id: p.orderId, amount: p.amount, currency: "INR", name: p.name,
      handler: answer => api(`/orders/${code}/pay/verify`, { method: "POST", body: answer }).then(done).catch(e => setError(e.message)),
      modal: { ondismiss: () => setPaying(false) },
    }).open();
  } catch (e) {
    setError(e.message);
    setPaying(false);
  }
}

function Tracker({ code, onTotal }) {
  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");
  const [paying, setPaying] = useState(false);
  const pay = () => payOnline(code, setPaying, setError, () => setOrder(o => ({ ...o, payable: false, paidOnline: true })));
  const cancel = () => window.confirm(t("Cancel this order?")) && api(`/orders/${code}/cancel`, { method: "POST", body: {} })
    .then(() => setOrder(o => ({ ...o, status: "cancelled", reason: "Cancelled by you" })))
    .catch(e => setError(e.message));
  useEffect(() => {
    if (order) onTotal(t => ({ ...t, [code]: order.status === "cancelled" ? 0 : order.total }));
  }, [order, code, onTotal]);
  useEffect(() => {
    let stop = false, timer;
    const poll = () => api(`/orders/${code}`).then(o => {
      if (stop) return;
      setOrder(o);
      if (!["paid", "cancelled"].includes(o.status)) timer = setTimeout(poll, 15000);
    }).catch(e => { if (!stop && e.status !== 404) timer = setTimeout(poll, 30000); });
    poll();
    return () => { stop = true; clearTimeout(timer); };
  }, [code]);

  if (!order) return null;
  const at = STEPS.findIndex(s => s[0] === order.status);
  return (
    <section className="tracker" aria-live="polite">
      <h2><PiCheckCircleFill size={22} aria-hidden="true" /> {t("Order {id}, ₹{total}", { id: order.id, total: order.total })}</h2>
      {order.status === "cancelled" ? <p>{t("This order was cancelled.")} {order.reason || t("Please ask our staff.")}</p> : (
        <ol>{STEPS.map(([id, label], i) => <li key={id} className={i <= at ? "done" : ""} aria-current={i === at ? "step" : undefined}>{t(label)}</li>)}</ol>
      )}
      <ul>{order.items.map(i => <li key={i.id}>{i.qty} × {i.name}</li>)}</ul>
      {order.payable && <button className="btn marigold small" onClick={pay} disabled={paying}>{paying ? t("Opening payment…") : t("Pay ₹{total} now", { total: order.total })}</button>}
      {order.paidOnline && <p className="notice good">{t("Paid online. Thank you.")}</p>}
      {order.status === "new" && !order.paidOnline && <button className="btn ghost small" onClick={cancel}>{t("Cancel order")}</button>}
      {error && <p className="notice bad" role="alert">{error}</p>}
      {order.status === "paid" && !order.rating && <Review code={code} onDone={rating => setOrder(o => ({ ...o, rating }))} />}
      {order.rating > 0 && <p>{t("Thank you for rating your meal.")}</p>}
    </section>
  );
}

/** When a guest opens /order without scanning a table QR code, let them book a table AND pre-order dishes safely. */
function NoQrBooking({ menu, problem, lines, total }) {
  const [tables, setTables] = useState([]);
  const [choice, setChoice] = useState("Any available table");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [date, setDate] = useState(() => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date()));
  const [time, setTime] = useState("19:30");
  const [guests, setGuests] = useState("2");
  const [status, setStatus] = useState({ busy: false, type: "", text: "" });
  const dirty = Boolean(name || phone || lines.length);

  useEffect(() => {
    api("/tables/public").then(setTables).catch(() => {});
  }, []);

  useEffect(() => {
    if (!dirty || status.type === "good") return;
    const warn = e => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, status.type]);

  async function submit(e) {
    e.preventDefault();
    setStatus({ busy: true, type: "", text: "" });
    const summary = lines.length
      ? `Pre-order: ${lines.map(l => `${l.qty}x ${l.name}`).join(", ")} (Est. ₹${total})`
      : "No pre-order dishes selected";
    const note = `[${choice}] ${summary}`.slice(0, 300);
    try {
      const res = await api("/reservations", {
        method: "POST",
        body: { name, phone, date, time, guests: Number(guests) || 2, note },
      });
      cartStore.set({});
      setName("");
      setPhone("");
      setStatus({
        busy: false,
        type: "good",
        text: `Request${res.ref ? ` #${res.ref}` : ""} received for ${choice}! Our staff will confirm shortly.`,
      });
    } catch (err) {
      setStatus({ busy: false, type: "bad", text: err.message });
    }
  }

  return (
    <div className="wrap pad noqr">
      <h1>{t("Book or order for your table")}</h1>
      <p className="lead">{problem || t("No QR code? Pick your table (or takeaway) below, select dishes if you like, and send your request directly to our staff.")}</p>

      <div className="noqr-grid">
        <div className="card">
          <h2>{t("Pick dishes (optional)")}</h2>
          <ul className="order-list">
            {menu.filter(d => d.available !== false).slice(0, 12).map(d => (
              <li key={d.id}>
                <img src={thumb(d.image) || placeholderFor(d.category)} alt="" loading="lazy" onError={fallback} />
                <div>
                  <h3>{d.name}</h3>
                  <p>₹{d.price}</p>
                </div>
                {lines.find(l => l.id === d.id) ? (
                  <div className="stepper">
                    <button type="button" onClick={() => change(d.id, -1)} aria-label={`One less ${d.name}`}><PiMinus size={16} /></button>
                    <b>{lines.find(l => l.id === d.id).qty}</b>
                    <button type="button" onClick={() => change(d.id, 1)} aria-label={`One more ${d.name}`}><PiPlus size={16} /></button>
                  </div>
                ) : (
                  <button type="button" className="btn ghost small" onClick={() => change(d.id, 1)}>{t("Add")}</button>
                )}
              </li>
            ))}
          </ul>
          <p><Link className="text-link" to="/menu">{t("Browse the full menu")}</Link></p>
        </div>

        <form className="card" onSubmit={submit}>
          <h2>{t("Your table request")}</h2>
          {lines.length > 0 && (
            <p className="notice good" role="status">
              {lines.reduce((s, l) => s + l.qty, 0)} dish(es) attached · Est. ₹{total}
            </p>
          )}
          <label className="field"><span>{t("Table or pickup")}</span>
            <select value={choice} onChange={e => setChoice(e.target.value)}>
              <option value="Any available table">Any available table</option>
              <option value="Takeaway / Self-Pickup">Takeaway / Self-Pickup</option>
              {tables.map(tb => <option key={tb.id} value={`Table ${tb.name}`}>Table {tb.name}</option>)}
            </select>
          </label>
          <label className="field"><span>{t("Your name")}</span><input value={name} onChange={e => setName(e.target.value)} maxLength={80} required /></label>
          <label className="field"><span>{t("Phone number")}</span><input type="tel" value={phone} onChange={e => setPhone(e.target.value)} maxLength={20} required /></label>
          <div className="row">
            <label className="field"><span>{t("Date")}</span><input type="date" value={date} min={date} onChange={e => setDate(e.target.value)} required /></label>
            <label className="field"><span>{t("Time")}</span><input type="time" value={time} onChange={e => setTime(e.target.value)} required /></label>
            <label className="field"><span>{t("Guests")}</span><input type="number" min="1" max="50" value={guests} onChange={e => setGuests(e.target.value)} required /></label>
          </div>
          {status.text && <p className={`notice ${status.type}`} role="status">{status.text}</p>}
          <button className="btn marigold" disabled={status.busy}>{status.busy ? t("Sending…") : t("Send table request")}</button>
        </form>
      </div>
    </div>
  );
}
