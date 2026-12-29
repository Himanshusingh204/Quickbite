/** Contact page: a row of ways to reach us, the booking or message panel beside an arched window, then map and quick answers. */
import { t } from "../lib/i18n.js";
import { PiPhone, PiNavigationArrow, PiWhatsappLogo, PiCalendarCheck, PiStar, PiArrowRight, PiChatCircleText } from "react-icons/pi";
import { Link } from "../lib/router.jsx";
import { RESTAURANT_INFO } from "../constants.js";
import { useState } from "react";
import { useApp } from "../store/AppStore.jsx";
import { api } from "../lib/api.js";
import { downloadICS } from "../lib/ics.js";
import { OpenBadge } from "../components/OpenBadge.jsx";
import { MapEmbed } from "../components/MapEmbed.jsx";
import { HowSteps } from "../components/CartBar.jsx";
import { PHONE_PATTERN } from "../lib/validate.js";

const todayIST = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

function useSubmit(path, success) {
  const [status, setStatus] = useState({ busy: false, type: "", text: "" });
  async function onSubmit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    setStatus({ busy: true, type: "", text: "" });
    try {
      const sent = Object.fromEntries(new FormData(form));
      const res = await api(path, { method: "POST", body: sent });
      form.reset();
      setStatus({ busy: false, type: "good", text: success(res), sent });
    } catch (err) {
      setStatus({ busy: false, type: "bad", text: err.message });
    }
  }
  return { status, onSubmit };
}

const Field = ({ label, children }) => <label className="field"><span>{t(label)}</span>{children}</label>;
const Status = ({ status }) => status.text ? <p className={`notice ${status.type}`} role="status">{status.text}</p> : null;

const dayPlus = n => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(Date.now() + n * 86400_000));

/** One-tap answers that fill a form field. */
function Picks({ name, options }) {
  return (
    <div className="picks" role="group" aria-label="Shortcuts">
      {options.map(([label, value]) => (
        <button type="button" key={label} onClick={e => {
          const form = e.currentTarget.form;
          form.elements[name].value = value;
          e.currentTarget.parentElement.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b === e.currentTarget));
        }}>{t(label)}</button>
      ))}
    </div>
  );
}

function Identity() {
  return (
    <>
      <Field label="Your name"><input name="name" autoComplete="name" maxLength={80} required /></Field>
      <Field label="Phone number"><input name="phone" type="tel" autoComplete="tel" maxLength={20} required pattern={PHONE_PATTERN} title={t("Use digits, for example 98765 43210")} /></Field>
      <input name="website" className="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" />
    </>
  );
}

function BookingForm({ address, name }) {
  const { status, onSubmit } = useSubmit("/reservations", r => `Request${r.ref ? ` number ${r.ref}` : ""} received. We will call you to confirm.`);
  const asked = new URLSearchParams(window.location.search); // from the reserve bar on the home page
  return (
    <form className="card" onSubmit={onSubmit}>
      <h2 className="sr-only">Request a table</h2>
      <p>{t("This is a request. Your table is booked once we phone you.")}</p>
      <Identity />
      <Picks name="date" options={[["Today", dayPlus(0)], ["Tomorrow", dayPlus(1)]]} />
      <div className="row">
        <Field label="Date"><input name="date" type="date" min={todayIST()} defaultValue={asked.get("date") || ""} required /></Field>
        <Field label="Time"><input name="time" type="time" defaultValue={asked.get("time") || ""} required /></Field>
        <Field label="Guests"><input name="guests" type="number" min="1" max="50" defaultValue={asked.get("guests") || "2"} required /></Field>
      </div>
      <Picks name="time" options={[["Lunch 1 pm", "13:00"], ["Dinner 7:30", "19:30"], ["Late 9 pm", "21:00"]]} />
      <Picks name="guests" options={[["2 of us", 2], ["4", 4], ["6", 6], ["10", 10]]} />
      <Field label="Email (optional, we send a confirmation)"><input name="email" type="email" autoComplete="email" maxLength={100} /></Field>
      <Field label="Note (optional)"><textarea name="note" rows="2" maxLength={300} /></Field>
      <Status status={status} />
      {status.type === "good" && <button type="button" className="btn ghost" onClick={() => downloadICS(status.sent, address, name)}>Add to my calendar</button>}
      <button className="btn" disabled={status.busy}>{status.busy ? t("Sending…") : t("Request table")}</button>
    </form>
  );
}

