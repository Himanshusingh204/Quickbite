/**
 * Contact.jsx — page hero, location/hours/phone cards, map, and reservation + message forms.
 */
import { useState } from "react";
import { Phone, MapPin, Clock, MessageSquare, Star, CalendarCheck, Send } from "lucide-react";
import { RESTAURANT_INFO } from "../constants.js";
import { useApp } from "../store/AppStore.jsx";
import { api } from "../lib/api.js";
import { OpenBadge } from "../components/OpenBadge.jsx";

const FORM_STATES = { idle: "idle", sending: "sending", sent: "sent", error: "error" };

async function postForm(path, body) {
  try {
    await api(path, { method: "POST", body });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message || "Something went wrong. Please call us instead." };
  }
}

function Status({ state, error, successText }) {
  if (state === FORM_STATES.sent)  return <div className="notice notice-ok" role="status">{successText}</div>;
  if (state === FORM_STATES.error) return <div className="notice notice-error" role="alert">{error}</div>;
  return null;
}

function MessageForm() {
  const [state, setState] = useState(FORM_STATES.idle);
  const [error, setError] = useState("");

  async function onSubmit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    setState(FORM_STATES.sending);
    const res = await postForm("/contact", data);
    if (res.ok) { setState(FORM_STATES.sent); form.reset(); }
    else { setError(res.error); setState(FORM_STATES.error); }
  }

  return (
    <form className="contact-form" onSubmit={onSubmit}>
      <h3 className="form-title">
        <MessageSquare size={20} aria-hidden="true" style={{ color: "var(--orange)", marginRight: 8, verticalAlign: "-3px" }} />
        Send us a message
      </h3>

      <div className="field">
        <label htmlFor="msg-name">Your name</label>
        <input id="msg-name" name="name" className="input" type="text" autoComplete="name" maxLength={80} required />
      </div>
      <div className="field">
        <label htmlFor="msg-phone">Phone number</label>
        <input id="msg-phone" name="phone" className="input" type="tel" autoComplete="tel" maxLength={20} required />
      </div>
      <div className="field">
        <label htmlFor="msg-text">Message</label>
        <textarea id="msg-text" name="message" className="input" rows="4" maxLength={1000} required />
      </div>
      <input name="website" tabIndex={-1} autoComplete="off" className="hp" aria-hidden="true" />

      <Status state={state} error={error} successText="Thanks, your message was sent. We will get back to you." />
      <button className="btn-ghost submit" style={{ width: "100%", padding: "14px" }} type="submit" disabled={state === FORM_STATES.sending}>
        <Send size={16} aria-hidden="true" />
        <span>{state === FORM_STATES.sending ? "Sending…" : "Send message"}</span>
      </button>
    </form>
  );
}

function ReservationForm() {
  const [state, setState] = useState(FORM_STATES.idle);
  const [error, setError] = useState("");

  async function onSubmit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    setState(FORM_STATES.sending);
    const res = await postForm("/reservations", data);
    if (res.ok) { setState(FORM_STATES.sent); form.reset(); }
    else { setError(res.error); setState(FORM_STATES.error); }
  }

  return (
    <form className="contact-form" onSubmit={onSubmit}>
      <h3 className="form-title">
        <CalendarCheck size={20} aria-hidden="true" style={{ color: "var(--orange)", marginRight: 8, verticalAlign: "-3px" }} />
        Request a table
      </h3>
      <p className="form-note">This is a request, not a confirmed booking. We will call you to confirm.</p>

      <div className="field">
        <label htmlFor="res-name">Your name</label>
        <input id="res-name" name="name" className="input" type="text" autoComplete="name" maxLength={80} required />
      </div>
      <div className="field">
        <label htmlFor="res-phone">Phone number</label>
        <input id="res-phone" name="phone" className="input" type="tel" autoComplete="tel" maxLength={20} required />
      </div>
      <div className="field-row">
        <div className="field">
          <label htmlFor="res-date">Date</label>
          <input id="res-date" name="date" className="input" type="date" required />
        </div>
        <div className="field">
          <label htmlFor="res-time">Time</label>
          <input id="res-time" name="time" className="input" type="time" required />
        </div>
        <div className="field">
          <label htmlFor="res-guests">Guests</label>
          <input id="res-guests" name="guests" className="input" type="number" min="1" max="50" defaultValue="2" required />
        </div>
      </div>
      <div className="field">
        <label htmlFor="res-note">Note (optional)</label>
        <textarea id="res-note" name="note" className="input" rows="3" maxLength={300} />
      </div>
      <input name="website" tabIndex={-1} autoComplete="off" className="hp" aria-hidden="true" />

      <Status state={state} error={error} successText="Thanks, we received your request. We will call to confirm." />
      <button className="btn-red submit" type="submit" disabled={state === FORM_STATES.sending}>
        <CalendarCheck size={16} aria-hidden="true" />
        <span>{state === FORM_STATES.sending ? "Sending…" : "Request table"}</span>
      </button>
    </form>
  );
}

