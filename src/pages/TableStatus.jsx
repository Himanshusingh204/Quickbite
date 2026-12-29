/** What a table has ordered: live progress for each round, the bill so far and, once paid, the receipt. */
import { useCallback, useEffect, useState } from "react";
import { PiPlus, PiPrinter, PiCheck } from "react-icons/pi";
import { t } from "../lib/i18n.js";
import { api } from "../lib/api.js";
import { useApp } from "../store/AppStore.jsx";

const STEPS = [["new", "Sent to the kitchen"], ["preparing", "Being cooked"], ["ready", "Ready"], ["served", "Served"]];
const HEADLINE = {
  new: "The kitchen has your order", preparing: "Your food is being cooked",
  ready: "Your food is ready", served: "Enjoy your meal", paid: "Paid. Thank you for eating with us",
};
const rupees = n => `₹${Number(n || 0).toLocaleString("en-IN")}`;
const when = at => new Date(at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

// The orders this phone has seen at this table, kept for half a day. Only its own carry a code (to cancel, pay or rate).
const load = key => { try { return (JSON.parse(localStorage.getItem(key)) || []).filter(o => Date.now() - o.at < 12 * 3600_000); } catch { return []; } };
const save = (key, list) => { try { localStorage.setItem(key, JSON.stringify(list)); } catch { /* storage blocked: kept until the page closes */ } };

export function useVisit(token) {
  const key = `visit:${token}`;
  const [saved, setSaved] = useState(() => load(key));
  const [orders, setOrders] = useState(null);
  const [tick, setTick] = useState(0);
  const refresh = useCallback(() => setTick(n => n + 1), []);
  const seen = saved.map(o => o.id).join(",");

  useEffect(() => {
    if (!token) return;
    let stop = false, timer;
    const poll = () => api(`/tables/${token}/orders?seen=${seen}`)
      .then(res => {
        if (stop) return;
        setOrders(res.orders);
        // another phone, or our staff, may have added to this table
        setSaved(list => {
          const fresh = res.orders.filter(o => !list.some(s => s.id === o.id));
          if (!fresh.length) return list;
          const next = [...list, ...fresh.map(o => ({ id: o.id, at: Date.parse(o.at) }))];
          save(key, next);
          return next;
        });
        timer = setTimeout(poll, 15000);
      })
      .catch(e => { if (!stop && e.status !== 404) timer = setTimeout(poll, 30000); });
    poll();
    return () => { stop = true; clearTimeout(timer); };
  }, [token, key, seen, tick]);

  const remember = useCallback(order => setSaved(list => {
    const next = [...list.filter(o => o.id !== order.id), { id: order.id, code: order.code, at: Date.now() }];
    save(key, next);
    return next;
  }), [key]);
  const forget = () => { save(key, []); setSaved([]); setOrders([]); };
  const codeFor = id => saved.find(o => o.id === id)?.code;

  return { orders: orders || [], loaded: orders !== null, hasSaved: saved.length > 0, codeFor, remember, forget, refresh };
}

export function TableStatus({ visit, tableName, onAddMore, onPay, paying, payError }) {
  const { settings } = useApp();
  const [error, setError] = useState("");
  const { orders, codeFor, refresh } = visit;
  const live = orders.filter(o => o.status !== "cancelled");
  const open = live.filter(o => o.status !== "paid");
  const stage = ["new", "preparing", "ready", "served"].find(s => open.some(o => o.status === s)) || (live.length ? "paid" : null);
  const total = live.reduce((s, o) => s + o.total, 0);
  const due = open.filter(o => !o.paidOnline).reduce((s, o) => s + o.total, 0);
  const paidUp = live.length > 0 && !open.length;

  const lines = [];
  for (const i of live.flatMap(o => o.items)) {
    const same = lines.find(l => l.id === i.id && l.price === i.price);
    if (same) same.qty += i.qty; else lines.push({ ...i });
  }
  const sum = k => Math.round(live.reduce((s, o) => s + o[k], 0) * 100) / 100;
  const cancel = o => window.confirm(t("Cancel this order?")) && api(`/orders/${codeFor(o.id)}/cancel`, { method: "POST", body: {} })
    .then(refresh).catch(e => setError(e.message));
  const toRate = orders.find(o => o.status === "paid" && !o.rating && codeFor(o.id));

  if (!orders.length) return <p>{visit.loaded ? t("Nothing ordered yet.") : t("Loading your order…")}</p>;

  return (
    <>
      <div className="visit-head" aria-live="polite">
        <h2>{stage ? t(HEADLINE[stage]) : t("This order was cancelled.")}</h2>
        <button type="button" className="btn marigold" onClick={onAddMore}><PiPlus aria-hidden="true" /> {t("Add more items")}</button>
      </div>

      {orders.map((o, n) => {
        const at = o.status === "paid" ? STEPS.length - 1 : STEPS.findIndex(s => s[0] === o.status);
        const code = codeFor(o.id);
        return (
          <section className="tracker" key={o.id}>
            <h3>{t("Round {n}", { n: n + 1 })} <small>#{o.id}, {rupees(o.total)}</small></h3>
            {o.status === "cancelled" ? <p>{t("This order was cancelled.")} {o.reason || t("Please ask our staff.")}</p> : (
              <ol>{STEPS.map(([id, label], i) => <li key={id} className={i <= at ? "done" : ""} aria-current={i === at ? "step" : undefined}>{t(label)}</li>)}</ol>
            )}
            <p>{o.items.map(i => `${i.qty} × ${i.name}`).join(", ")}</p>
            {o.paidOnline && o.status !== "paid" && <p className="notice good">{t("Paid online. Thank you.")}</p>}
            {code && o.payable && <button type="button" className="btn marigold small" disabled={paying} onClick={() => onPay(code)}>{paying ? t("Opening payment…") : t("Pay ₹{total} now", { total: o.total })}</button>}
            {code && o.status === "new" && !o.paidOnline && <button type="button" className="btn ghost small" onClick={() => cancel(o)}>{t("Cancel order")}</button>}
          </section>
        );
      })}
      {(error || payError) && <p className="notice bad" role="alert">{error || payError}</p>}

      {live.length > 0 && (
        <section className="receipt-card" aria-label={paidUp ? t("Receipt") : t("Your bill so far")}>
          <header>
            <b>{settings.name}</b>
            <span>{settings.address}</span>
            {settings.gstin && <span>GSTIN {settings.gstin}</span>}
            {settings.fssai && <span>FSSAI {settings.fssai}</span>}
          </header>
          <h2>{paidUp ? <><PiCheck aria-hidden="true" /> {t("Receipt")}</> : t("Your bill so far")}</h2>
          <p className="receipt-meta">{t("Table {name}", { name: tableName })}, {when(live[0].at)}, {t("orders")} {live.map(o => `#${o.id}`).join(" ")}</p>
          {paidUp && live.some(o => o.invoiceNo) && <p className="receipt-meta">{t("Bill no")} {live.map(o => o.invoiceNo).filter(Boolean).join(", ")}</p>}
          <table>
            <thead><tr><th>{t("Dish")}</th><th>{t("Qty")}</th><th>{t("Amount")}</th></tr></thead>
            <tbody>{lines.map(l => <tr key={`${l.id}-${l.price}`}><td>{l.name}</td><td>{l.qty}</td><td>{rupees(l.qty * l.price)}</td></tr>)}</tbody>
            <tfoot>
              {sum("discount") > 0 && <tr><td colSpan="2">{t("Discount")}</td><td>-{rupees(sum("discount"))}</td></tr>}
              {sum("tax") > 0 && <><tr><td colSpan="2">CGST</td><td>₹{sum("cgst")}</td></tr><tr><td colSpan="2">SGST</td><td>₹{sum("sgst")}</td></tr></>}
              <tr className="grand"><td colSpan="2">{t("Total")}</td><td>{rupees(total)}</td></tr>
              {!paidUp && <tr><td colSpan="2">{t("To pay")}</td><td>{rupees(due)}</td></tr>}
            </tfoot>
          </table>
          {paidUp
            ? <p className="receipt-meta">{t("Paid by {how}.", { how: [...new Set(live.map(o => (o.paidOnline ? t("online payment") : o.method === "cash" ? t("cash") : t("UPI or card"))))].join(", ") })} {settings.receipt_footer}</p>
            : <p className="receipt-meta">{t("Pay at the counter when you finish. Your receipt appears here once paid.")}</p>}
          {paidUp && (
            <div className="receipt-actions">
              <button type="button" className="btn" onClick={() => window.print()}><PiPrinter aria-hidden="true" /> {t("Print or save receipt")}</button>
              <button type="button" className="btn ghost" onClick={() => { visit.forget(); onAddMore(); }}>{t("Start a new order")}</button>
            </div>
          )}
        </section>
      )}
      {toRate
        ? <Review code={codeFor(toRate.id)} onDone={refresh} />
        : orders.some(o => o.rating && codeFor(o.id)) && <p className="notice good" role="status">{t("Thank you for rating your meal.")}</p>}
    </>
  );
}

function Review({ code, onDone }) {
  const [rating, setRating] = useState(0);
  const [review, setReview] = useState("");
  const [error, setError] = useState("");
  const send = () => api(`/orders/${code}/review`, { method: "POST", body: { rating, review } }).then(onDone).catch(e => setError(e.message));
  return (
    <div className="visit-review">
      <div className="stars" role="group" aria-label={t("Rate your meal")}>
        {[1, 2, 3, 4, 5].map(n => <button key={n} type="button" aria-pressed={rating >= n} aria-label={`${n} stars`} onClick={() => setRating(n)}>★</button>)}
      </div>
      <label className="field"><span>{t("Tell us about it (shown on our website)")}</span><input value={review} maxLength={240} onChange={e => setReview(e.target.value)} /></label>
      {error && <p className="notice bad" role="alert">{error}</p>}
      <button type="button" className="btn small" disabled={!rating} onClick={send}>{t("Send review")}</button>
    </div>
  );
}
