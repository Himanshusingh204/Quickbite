/**
 * SettingsForm.jsx — full-width 2-column executive settings suite:
 * Brand & logo/hero uploads, QR ordering & closed days, Billing/GST/Currency/Invoice customization,
 * Operations & LAN ESC/POS thermal printer, Delivery & social links,
 * plus PasswordForm, ActiveDevices (logged-in sessions), and BackupBox.
 */
import { useEffect, useRef, useState } from "react";
import {
  PiStorefront, PiQrCode, PiReceipt, PiShareNetwork, PiFloppyDisk, PiLock,
  PiDownloadSimple, PiPrinter, PiUploadSimple, PiDevices, PiSignOut, PiImage, PiLightning,
} from "react-icons/pi";
import { api, downloadFile } from "../lib/api.js";
import { useApp } from "../store/AppStore.jsx";
import { useToast } from "./toast.jsx";

function Notice({ status }) {
  if (!status.text) return null;
  return <div className={`notice ${status.type === "ok" ? "good" : "bad"}`} role="status">{status.text}</div>;
}

const TAX_FIELDS = [
  ["gstin", "GSTIN (no GST charged while empty)", "22AAAAA0000A1Z5"],
  ["fssai", "FSSAI licence number", "14 digits"],
  ["upi_id", "UPI ID (prints pay QR on bills)", "name@bank"],
  ["place_of_supply", "Place of supply (state code)", "Rajasthan (08)"],
];

const CURRENCIES = [
  ["INR", "INR (₹) — India"],
  ["USD", "USD ($) — United States"],
  ["GBP", "GBP (£) — United Kingdom"],
  ["EUR", "EUR (€) — Europe"],
  ["AED", "AED — UAE"],
  ["SAR", "SAR — Saudi Arabia"],
  ["CAD", "CAD ($) — Canada"],
  ["AUD", "AUD ($) — Australia"],
];

const SOCIAL_FIELDS = [
  ["email", "Public email (optional)", "hello@yourrestaurant.com"],
  ["instagram_url", "Instagram link (optional)", "https://instagram.com/..."],
  ["facebook_url", "Facebook link (optional)", "https://facebook.com/..."],
  ["zomato_url", "Zomato ordering page", "https://"],
  ["swiggy_url", "Swiggy ordering page", "https://"],
];

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read that image."));
    reader.readAsDataURL(file);
  });
}

function ImageUploadRow({ label, hint, value, fallback, onChange, toast }) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);

  async function handleFile(file) {
    if (!file) return;
    if (!/^image\/(jpeg|jpg|png|webp)$/i.test(file.type)) {
      toast.error("Please select a JPG, PNG, or WebP image.");
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      toast.error("Image must be under 4 MB.");
      return;
    }
    setUploading(true);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const res = await api("/admin/upload", { method: "POST", body: { dataUrl } });
      onChange(res.url);
      toast.success(`${label} uploaded. Click Save settings to apply.`);
    } catch (err) {
      toast.error(err.message || "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="asset-upload-row">
      <div className="asset-thumb">
        <img src={value || fallback} alt="" onError={e => { e.currentTarget.src = fallback; }} />
      </div>
      <div className="asset-meta">
        <strong>{label}</strong>
        <small>{hint}</small>
        <div className="row-actions" style={{ marginTop: 6 }}>
          <button type="button" className="btn ghost small" disabled={uploading} onClick={() => inputRef.current?.click()}>
            <PiUploadSimple aria-hidden="true" /> {uploading ? "Uploading…" : "Upload"}
          </button>
          {value && <button type="button" className="btn ghost small" onClick={() => onChange("")}>Reset</button>}
          <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={e => { handleFile(e.target.files?.[0]); e.target.value = ""; }} />
        </div>
      </div>
    </div>
  );
}