export default function Contact() {
  const { settings } = useApp();
  const info = {
    ...RESTAURANT_INFO,
    hours: settings.hours,
    address: settings.address,
    mapsUrl: `https://maps.google.com/?q=${encodeURIComponent(settings.address || "Sardarpura, Jodhpur")}`,
  };

  return (
    <main>
      {/* ── CONTACT HERO ── */}
      <section className="page-hero compact">
        <div className="page-hero-bg" style={{ backgroundImage: "url('/photos/hero.jpg')" }} aria-hidden="true" />
        <div className="page-hero-overlay" aria-hidden="true" />
        <div className="container page-hero-content">
          <span className="eyebrow">Visit &amp; Reservations</span>
          <h1 className="page-hero-title">Visit Us or Call Ahead</h1>
          <p className="page-hero-lead">
            Questions about the menu, group seating, or want to book a table? Send a request below or drop by during opening hours.
          </p>
          <div style={{ marginTop: "8px" }}><OpenBadge /></div>
        </div>
      </section>

      <div className="container section">
        <div className="contact-grid">
          <div className="contact-info">
            <div className="contact-cards">
              <div className="contact-card-item">
                <span className="why-icon" aria-hidden="true"><Phone size={20} /></span>
                <div>
                  <h4>Phone</h4>
                  {info.tel
                    ? <a className="contact-link" href={info.tel}>{info.phone}</a>
                    : <p>{info.phone}</p>}
                </div>
              </div>

              <div className="contact-card-item">
                <span className="why-icon" aria-hidden="true"><MapPin size={20} /></span>
                <div>
                  <h4>Location</h4>
                  <a className="contact-link" href={info.mapsUrl} target="_blank" rel="noopener noreferrer">
                    {info.address} <span aria-hidden="true">↗</span>
                  </a>
                </div>
              </div>

              <div className="contact-card-item">
                <span className="why-icon" aria-hidden="true"><Clock size={20} /></span>
                <div>
                  <h4>Hours</h4>
                  <p>{info.hours}</p>
                </div>
              </div>

              {settings.whatsapp && (
                <div className="contact-card-item">
                  <span className="why-icon" aria-hidden="true"><MessageSquare size={20} /></span>
                  <div>
                    <h4>WhatsApp</h4>
                    <a className="contact-link" href={`https://wa.me/${settings.whatsapp}?text=${encodeURIComponent("Hello, I would like to ask about the menu.")}`} target="_blank" rel="noopener noreferrer">
                      Chat on WhatsApp <span aria-hidden="true">↗</span>
                    </a>
                  </div>
                </div>
              )}

              {settings.review_url && (
                <div className="contact-card-item">
                  <span className="why-icon" aria-hidden="true"><Star size={20} /></span>
                  <div>
                    <h4>Reviews</h4>
                    <a className="contact-link" href={settings.review_url} target="_blank" rel="noopener noreferrer">
                      Leave a review <span aria-hidden="true">↗</span>
                    </a>
                  </div>
                </div>
              )}
            </div>

            <div className="map-frame">
              <iframe
                title="Map of the restaurant location in Sardarpura, Jodhpur"
                src={`https://maps.google.com/maps?q=${encodeURIComponent(info.address)}&output=embed`}
                width="100%"
                height="100%"
                style={{ border: 0 }}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          </div>

          <div className="contact-forms">
            <ReservationForm />
            <MessageForm />
          </div>
        </div>
      </div>
    </main>
  );
}
