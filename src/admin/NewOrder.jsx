import { thumb } from "../constants.js";
/** Take an order for a table, a walk-in or takeaway. Also the short sound for a new order. */
import { useState } from "react";
import { api } from "../lib/api.js";
import { useApp } from "../store/AppStore.jsx";
import { useList } from "./Inbox.jsx";

export function chime() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  const ctx = new Audio();
  [880, 1175].forEach((hz, i) => {
    const osc = ctx.createOscillator(), gain = ctx.createGain(), at = ctx.currentTime + i * 0.18;
    osc.frequency.value = hz;
    gain.gain.setValueAtTime(0.2, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + 0.35);
    osc.connect(gain).connect(ctx.destination);
    osc.start(at);
    osc.stop(at + 0.36);
  });
  setTimeout(() => ctx.close(), 900);
}

export function NewOrder({ onDone }) {
  const { menu } = useApp();
  const tables = useList("/admin/tables");
  const [tableId, setTableId] = useState(0);
  const [search, setSearch] = useState("");
  const [lines, setLines] = useState({});
  const [note, setNote] = useState("");
  const [coupon, setCoupon] = useState("");
  const [couponInfo, setCouponInfo] = useState(null);
  const [source, setSource] = useState("");
  const [ref, setRef] = useState("");
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);

  const q = search.trim().toLowerCase();
  const dishes = menu.filter(d => d.available !== false && d.name.toLowerCase().includes(q));
  const chosen = menu.filter(d => lines[d.id]);
  const subtotal = chosen.reduce((s, d) => s + d.price * lines[d.id], 0);
  const discount = couponInfo?.valid ? Math.min(couponInfo.discount, subtotal) : 0;
  const total = Math.max(0, subtotal - discount);
  const change = (id, by) => setLines(l => {
    const next = { ...l, [id]: Math.min(20, Math.max(0, (l[id] || 0) + by)) };
    if (!next[id]) delete next[id];
    return next;
  });

  async function applyCoupon() {
    if (!coupon.trim()) { setCouponInfo(null); return; }
    try {
      const res = await api("/coupons/check", { method: "POST", body: { code: coupon.trim(), subtotal } });
      setCouponInfo(res);
    } catch (err) {
      setCouponInfo({ valid: false, message: err.message });
    }
  }

  async function send() {
    setBusy(true);
    setProblem("");
    try {
      await api("/admin/orders", { method: "POST", body: { tableId: source ? 0 : tableId, source, ref, note, coupon: couponInfo?.valid ? couponInfo.code : "", items: chosen.map(d => ({ id: d.id, qty: lines[d.id] })) } });
      onDone();
    } catch (err) { setProblem(err.message); setBusy(false); }
  }

  return (
    <div className="new-order">
      <div>
        <label className="field"><span>Find a dish</span><input className="input" type="search" placeholder="Search menu…" value={search} onChange={e => setSearch(e.target.value)} /></label>
        <div className="pick-grid">
          {dishes.map(d => <button key={d.id} type="button" onClick={() => change(d.id, 1)}><img src={thumb(d.image)} alt="" loading="lazy" /><span>{d.name}</span><b>₹{d.price}</b></button>)}
        </div>
      </div>
      <div className="pick-summary">
        <label className="field"><span>For</span>
          <select className="input" value={source || tableId} onChange={e => { const v = e.target.value; const app = v === "zomato" || v === "swiggy"; setSource(app ? v : ""); setTableId(app ? 0 : Number(v)); }}>
            <option value={0}>Counter or takeaway</option>
            <option value="zomato">Zomato order</option>
            <option value="swiggy">Swiggy order</option>
            {tables.rows?.map(t => <option key={t.id} value={t.id}>Table {t.name}</option>)}
          </select>
        </label>
        {source && <label className="field"><span>Order number from the app</span><input className="input" value={ref} maxLength={20} onChange={e => setRef(e.target.value)} /></label>}
        {chosen.length === 0 && <p>Tap dishes to add them.</p>}
        <ul>
          {chosen.map(d => (
            <li key={d.id}>
              <span>{d.name}</span>
              <button className="icon-btn" aria-label={`One less ${d.name}`} onClick={() => change(d.id, -1)}>−</button>
              <b>{lines[d.id]}</b>
              <button className="icon-btn" aria-label={`One more ${d.name}`} onClick={() => change(d.id, 1)}>+</button>
            </li>
          ))}
        </ul>
        <label className="field"><span>Note for the kitchen</span><input className="input" value={note} maxLength={200} onChange={e => setNote(e.target.value)} /></label>
        <div className="field">
          <label htmlFor="pos-coupon">Promo coupon (optional)</label>
          <div className="url-row">
            <input id="pos-coupon" className="input" style={{ textTransform: "uppercase" }} placeholder="SAVE10" value={coupon} onChange={e => { setCoupon(e.target.value); setCouponInfo(null); }} />
            <button type="button" className="btn ghost small" disabled={!chosen.length || !coupon.trim()} onClick={applyCoupon}>Apply</button>
          </div>
          {couponInfo && <small className={couponInfo.valid ? "coupon-ok" : "coupon-bad"}>{couponInfo.message}</small>}
        </div>
        {problem && <p className="notice bad" role="alert">{problem}</p>}
        {discount > 0 && <p className="hint">Subtotal ₹{subtotal.toLocaleString("en-IN")} − Coupon ₹{discount.toLocaleString("en-IN")}</p>}
        <p><b>Total ₹{total.toLocaleString("en-IN")}</b></p>
        <button className="btn" disabled={busy || !chosen.length} onClick={send}>{busy ? "Sending…" : "Send to kitchen"}</button>
      </div>
    </div>
  );
}
