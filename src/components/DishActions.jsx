/** Save, share and add-to-order controls used on cards and dish pages. */
import { t } from "../lib/i18n.js";
import { useState } from "react";
import { PiHeart, PiHeartFill, PiShareNetwork, PiMinus, PiPlus } from "react-icons/pi";
import { useStore, cartStore, tableStore, savedStore, changeQty, toggleSaved } from "../store/cart.js";

export function SaveButton({ id, name }) {
  const on = useStore(savedStore).includes(id);
  return (
    <button className="icon-btn" aria-pressed={on} aria-label={`Save ${name}`} title={on ? "Saved" : "Save"} onClick={() => toggleSaved(id)}>
      {on ? <PiHeartFill size={20} aria-hidden="true" /> : <PiHeart size={20} aria-hidden="true" />}
    </button>
  );
}

export function ShareButton({ name }) {
  const [copied, setCopied] = useState(false);
  async function share() {
    try {
      if (navigator.share) await navigator.share({ title: name, url: window.location.href });
      else { await navigator.clipboard.writeText(window.location.href); setCopied(true); }
    } catch { /* the person closed the share sheet */ }
  }
  return (
    <button className="btn ghost" onClick={share}>
      <PiShareNetwork size={18} aria-hidden="true" /> {copied ? "Link copied" : "Share"}
    </button>
  );
}

/** Shown on every available dish: adds to table QR order, or jumps to No-QR booking/pre-order. */
export function AddToOrder({ item }) {
  const table = useStore(tableStore);
  const qty = useStore(cartStore)[item.id] || 0;
  if (item.available === false) return null;
  if (!qty) return (
    <button type="button" className="btn marigold small" onClick={() => changeQty(item.id, 1)}>
      {table ? t("Add to order") : t("Add to pre-order")}
    </button>
  );
  return (
    <span className="stepper">
      <button type="button" onClick={() => changeQty(item.id, -1)} aria-label={`One less ${item.name}`}><PiMinus size={16} /></button>
      <b aria-live="polite">{qty}</b>
      <button type="button" onClick={() => changeQty(item.id, 1)} aria-label={`One more ${item.name}`}><PiPlus size={16} /></button>
    </span>
  );
}
