/** Ordering from the table. The QR code on each table opens /order?t=<secret>. Payment is at the counter. */
import { useEffect, useMemo, useState } from "react";
import { PiMinus, PiPlus, PiCheckCircleFill } from "react-icons/pi";
import { api } from "../lib/api.js";
import { useApp } from "../store/AppStore.jsx";
import { categories, labelFor, placeholderFor, thumb } from "../constants.js";
import { fallback } from "../components/MenuCard.jsx";
import { Link } from "../lib/router.jsx";
import { useStore, cartStore, tableStore, changeQty as change } from "../store/cart.js";

const STEPS = [["new", "Sent to the kitchen"], ["preparing", "Being cooked"], ["ready", "Ready"], ["served", "Served"], ["paid", "Paid"]];
const stored = () => { try { return JSON.parse(sessionStorage.getItem("orders")) || []; } catch { return []; } };

export default function Order() {
  const { menu, loading, reload } = useApp();
  const token = useState(() => new URLSearchParams(window.location.search).get("t") || tableStore.get())[0];
  const [table, setTable] = useState(null);
  const [problem, setProblem] = useState("");
  const cart = useStore(cartStore);
  const [note, setNote] = useState("");
  const [category, setCategory] = useState("all");
  const [busy, setBusy] = useState(false);
  const [codes, setCodes] = useState(stored);

  useEffect(() => {
    if (!token) return;
    api(`/tables/${token}`)
      .then(t => { setTable(t); tableStore.set(token); })
      .catch(e => { setProblem(e.message); tableStore.set(""); });
  }, [token]);

  const lines = useMemo(() => menu.filter(d => cart[d.id] && d.available !== false).map(d => ({ ...d, qty: cart[d.id] })), [menu, cart]);
  const total = lines.reduce((s, l) => s + l.price * l.qty, 0);

  async function place() {
    setBusy(true);
    setProblem("");
    try {
      const res = await api("/orders", { method: "POST", body: { table: token, note, items: lines.map(l => ({ id: l.id, qty: l.qty })) } });
      const next = [res.code, ...codes].slice(0, 5);
      sessionStorage.setItem("orders", JSON.stringify(next));
      setCodes(next);
      cartStore.set({});
      setNote("");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      setProblem(e.message);
      reload();
    } finally { setBusy(false); }
  }

  if (!token || (!table && problem)) {
    return (
      <div className="wrap pad center">
        <h1>Order from your table</h1>
        <p>{problem || "Point your phone camera at the QR code on your table. It opens the menu for that table."}</p>
        <Link className="btn" to="/menu">Browse the menu</Link>
      </div>
    );
  }

  const shown = menu.filter(d => category === "all" || d.category === category);
  return (
    <div className="wrap order-page">
      <h1>{table ? `Table ${table.name}` : "Loading your table…"}</h1>
      <p className="lead">Pick your dishes and send them to the kitchen. Pay at the counter when you finish.</p>
      {codes.map(c => <Tracker key={c} code={c} />)}
      {problem && <p className="notice bad" role="alert">{problem}</p>}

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
            {d.available === false ? <span className="flag off">Sold out</span> : cart[d.id] ? (
              <div className="stepper">
                <button onClick={() => change(d.id, -1)} aria-label={`One less ${d.name}`}><PiMinus size={16} /></button>
                <b aria-live="polite">{cart[d.id]}</b>
                <button onClick={() => change(d.id, 1)} aria-label={`One more ${d.name}`}><PiPlus size={16} /></button>
              </div>
            ) : <button className="btn ghost small" onClick={() => change(d.id, 1)} aria-label={`Add ${d.name}`}>Add</button>}
          </li>
        ))}
      </ul>

      {lines.length > 0 && (
        <div className="cart glass">
          <details>
            <summary>{lines.reduce((s, l) => s + l.qty, 0)} items, ₹{total}</summary>
            <ul>{lines.map(l => <li key={l.id}>{l.qty} × {l.name} <span>₹{l.qty * l.price}</span></li>)}</ul>
            <label className="field"><span>Note for the kitchen</span><input value={note} maxLength={200} onChange={e => setNote(e.target.value)} placeholder="Less spicy, no onion" /></label>
          </details>
          <button className="btn marigold" onClick={place} disabled={busy || !table}>{busy ? "Sending…" : "Send order"}</button>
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
      <div className="stars" role="group" aria-label="Rate your meal">
        {[1, 2, 3, 4, 5].map(n => <button key={n} aria-pressed={rating >= n} aria-label={`${n} stars`} onClick={() => setRating(n)}>★</button>)}
      </div>
      <label className="field"><span>Tell us about it (shown on our website)</span><input value={review} maxLength={240} onChange={e => setReview(e.target.value)} /></label>
      {error && <p className="notice bad" role="alert">{error}</p>}
      <button className="btn small" disabled={!rating} onClick={send}>Send review</button>
    </div>
  );
}

function Tracker({ code }) {
  const [order, setOrder] = useState(null);
  useEffect(() => {
    let stop = false, timer;
    const poll = () => api(`/orders/${code}`).then(o => {
      if (stop) return;
      setOrder(o);
      if (!["paid", "cancelled"].includes(o.status)) timer = setTimeout(poll, 15000);
    }).catch(() => { timer = setTimeout(poll, 30000); });
    poll();
    return () => { stop = true; clearTimeout(timer); };
  }, [code]);

  if (!order) return null;
  const at = STEPS.findIndex(s => s[0] === order.status);
  return (
    <section className="tracker" aria-live="polite">
      <h2><PiCheckCircleFill size={22} aria-hidden="true" /> Order {order.id}, ₹{order.total}</h2>
      {order.status === "cancelled" ? <p>This order was cancelled. Please ask our staff.</p> : (
        <ol>{STEPS.map(([id, label], i) => <li key={id} className={i <= at ? "done" : ""} aria-current={i === at ? "step" : undefined}>{label}</li>)}</ol>
      )}
      {order.status === "paid" && !order.rating && <Review code={code} onDone={rating => setOrder(o => ({ ...o, rating }))} />}
      {order.rating > 0 && <p>Thank you for rating your meal.</p>}
    </section>
  );
}
