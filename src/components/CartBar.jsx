/** "View cart" on every page once a dish is picked: change quantities, then go on to send it. */
import { useEffect, useRef } from "react";
import { PiArrowRight, PiX, PiPlus, PiTrash } from "react-icons/pi";
import { t } from "../lib/i18n.js";
import { useApp } from "../store/AppStore.jsx";
import { navigate } from "../lib/router.jsx";
import { useStore, cartStore, tableStore } from "../store/cart.js";
import { CartLines } from "../pages/OrderMenu.jsx";

export function CartBar({ page }) {
  const { menu } = useApp();
  const cart = useStore(cartStore);
  const table = useStore(tableStore);
  const sheet = useRef(null);
  const lines = menu.filter(d => cart[d.id] && d.available !== false).map(d => ({ ...d, qty: cart[d.id] }));
  const count = lines.reduce((s, l) => s + l.qty, 0);
  const total = lines.reduce((s, l) => s + l.price * l.qty, 0);
  useEffect(() => { sheet.current?.close(); }, [page]);

  // the table's ordering screen has its own bar, which also sends the order
  // hidden while the request form is open: it lists the dishes itself
  if (!count || (page === "order" && (table || new URLSearchParams(window.location.search).get("step") === "book"))) return null;

  const goOn = () => {
    sheet.current.close();
    navigate(table ? "/order" : "/order?step=book");
  };

  return (
    <>
      <button type="button" className="om-bar cart-bar" onClick={() => sheet.current.showModal()}>
        <i className="cart-count" key={count} aria-hidden="true">{count}</i>
        <span>{t(count === 1 ? "1 item, ₹{total}" : "{n} items, ₹{total}", { n: count, total })}</span>
        <b>{t("View cart")} <PiArrowRight aria-hidden="true" /></b>
      </button>
      <dialog ref={sheet} className="om-sheet" aria-labelledby="cart-title" onClick={e => e.target === e.currentTarget && e.currentTarget.close()}>
        <div className="om-sheet-body">
          <div className="om-sheet-head">
            <h2 id="cart-title">{t("Your cart")}</h2>
            <button type="button" className="icon-btn" aria-label={t("Keep choosing")} onClick={() => sheet.current.close()}><PiX aria-hidden="true" /></button>
          </div>
          <CartLines lines={lines} />
          <p className="cart-total"><span>{t("Total")}</span><b>₹{total}</b></p>
          <p className="cart-help">{table
            ? t("Next: add your mobile number and send the order to the kitchen.")
            : t("Nothing is ordered yet. Next: send these with a table request and we will call you to confirm.")}</p>
          <button type="button" className="btn marigold om-send" onClick={goOn}><span>{table ? t("Continue to send order") : t("Continue to table request")}</span> <PiArrowRight aria-hidden="true" /></button>
          <div className="cart-more">
            <button type="button" className="btn ghost" onClick={() => { sheet.current.close(); if (page !== "menu" && page !== "order") navigate("/menu"); }}><PiPlus aria-hidden="true" /> {t("Add more dishes")}</button>
            <button type="button" className="cart-empty" onClick={() => cartStore.set({})}><PiTrash aria-hidden="true" /> {t("Empty the cart")}</button>
          </div>
        </div>
      </dialog>
    </>
  );
}

/** Three plain steps, so a first-time guest knows what happens next. */
export function HowSteps({ steps }) {
  return <ol className="how-steps">{steps.map((s, i) => <li key={s}><b aria-hidden="true">{i + 1}</b>{t(s)}</li>)}</ol>;
}
