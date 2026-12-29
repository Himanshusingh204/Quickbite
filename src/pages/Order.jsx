/** Ordering from the table. The QR code on each table opens /order?t=<secret>. Payment is at the counter. */
import { t } from "../lib/i18n.js";
import { useEffect, useMemo, useRef, useState } from "react";
import { PiBellRinging, PiShoppingBag, PiX, PiArrowRight, PiArrowLeft, PiForkKnife, PiCalendarCheck, PiCheckCircle } from "react-icons/pi";
import { api } from "../lib/api.js";
import { PHONE_PATTERN, MOBILE_PATTERN } from "../lib/validate.js";
import { useApp } from "../store/AppStore.jsx";
import { OrderMenu, CartLines } from "./OrderMenu.jsx";
import { HowSteps } from "../components/CartBar.jsx";
import { Link, navigate } from "../lib/router.jsx";
import { useVisit, TableStatus } from "./TableStatus.jsx";
import { useStore, cartStore, tableStore } from "../store/cart.js";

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
  const [phone, setPhone] = useState(() => { try { return localStorage.getItem("guestPhone") || ""; } catch { return ""; } });
  const sheet = useRef(null);
  const [busy, setBusy] = useState(false);
  const visit = useVisit(token);
  const [view, setView] = useState(null); // "menu" or "status"; null until we know whether this table has ordered
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState("");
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
  const ordered = visit.hasSaved || visit.orders.length > 0;
  const showing = view ?? (ordered ? "status" : "menu");
  // decided once, so a poll never moves a guest away from the menu they are choosing from
  useEffect(() => { if (view === null && visit.loaded) setView(ordered ? "status" : "menu"); }, [view, visit.loaded, ordered]);
  const open = next => { setView(next); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const pay = code => payOnline(code, setPaying, setPayError, () => { setPaying(false); visit.refresh(); });

  const callStaff = (kind, label) => api(`/tables/${token}/call`, { method: "POST", body: { kind } })
    .then(() => setCalled(t("{what}: our staff have been told.", { what: label })))
    .catch(e => setCalled(e.message));

  async function place() {
    setBusy(true);
    setProblem("");
    try {
      key.current ||= newKey();
      const res = await api("/orders", { method: "POST", body: { table: token, note, phone, key: key.current, expect: total, items: lines.map(l => ({ id: l.id, qty: l.qty })) } });
      visit.remember(res);
      try { localStorage.setItem("guestPhone", phone); } catch { /* storage blocked */ }
      cartStore.set({});
      setNote("");
      sheet.current?.close();
      open("status");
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

  const count = lines.reduce((s, l) => s + l.qty, 0);
  const summary = t(count === 1 ? "1 item, ₹{total}" : "{n} items, ₹{total}", { n: count, total });
  const send = e => { e.preventDefault(); place(); };
  return (
    <div className="wrap order-page">
      <header className="om-head">
        <div>
          <h1>{table ? t("Table {name}", { name: table.name }) : t("Loading your table…")}</h1>
          <p>{t("Order from your phone. Pay when you finish.")}</p>
        </div>
        {table && (
          <details className="om-call">
            <summary className="btn ghost small"><PiBellRinging aria-hidden="true" /> {t("Call staff")}</summary>
            <div role="group" aria-label="Ask our staff">
              {CALLS.map(([kind, label]) => <button key={kind} type="button" onClick={e => { e.currentTarget.closest("details").open = false; callStaff(kind, t(label)); }}>{t(label)}</button>)}
            </div>
          </details>
        )}
      </header>
      {called && <p className="notice good" role="status">{called}</p>}
      {!online && <p className="notice bad" role="status">{t("You are offline. Your picks are kept; send them when the connection is back.")}</p>}
      {table?.blocked && <p className="notice bad" role="status">{table.blocked}</p>}
      {ordered && (
        <div className="om-tabs" role="group" aria-label={t("Menu or your order")}>
          <button type="button" aria-pressed={showing === "menu"} onClick={() => open("menu")}>{t("Add items")}</button>
          <button type="button" aria-pressed={showing === "status"} onClick={() => open("status")}>{t("Your order and bill")}</button>
        </div>
      )}

      {showing === "status" ? <TableStatus visit={visit} tableName={table?.name || ""} onAddMore={() => open("menu")} onPay={pay} paying={paying} payError={payError} /> : (
        <>
          {problem && lines.length === 0 && <p className="notice bad" role="alert">{problem}</p>}
          {gone.length > 0 && <p className="notice bad" role="status">{t("Now sold out and left out of your order: {names}.", { names: gone.map(d => d.name).join(", ") })}</p>}
          {!ordered && <HowSteps steps={["Tap Add on the dishes you want", "Tap View cart and send your order", "Follow your food here and pay when done"]} />}
          <OrderMenu menu={menu} loading={loading} />
          {table && /Android|iPhone|iPad/.test(navigator.userAgent) && <p><a className="text-link" href={`jhatpatbites://order?t=${encodeURIComponent(token)}`}>{t("Have our app? Open this table in it")}</a></p>}
        </>
      )}

      {lines.length > 0 && (
        <>
          <button type="button" className="om-bar" onClick={() => sheet.current.showModal()}>
            <i className="cart-count" aria-hidden="true"><PiShoppingBag /></i> <span>{summary}</span> <b>{t("View cart")} <PiArrowRight aria-hidden="true" /></b>
          </button>
          <dialog ref={sheet} className="om-sheet" aria-labelledby="sheet-title" onClick={e => e.target === e.currentTarget && e.currentTarget.close()}>
            <form onSubmit={send}>
              <div className="om-sheet-head">
                <h2 id="sheet-title">{t("Your order")}</h2>
                <button type="button" className="icon-btn" aria-label={t("Keep choosing")} onClick={() => sheet.current.close()}><PiX aria-hidden="true" /></button>
              </div>
              <CartLines lines={lines} />
              <label className="field"><span>{t("Note for the kitchen")}</span><input value={note} maxLength={200} onChange={e => setNote(e.target.value)} placeholder={t("Less spicy, no onion")} /></label>
              <label className="field"><span>{t("Your mobile number")}</span><input type="tel" inputMode="numeric" autoComplete="tel" required value={phone} maxLength={14} onChange={e => setPhone(e.target.value)} placeholder={t("Staff may call to confirm")} pattern={MOBILE_PATTERN} title={t("Enter a 10-digit mobile number")} /><small className="field-hint">{t("10 digits, for example 98765 43210")}</small></label>
              {problem && <p className="notice bad" role="alert">{problem}</p>}
              <button className="btn marigold om-send" disabled={busy || !table || !online || Boolean(table?.blocked)}>{busy ? t("Sending…") : <><span>{t("Send order")}</span> <b>₹{total}</b></>}</button>
            </form>
          </dialog>
        </>
      )}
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

/** When a guest opens /order without scanning a table QR code, let them book a table AND pre-order dishes safely. */
const draft = () => { try { return JSON.parse(sessionStorage.getItem("bookDraft")) || {}; } catch { return {}; } };

/** Where the guest is in the food order. */
function Steps({ at }) {
  return (
    <ol className="steps-bar">
      {["Choose dishes", "Your details", "We call you"].map((s, i) => <li key={s} className={i + 1 < at ? "done" : undefined} aria-current={i + 1 === at ? "step" : undefined}><b aria-hidden="true">{i + 1}</b>{t(s)}</li>)}
    </ol>
  );
}

/** No table code: two clear paths, order food or book a table, each on its own screen. */
function NoQrBooking({ menu, problem, lines, total }) {
  const step = new URLSearchParams(window.location.search).get("step");
  const [tables, setTables] = useState([]);
  const [choice, setChoice] = useState("Any available table");
  const [name, setName] = useState(() => draft().name || "");
  const [phone, setPhone] = useState(() => draft().phone || "");
  const [date, setDate] = useState(() => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date()));
  const [time, setTime] = useState("19:30");
  const [guests, setGuests] = useState("2");
  const [status, setStatus] = useState({ busy: false, type: "", text: "" });

  useEffect(() => {
    api("/tables/public").then(setTables).catch(() => {});
  }, []);
  // what was typed survives going back to add a dish
  useEffect(() => {
    try { sessionStorage.setItem("bookDraft", JSON.stringify({ name, phone })); } catch { /* storage blocked */ }
  }, [name, phone]);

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
      setStatus({
        busy: false,
        type: "good",
        text: `Request${res.ref ? ` #${res.ref}` : ""} received for ${choice}! Our staff will confirm shortly.`,
      });
      window.scrollTo(0, 0);
    } catch (err) {
      setStatus({ busy: false, type: "bad", text: err.message });
    }
  }

  if (status.type === "good") return (
    <div className="wrap pad noqr noqr-done">
      <PiCheckCircle aria-hidden="true" />
      <h1>{t("Request sent")}</h1>
      <p className="lead" role="status">{status.text}</p>
      <p>{t("Keep your phone nearby. Your table is booked once we call you.")}</p>
      <div className="actions">
        <Link to="/menu" className="btn marigold">{t("See the menu")}</Link>
        <Link to="/" className="btn ghost">{t("Back to home")}</Link>
      </div>
    </div>
  );

  if (step === "food") return (
    <div className="wrap pad noqr">
      <button type="button" className="noqr-back" onClick={() => navigate("/order")}><PiArrowLeft aria-hidden="true" /> {t("Back")}</button>
      <Steps at={1} />
      <h1>{t("Order food")}</h1>
      <HowSteps steps={["Tap Add on the dishes you want", "Tap View cart at the bottom", "Add your name and time, then send"]} />
      <OrderMenu menu={menu} loading={false} />
    </div>
  );

  if (step === "book") return (
    <div className="wrap pad noqr noqr-book">
      <button type="button" className="noqr-back" onClick={() => navigate("/order")}><PiArrowLeft aria-hidden="true" /> {t("Back")}</button>
      {lines.length > 0 && <Steps at={2} />}
      <h1>{lines.length ? t("Send your order") : t("Book a table")}</h1>
      <form className="card" onSubmit={submit}>
        {lines.length > 0 && (
          <div className="noqr-picked">
            <ul>{lines.map(l => <li key={l.id}><span>{l.qty} × {l.name}</span><b>₹{l.qty * l.price}</b></li>)}</ul>
            <p><span>{t("Estimated total")}</span><b>₹{total}</b></p>
            <button type="button" className="btn ghost small" onClick={() => navigate("/order?step=food")}>{t("Change dishes")}</button>
          </div>
        )}
        <p className="form-help">{t("Fill in your details, then press the button. We phone you to confirm.")}</p>
        <label className="field"><span>{t("Your name")}</span><input value={name} onChange={e => setName(e.target.value)} minLength={2} maxLength={80} autoComplete="name" required /><small className="field-hint">{t("The name we ask for when we call")}</small></label>
        <label className="field"><span>{t("Phone number")}</span><input type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={e => setPhone(e.target.value)} maxLength={20} pattern={PHONE_PATTERN} title={t("Use digits, for example 98765 43210")} required /><small className="field-hint">{t("10 digits, for example 98765 43210")}</small></label>
        <label className="field"><span>{t("Table or pickup")}</span>
          <select value={choice} onChange={e => setChoice(e.target.value)}>
            <option value="Any available table">Any available table</option>
            <option value="Takeaway / Self-Pickup">Takeaway / Self-Pickup</option>
            {tables.map(tb => <option key={tb.id} value={`Table ${tb.name}`}>Table {tb.name}</option>)}
          </select>
        </label>
        <div className="noqr-when">
          <label className="field"><span>{t("Date")}</span><input type="date" value={date} min={date} onChange={e => setDate(e.target.value)} required /></label>
          <label className="field"><span>{t("Time")}</span><input type="time" value={time} onChange={e => setTime(e.target.value)} required /></label>
          <label className="field"><span>{t("Guests")}</span><input type="number" min="1" max="50" value={guests} onChange={e => setGuests(e.target.value)} required /></label>
        </div>
        {status.text && <p className={`notice ${status.type}`} role="alert">{status.text}</p>}
        <button className="btn marigold om-send" disabled={status.busy}>{status.busy ? t("Sending…") : lines.length ? t("Send order request") : t("Send table request")}</button>
      </form>
    </div>
  );

  return (
    <div className="wrap pad noqr noqr-start">
      <h1>{t("What would you like to do?")}</h1>
      <p className="lead">{problem || t("Sitting with us? Scan the card on your table to order straight away.")}</p>
      <div className="noqr-choices">
        <button type="button" onClick={() => navigate("/order?step=food")}>
          <img src="/photos/gallery/thali.jpg" alt="" width="640" height="420" />
          <b><PiForkKnife aria-hidden="true" /> {t("Order food")}</b>
          <span>{t("Pick dishes, then tell us when you are coming or collecting.")}</span>
        </button>
        <button type="button" onClick={() => navigate("/order?step=book")}>
          <img src="/photos/gallery/jharokha.jpg" alt="" width="640" height="420" />
          <b><PiCalendarCheck aria-hidden="true" /> {t("Book a table")}</b>
          <span>{t("Choose a date, time and number of guests.")}</span>
        </button>
      </div>
    </div>
  );
}
