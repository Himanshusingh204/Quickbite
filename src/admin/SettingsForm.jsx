/**
 * SettingsForm.jsx — site details (hours, address, tagline, opening times, today's special, WhatsApp, review link),
 * the admin password, and a database backup download.
 * The phone number is not editable here (it is set in the server and site config).
 */
import { useState } from "react";
import { api, downloadFile } from "../lib/api.js";
import { useApp } from "../store/AppStore.jsx";

function Notice({ status }) {
  if (!status.text) return null;
  return <div className={`notice ${status.type === "ok" ? "good" : "bad"}`} role="status">{status.text}</div>;
}

// [setting, label, placeholder]
const BILLING = [
  ["gstin", "GSTIN (no GST is charged while empty)", "22AAAAA0000A1Z5"],
  ["fssai", "FSSAI licence number", "14 digits"],
  ["upi_id", "UPI ID (prints a pay QR on unpaid bills)", "name@bank"],
  ["zomato_url", "Your Zomato page", "https://"],
  ["swiggy_url", "Your Swiggy page", "https://"],
];

export function SettingsForm() {
  const { settings, menu, reload } = useApp();
  const [form, setForm] = useState({
    name: settings.name,
    tagline: settings.tagline,
    hours: settings.hours,
    address: settings.address,
    open_time: settings.open_time,
    close_time: settings.close_time,
    special: settings.special,
    whatsapp: settings.whatsapp,
    review_url: settings.review_url,
    ...Object.fromEntries(BILLING.map(([key]) => [key, settings[key] ?? ""])),
    gst_rate: settings.gst_rate || "5",
    gst_inclusive: settings.gst_inclusive || "1",
    ordering: settings.ordering || "1",
    hours_lock: settings.hours_lock || "0",
    weekly_off: settings.weekly_off || "",
    closed_dates: settings.closed_dates || "",
  });
  const [status, setStatus] = useState({ type: "", text: "" });
  const [busy, setBusy] = useState(false);

  const set = key => e => setForm(f => ({ ...f, [key]: e.target.value }));

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setStatus({ type: "", text: "" });
    try {
      // Empty optional fields are sent as empty text so the server clears them
      await api("/settings", { method: "PUT", body: form });
      await reload();
      setStatus({ type: "ok", text: "Saved. The website shows the new details now." });
    } catch (err) {
      setStatus({ type: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="Site settings" className="admin-panel">
      <form className="card" onSubmit={save}>
        <h3 className="form-title">Site settings</h3>
        <Notice status={status} />

        <div className="field">
          <label htmlFor="set-name">Restaurant name (header, bills, QR cards and printed menu)</label>
          <input id="set-name" className="input" maxLength={40} value={form.name} onChange={set("name")} required />
        </div>
        <div className="field">
          <label htmlFor="set-tagline">Tagline (shown on the home page)</label>
          <input id="set-tagline" className="input" maxLength={120} value={form.tagline} onChange={set("tagline")} />
        </div>
        <div className="field">
          <label htmlFor="set-hours">Opening hours (text shown to visitors)</label>
          <input id="set-hours" className="input" maxLength={100} value={form.hours} onChange={set("hours")} required />
        </div>
        <div className="field-row">
          <div className="field">
            <label htmlFor="set-open">Opens at (for "Open now")</label>
            <input id="set-open" className="input" type="time" value={form.open_time} onChange={set("open_time")} required />
          </div>
          <div className="field">
            <label htmlFor="set-close">Closes at (for "Open now")</label>
            <input id="set-close" className="input" type="time" value={form.close_time} onChange={set("close_time")} required />
            <small className="hint">If it closes after midnight, set a time earlier than the opening time, e.g. 02:00.</small>
          </div>
        </div>
        <div className="field">
          <label htmlFor="set-address">Address</label>
          <input id="set-address" className="input" maxLength={150} value={form.address} onChange={set("address")} required />
        </div>
        <div className="field">
          <label htmlFor="set-special">Today's special</label>
          <select id="set-special" className="input" value={form.special} onChange={set("special")}>
            <option value="">No special today</option>
            {menu.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          <small className="hint">Shows on the home page. Sold-out dishes are hidden from it.</small>
        </div>
        <div className="field-row">
          <div className="field">
            <label htmlFor="set-whatsapp">WhatsApp number (optional)</label>
            <input id="set-whatsapp" className="input" inputMode="numeric" maxLength={15} placeholder="919876543210" value={form.whatsapp} onChange={set("whatsapp")} />
            <small className="hint">Country code and number, digits only. Leave empty to hide the button.</small>
          </div>
          <div className="field">
            <label htmlFor="set-review">Review link (optional)</label>
            <input id="set-review" className="input" type="url" maxLength={300} placeholder="https://g.page/..." value={form.review_url} onChange={set("review_url")} />
          </div>
        </div>
        <h3 className="form-title">QR table ordering and closed days</h3>
        <div className="field-row">
          <div className="field">
            <label htmlFor="set-ordering">Orders from table QR codes</label>
            <select id="set-ordering" className="input" value={form.ordering} onChange={set("ordering")}>
              <option value="1">Accept orders</option>
              <option value="0">Paused (staff take orders)</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="set-lock">Outside opening hours</label>
            <select id="set-lock" className="input" value={form.hours_lock} onChange={set("hours_lock")}>
              <option value="0">Still accept QR orders</option>
              <option value="1">Refuse QR orders</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="set-off">Weekly day off</label>
            <select id="set-off" className="input" value={form.weekly_off} onChange={set("weekly_off")}>
              <option value="">Open every day</option>
              {["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map((d, i) => <option key={d} value={String(i)}>{d}</option>)}
            </select>
          </div>
        </div>
        <div className="field">
          <label htmlFor="set-holidays">Holidays (dates separated by commas)</label>
          <input id="set-holidays" className="input" maxLength={400} placeholder="2027-01-26, 2027-03-22" value={form.closed_dates} onChange={set("closed_dates")} />
        </div>
        <h3 className="form-title">Bills, GST and delivery apps</h3>
        <div className="field-row">
          <div className="field">
            <label htmlFor="set-rate">GST rate</label>
            <select id="set-rate" className="input" value={form.gst_rate} onChange={set("gst_rate")}>
              <option value="5">5% (standalone restaurant)</option>
              <option value="18">18% (specified premises)</option>
              <option value="0">0%</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="set-incl">Menu prices</label>
            <select id="set-incl" className="input" value={form.gst_inclusive} onChange={set("gst_inclusive")}>
              <option value="1">Already include GST</option>
              <option value="0">GST is added on top</option>
            </select>
          </div>
        </div>
        {BILLING.map(([key, label, hint]) => (
          <div className="field" key={key}>
            <label htmlFor={`set-${key}`}>{label}</label>
            <input id={`set-${key}`} className="input" placeholder={hint} value={form[key]} onChange={set(key)} />
          </div>
        ))}
        <small className="hint">Confirm your rate and bill format with your accountant.</small>
        <button className="btn" type="submit" disabled={busy}>{busy ? "Saving…" : "Save settings"}</button>
      </form>
    </section>
  );
}

export function PasswordForm() {
  const [form, setForm] = useState({ current: "", next: "", confirm: "" });
  const [status, setStatus] = useState({ type: "", text: "" });
  const [busy, setBusy] = useState(false);

  const set = key => e => setForm(f => ({ ...f, [key]: e.target.value }));

  async function save(e) {
    e.preventDefault();
    if (form.next !== form.confirm) {
      setStatus({ type: "error", text: "The new passwords do not match." });
      return;
    }
    setBusy(true);
    setStatus({ type: "", text: "" });
    try {
      await api("/auth/password", { method: "PUT", body: { current: form.current, next: form.next } });
      setForm({ current: "", next: "", confirm: "" });
      setStatus({ type: "ok", text: "Password changed. Use the new one next time you log in." });
    } catch (err) {
      setStatus({ type: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card" onSubmit={save} aria-labelledby="pw-title">
      <h3 className="form-title" id="pw-title">Change admin password</h3>
      <Notice status={status} />
      <div className="field">
        <label htmlFor="pw-current">Current password</label>
        <input id="pw-current" className="input" type="password" autoComplete="current-password" value={form.current} onChange={set("current")} required />
      </div>
      <div className="field">
        <label htmlFor="pw-next">New password (at least 12 characters)</label>
        <input id="pw-next" className="input" type="password" autoComplete="new-password" minLength={12} maxLength={200} value={form.next} onChange={set("next")} required />
      </div>
      <div className="field">
        <label htmlFor="pw-confirm">Repeat new password</label>
        <input id="pw-confirm" className="input" type="password" autoComplete="new-password" minLength={12} maxLength={200} value={form.confirm} onChange={set("confirm")} required />
      </div>
      <button className="btn ghost" type="submit" disabled={busy}>{busy ? "Changing…" : "Change password"}</button>
    </form>
  );
}

export function BackupBox() {
  const [status, setStatus] = useState({ type: "", text: "" });
  const [busy, setBusy] = useState(false);

  async function download() {
    setBusy(true);
    setStatus({ type: "", text: "" });
    try {
      await downloadFile("/admin/backup", "food-menu-backup.sqlite");
      setStatus({ type: "ok", text: "Backup downloaded. Keep it somewhere safe, such as a cloud drive." });
    } catch (err) {
      setStatus({ type: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="backup-box" aria-labelledby="backup-title">
      <h3 id="backup-title" className="form-title">Back up the data</h3>
      <p style={{ color: "var(--muted)", margin: "8px 0 16px" }}>
        Downloads the full database: dishes, settings, stock, expenses and sales. Restore it by replacing the database file on the server.
      </p>
      <Notice status={status} />
      <button className="btn ghost" onClick={download} disabled={busy}>{busy ? "Preparing…" : "Download backup"}</button>
    </section>
  );
}