export function SettingsForm() {
  const { settings, menu, reload } = useApp();
  const toast = useToast();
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
    ...Object.fromEntries([...TAX_FIELDS, ...SOCIAL_FIELDS].map(([key]) => [key, settings[key] ?? ""])),
    gst_rate: settings.gst_rate || "5",
    gst_inclusive: settings.gst_inclusive || "1",
    currency: settings.currency || "INR",
    ordering: settings.ordering || "1",
    hours_lock: settings.hours_lock || "0",
    weekly_off: settings.weekly_off || "",
    closed_dates: settings.closed_dates || "",
    logo_url: settings.logo_url || "",
    hero_url: settings.hero_url || "",
    invoice_prefix: settings.invoice_prefix || "",
    receipt_footer: settings.receipt_footer || "",
    service_charge_pct: settings.service_charge_pct || "0",
    packaging_fee: settings.packaging_fee || "0",
    default_prep_mins: settings.default_prep_mins || "15",
    table_count: settings.table_count || "12",
    printer_host: settings.printer_host || "",
    printer_port: settings.printer_port || "9100",
    auto_sync_sales: settings.auto_sync_sales || "1",
    auto_soldout_zero_stock: settings.auto_soldout_zero_stock || "0",
    auto_expire_coupons: settings.auto_expire_coupons || "1",
    auto_reset_soldout: settings.auto_reset_soldout || "1",
  });
  const [status, setStatus] = useState({ type: "", text: "" });
  const [busy, setBusy] = useState(false);

  const set = key => e => setForm(f => ({ ...f, [key]: e.target.value }));

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setStatus({ type: "", text: "" });
    try {
      await api("/settings", { method: "PUT", body: form });
      await reload();
      const msg = "Saved. Your website, bills, and QR cards show the new details now.";
      setStatus({ type: "ok", text: msg });
      toast.success(msg, "Settings updated");
    } catch (err) {
      setStatus({ type: "error", text: err.message });
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="Site settings" className="admin-panel">
      <Notice status={status} />
      <form onSubmit={save} className="settings-grid">
        <div className="card settings-card">
          <div className="settings-card-head">
            <span className="ov-kpi-ic tone-blue"><PiStorefront aria-hidden="true" /></span>
            <div><h3>Brand &amp; hours</h3><p>Shown in your website header, bills, QR cards and footer.</p></div>
          </div>
          <ImageUploadRow
            label="Brand logo"
            hint="Square PNG, JPG or WebP (max 4 MB)."
            value={form.logo_url}
            fallback="/brand/mark.png"
            onChange={url => setForm(f => ({ ...f, logo_url: url }))}
            toast={toast}
          />
          <ImageUploadRow
            label="Default hero banner"
            hint="Wide landscape photo for your homepage & branding."
            value={form.hero_url}
            fallback="/photos/hero.jpg"
            onChange={url => setForm(f => ({ ...f, hero_url: url }))}
            toast={toast}
          />
          <div className="field">
            <label htmlFor="set-name">Restaurant name</label>
            <input id="set-name" className="input" maxLength={40} value={form.name} onChange={set("name")} required />
          </div>
          <div className="field">
            <label htmlFor="set-tagline">Tagline</label>
            <input id="set-tagline" className="input" maxLength={120} value={form.tagline} onChange={set("tagline")} />
          </div>
          <div className="field">
            <label htmlFor="set-hours">Opening hours label</label>
            <input id="set-hours" className="input" maxLength={100} value={form.hours} onChange={set("hours")} required />
          </div>
          <div className="field-row">
            <div className="field">
              <label htmlFor="set-open">Opens at</label>
              <input id="set-open" className="input" type="time" value={form.open_time} onChange={set("open_time")} required />
            </div>
            <div className="field">
              <label htmlFor="set-close">Closes at</label>
              <input id="set-close" className="input" type="time" value={form.close_time} onChange={set("close_time")} required />
            </div>
          </div>
          <div className="field">
            <label htmlFor="set-address">Address</label>
            <input id="set-address" className="input" maxLength={150} value={form.address} onChange={set("address")} required />
          </div>
          <div className="field">
            <label htmlFor="set-special">Today&apos;s special</label>
            <select id="set-special" className="input" value={form.special} onChange={set("special")}>
              <option value="">No special today</option>
              {menu.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
        </div>

        <div className="card settings-card">
          <div className="settings-card-head">
            <span className="ov-kpi-ic tone-amber"><PiQrCode aria-hidden="true" /></span>
            <div><h3>QR ordering &amp; closed days</h3><p>Control when table QR codes accept live orders.</p></div>
          </div>
          <div className="field">
            <label>Orders from table QR codes</label>
            <div className="seg-row" role="group" aria-label="QR ordering status">
              <button type="button" className={form.ordering === "1" ? "on veg" : undefined} onClick={() => setForm(f => ({ ...f, ordering: "1" }))}>Accept live orders</button>
              <button type="button" className={form.ordering === "0" ? "on nonveg" : undefined} onClick={() => setForm(f => ({ ...f, ordering: "0" }))}>Paused (staff only)</button>
            </div>
          </div>
          <div className="field">
            <label>Outside opening hours</label>
            <div className="seg-row" role="group" aria-label="Outside opening hours">
              <button type="button" className={form.hours_lock === "0" ? "on accent" : undefined} onClick={() => setForm(f => ({ ...f, hours_lock: "0" }))}>Still accept QR</button>
              <button type="button" className={form.hours_lock === "1" ? "on spice" : undefined} onClick={() => setForm(f => ({ ...f, hours_lock: "1" }))}>Refuse QR orders</button>
            </div>
          </div>
          <div className="field">
            <label htmlFor="set-off">Weekly day off</label>
            <select id="set-off" className="input" value={form.weekly_off} onChange={set("weekly_off")}>
              <option value="">Open every day</option>
              {["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map((d, i) => <option key={d} value={String(i)}>{d}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="set-holidays">Holidays (YYYY-MM-DD, comma separated)</label>
            <input id="set-holidays" className="input" maxLength={400} placeholder="2027-01-26, 2027-03-22" value={form.closed_dates} onChange={set("closed_dates")} />
          </div>
          <div className="field-row">
            <div className="field">
              <label htmlFor="set-whatsapp">WhatsApp (digits only)</label>
              <input id="set-whatsapp" className="input" inputMode="numeric" maxLength={15} placeholder="919876543210" value={form.whatsapp} onChange={set("whatsapp")} />
            </div>
            <div className="field">
              <label htmlFor="set-review">Google review link</label>
              <input id="set-review" className="input" type="url" maxLength={300} placeholder="https://g.page/..." value={form.review_url} onChange={set("review_url")} />
            </div>
          </div>

          <div className="settings-card-head" style={{ marginTop: 22 }}>
            <span className="ov-kpi-ic tone-slate"><PiPrinter aria-hidden="true" /></span>
            <div><h3>Kitchen &amp; thermal printer</h3><p>Prep defaults and local LAN ESC/POS printer.</p></div>
          </div>
          <div className="field-row">
            <div className="field">
              <label htmlFor="set-prep">Default prep time (mins)</label>
              <input id="set-prep" className="input" type="number" min="1" max="180" value={form.default_prep_mins} onChange={set("default_prep_mins")} />
            </div>
            <div className="field">
              <label htmlFor="set-tables">Seating capacity (tables)</label>
              <input id="set-tables" className="input" type="number" min="1" max="500" value={form.table_count} onChange={set("table_count")} />
            </div>
          </div>
          <div className="field-row">
            <div className="field">
              <label htmlFor="set-printer-ip">Printer LAN IP (optional)</label>
              <input id="set-printer-ip" className="input" placeholder="192.168.1.50" value={form.printer_host} onChange={set("printer_host")} />
            </div>
            <div className="field">
              <label htmlFor="set-printer-port">Printer port</label>
              <input id="set-printer-port" className="input" type="number" min="1" max="65535" value={form.printer_port} onChange={set("printer_port")} />
            </div>
          </div>
          <small className="hint">Security: only private LAN addresses (192.168.x.x, 10.x.x.x, 172.16–31.x.x) are allowed for ESC/POS printing.</small>
        </div>

        <div className="card settings-card">
          <div className="settings-card-head">
            <span className="ov-kpi-ic tone-emerald"><PiReceipt aria-hidden="true" /></span>
            <div><h3>Billing, GST, currency &amp; receipts</h3><p>Printed automatically on Rule-46 tax invoices.</p></div>
          </div>
          <div className="field-row">
            <div className="field">
              <label htmlFor="set-currency">Store currency</label>
              <select id="set-currency" className="input" value={form.currency} onChange={set("currency")}>
                {CURRENCIES.map(([code, lbl]) => <option key={code} value={code}>{lbl}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="set-prefix">Invoice prefix</label>
              <input id="set-prefix" className="input" maxLength={12} placeholder="e.g. JB" value={form.invoice_prefix} onChange={set("invoice_prefix")} />
            </div>
          </div>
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
              <label>Menu prices</label>
              <div className="seg-row" role="group" aria-label="GST pricing mode">
                <button type="button" className={form.gst_inclusive === "1" ? "on accent" : undefined} onClick={() => setForm(f => ({ ...f, gst_inclusive: "1" }))}>Include GST</button>
                <button type="button" className={form.gst_inclusive === "0" ? "on accent" : undefined} onClick={() => setForm(f => ({ ...f, gst_inclusive: "0" }))}>Add GST on top</button>
              </div>
            </div>
          </div>
          <div className="field-row">
            <div className="field">
              <label htmlFor="set-svc">Service charge (%)</label>
              <input id="set-svc" className="input" type="number" min="0" max="15" step="0.5" value={form.service_charge_pct} onChange={set("service_charge_pct")} />
            </div>
            <div className="field">
              <label htmlFor="set-pack">Packaging fee (takeaway)</label>
              <input id="set-pack" className="input" type="number" min="0" max="1000" step="1" value={form.packaging_fee} onChange={set("packaging_fee")} />
            </div>
          </div>
          {TAX_FIELDS.map(([key, label, hint]) => (
            <div className="field" key={key}>
              <label htmlFor={`set-${key}`}>{label}</label>
              <input id={`set-${key}`} className="input" placeholder={hint} value={form[key]} onChange={set(key)} />
            </div>
          ))}
          <div className="field">
            <label htmlFor="set-footer">Receipt footer note</label>
            <textarea id="set-footer" className="input" rows={2} maxLength={200} placeholder="Thank you for dining with us! Follow @jhatpatbites" value={form.receipt_footer} onChange={set("receipt_footer")} />
          </div>
          <small className="hint">Confirm your GST rate and invoice format with your accountant.</small>
        </div>

        <div className="card settings-card">
          <div className="settings-card-head">
            <span className="ov-kpi-ic tone-rose"><PiShareNetwork aria-hidden="true" /></span>
            <div><h3>Delivery &amp; social links</h3><p>Optional links shown in your footer and contact page.</p></div>
          </div>
          {SOCIAL_FIELDS.map(([key, label, hint]) => (
            <div className="field" key={key}>
              <label htmlFor={`set-${key}`}>{label}</label>
              <input id={`set-${key}`} className="input" placeholder={hint} value={form[key]} onChange={set(key)} />
            </div>
          ))}
          <div className="settings-preview-strip">
            <PiImage aria-hidden="true" />
            <span>Tip: custom logo &amp; hero images are stored safely in <code>/uploads</code> with magic-byte verification.</span>
          </div>
        </div>

        <div className="card settings-card" style={{ gridColumn: "1 / -1" }}>
          <div className="settings-card-head">
            <span className="ov-kpi-ic tone-amber"><PiLightning aria-hidden="true" /></span>
            <div><h3>Smart automation</h3><p>Let the system handle routine daily work automatically in the background.</p></div>
          </div>
          <div className="auto-rules-grid">
            {[
              ["auto_sync_sales", "Auto-sync Daily Sales ledger", "Updates cash, UPI/card & covers automatically whenever an order is paid."],
              ["auto_soldout_zero_stock", "Auto-sold-out on zero stock", "Marks dishes Sold Out automatically when a linked recipe ingredient hits 0."],
              ["auto_expire_coupons", "Auto-pause expired coupons", "Pauses promo codes past their expiry date during hourly background runs."],
              ["auto_reset_soldout", "Auto-restore menu at opening", "Brings yesterday's sold-out dishes back online automatically after opening time."],
            ].map(([key, title, desc]) => (
              <label key={key} className="auto-rule-tile">
                <input
                  type="checkbox"
                  checked={form[key] === "1"}
                  onChange={e => setForm(f => ({ ...f, [key]: e.target.checked ? "1" : "0" }))}
                />
                <span>
                  <strong>{title}</strong>
                  <small>{desc}</small>
                </span>
              </label>
            ))}
          </div>
        </div>

        <div className="studio-sticky-bar">
          <button className="btn" type="submit" disabled={busy}>
            <PiFloppyDisk aria-hidden="true" /> {busy ? "Saving settings…" : "Save settings"}
          </button>
        </div>
      </form>
    </section>
  );
}

export function PasswordForm() {
  const toast = useToast();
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
      const msg = "Password changed. Use the new one next time you log in.";
      setStatus({ type: "ok", text: msg });
      toast.success(msg, "Password updated");
    } catch (err) {
      setStatus({ type: "error", text: err.message });
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card settings-card" onSubmit={save} aria-labelledby="pw-title" style={{ maxWidth: 640 }}>
      <div className="settings-card-head">
        <span className="ov-kpi-ic tone-blue"><PiLock aria-hidden="true" /></span>
        <div><h3 id="pw-title">Change password</h3><p>Minimum 12 characters. Signs out other devices automatically.</p></div>
      </div>
      <Notice status={status} />
      <div className="field">
        <label htmlFor="pw-current">Current password</label>
        <input id="pw-current" className="input" type="password" autoComplete="current-password" value={form.current} onChange={set("current")} required />
      </div>
      <div className="field">
        <label htmlFor="pw-next">New password (12+ chars)</label>
        <input id="pw-next" className="input" type="password" autoComplete="new-password" minLength={12} maxLength={200} value={form.next} onChange={set("next")} required />
      </div>
      <div className="field">
        <label htmlFor="pw-confirm">Repeat new password</label>
        <input id="pw-confirm" className="input" type="password" autoComplete="new-password" minLength={12} maxLength={200} value={form.confirm} onChange={set("confirm")} required />
      </div>
      <button className="btn" type="submit" disabled={busy}>{busy ? "Changing…" : "Change password"}</button>
    </form>
  );
}

export function ActiveDevices() {
  const toast = useToast();
  const [sessions, setSessions] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = () => api("/auth/sessions").then(setSessions).catch(() => setSessions([]));
  useEffect(() => { load(); }, []);

  async function revokeOthers() {
    setBusy(true);
    try {
      await api("/auth/sessions/revoke-others", { method: "POST", body: {} });
      toast.success("All other logged-in devices have been signed out.");
      await load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card settings-card" aria-labelledby="devices-title" style={{ maxWidth: 640 }}>
      <div className="settings-card-head">
        <span className="ov-kpi-ic tone-amber"><PiDevices aria-hidden="true" /></span>
        <div>
          <h3 id="devices-title">Active logged-in devices</h3>
          <p>Review browsers and tablets signed into your account.</p>
        </div>
      </div>
      {!sessions ? (
        <p className="hint">Loading active sessions…</p>
      ) : sessions.length === 0 ? (
        <p className="hint">No active session records found.</p>
      ) : (
        <ul className="devices-list">
          {sessions.map((s, idx) => (
            <li key={s.id || idx} className={s.current ? "is-current" : undefined}>
              <div>
                <strong>{s.current ? "This device (current)" : `Session ${s.id || idx + 1}`}</strong>
                <small>Expires {new Date(s.expiresAt || s.expires_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</small>
              </div>
              <span className={`status-chip ${s.current ? "emerald" : "blue"}`}>{s.current ? "Active now" : "Signed in"}</span>
            </li>
          ))}
        </ul>
      )}
      {sessions && sessions.length > 1 && (
        <button type="button" className="btn ghost small" style={{ marginTop: 12 }} disabled={busy} onClick={revokeOthers}>
          <PiSignOut aria-hidden="true" /> {busy ? "Signing out…" : "Sign out all other devices"}
        </button>
      )}
    </section>
  );
}

export function BackupBox() {
  const toast = useToast();
  const [status, setStatus] = useState({ type: "", text: "" });
  const [busy, setBusy] = useState(false);

  async function download() {
    setBusy(true);
    setStatus({ type: "", text: "" });
    try {
      await downloadFile("/admin/backup", "food-menu-backup.sqlite");
      const msg = "Backup downloaded. Keep it somewhere safe, such as a cloud drive.";
      setStatus({ type: "ok", text: msg });
      toast.success("Backup downloaded.");
    } catch (err) {
      setStatus({ type: "error", text: err.message });
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card settings-card" aria-labelledby="backup-title" style={{ maxWidth: 640 }}>
      <div className="settings-card-head">
        <span className="ov-kpi-ic tone-emerald"><PiDownloadSimple aria-hidden="true" /></span>
        <div><h3 id="backup-title">Database backup</h3><p>Download a full SQLite copy of dishes, orders, stock, and sales.</p></div>
      </div>
      <Notice status={status} />
      <button className="btn ghost" onClick={download} disabled={busy}>{busy ? "Preparing…" : "Download backup"}</button>
    </section>
  );
}