function MessageForm() {
  const { status, onSubmit } = useSubmit("/contact", () => "Message sent. We will get back to you.");
  return (
    <form className="card" onSubmit={onSubmit}>
      <h2 className="sr-only">Send a message</h2>
      <Identity />
      <Field label="Message"><textarea name="message" rows="4" maxLength={1000} required /></Field>
      <Status status={status} />
      <button className="btn" disabled={status.busy}>{status.busy ? t("Sending…") : t("Send message")}</button>
    </form>
  );
}

export default function Contact() {
  const { settings } = useApp();
  const [tab, setTab] = useState("book");
  const address = encodeURIComponent(settings.address);
  const listing = encodeURIComponent(`${settings.name}, ${settings.address}`);
  const out = { target: "_blank", rel: "noopener noreferrer" };
  const ways = [
    { Icon: PiNavigationArrow, title: "Get directions", text: settings.address, href: `https://www.google.com/maps/dir/?api=1&destination=${address}`, ...out },
    RESTAURANT_INFO.tel
      ? { Icon: PiPhone, title: "Call us", text: RESTAURANT_INFO.phone, href: RESTAURANT_INFO.tel }
      : { Icon: PiPhone, title: "Phone", text: RESTAURANT_INFO.phone },
    settings.whatsapp && { Icon: PiWhatsappLogo, title: "WhatsApp us", text: "Chat with the restaurant", href: `https://wa.me/${settings.whatsapp}`, ...out },
    { Icon: PiStar, title: "Google reviews", text: "Read what guests say", href: `https://www.google.com/maps/search/?api=1&query=${listing}`, ...out },
    settings.zomato_url && { Icon: PiArrowRight, title: "Order on Zomato", text: "Delivery to your door", href: settings.zomato_url, ...out },
    settings.swiggy_url && { Icon: PiArrowRight, title: "Order on Swiggy", text: "Delivery to your door", href: settings.swiggy_url, ...out },
    settings.review_url && { Icon: PiCalendarCheck, title: "Write a review", text: "Tell others how it was", href: settings.review_url, ...out },
  ].filter(Boolean);
  return (
    <>
      <header className="wrap cx-head">
        <h1>{t("Contact us")}</h1>
        <p>{t("Book a table, find your way here or ask us anything.")}</p>
        <p className="cx-hours"><OpenBadge /><span>{settings.hours}</span></p>
      </header>

      <ul className="wrap cx-ways">
        {ways.map(({ Icon, title, text, href, ...rest }) => {
          const body = <><Icon aria-hidden="true" /><b>{t(title)}</b><small>{text}</small></>;
          return <li key={title}>{href ? <a href={href} {...rest}>{body}</a> : <div>{body}</div>}</li>;
        })}
      </ul>

      <div className="wrap cx-main">
        <div className="ct-panel">
          <div className="ct-tabs" role="group" aria-label="What would you like to do?">
            <button type="button" aria-pressed={tab === "book"} onClick={() => setTab("book")}><PiCalendarCheck aria-hidden="true" />{t("Book a table")}</button>
            <button type="button" aria-pressed={tab === "write"} onClick={() => setTab("write")}><PiChatCircleText aria-hidden="true" />{t("Send a message")}</button>
          </div>
          {/* Both stay mounted, so switching never loses what was typed */}
          <div hidden={tab !== "book"}><HowSteps steps={["Fill in your name, phone and time", "Press Request table", "We call you to confirm"]} /><BookingForm address={settings.address} name={settings.name} /></div>
          <div hidden={tab !== "write"}><MessageForm /></div>
        </div>
        <img className="arched" src="/photos/gallery/jharokha.jpg" alt="" width="960" height="718" loading="lazy" />
      </div>

      <div className="wrap cx-map">
        <MapEmbed address={settings.address} className="ct-map" />
      </div>

      <section className="wrap ct-quick" aria-labelledby="quick-title">
        <h2 id="quick-title">{t("Before you come")}</h2>
        <div>
          <details><summary>Is my table booked once I send the form?</summary><p>Not yet. We phone you to confirm.</p></details>
          <details><summary>Can I order before I arrive?</summary><p>No. Ordering works at our tables, from the QR code.</p></details>
          <details><summary>Do you seat large groups?</summary><p>Request up to 50 guests here. For more, send a message.</p></details>
          <details><summary>Is there vegetarian food?</summary><p>Yes. Each dish carries a mark and the menu can show vegetarian dishes only.</p></details>
        </div>
        <Link className="text-link" to="/faq">All questions</Link>
      </section>
    </>
  );
}
