/**
 * ConfirmModal.jsx — accessible frosted-glass modal for confirmations and structured prompts,
 * replacing jarring browser window.confirm / window.prompt calls across the admin dashboard.
 */
import { useEffect, useState } from "react";
import { PiX, PiWarningCircle } from "react-icons/pi";

export function ConfirmModal({ open, title, message, confirmLabel = "Confirm", cancelLabel = "Cancel", danger = false, onConfirm, onCancel }) {
  useEffect(() => {
    if (!open) return;
    const onKey = e => { if (e.key === "Escape") onCancel(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onCancel]);

  if (!open) return null;
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="cm-title" onClick={onCancel}>
      <div className="glass-modal card" onClick={e => e.stopPropagation()}>
        <div className="gm-head">
          <div className="gm-title-row">
            {danger && <span className="gm-ic danger"><PiWarningCircle aria-hidden="true" /></span>}
            <h3 id="cm-title">{title}</h3>
          </div>
          <button type="button" className="topbar-icon-btn" onClick={onCancel} aria-label="Close"><PiX /></button>
        </div>
        {message && <p className="gm-msg">{message}</p>}
        <div className="gm-actions">
          <button type="button" className="btn ghost small" onClick={onCancel}>{cancelLabel}</button>
          <button type="button" className={`btn small${danger ? " danger" : ""}`} onClick={onConfirm} autoFocus>{confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}

/**
 * FormModal — glass modal collecting 1–3 structured fields (e.g. Discount, Cancel reason, B2B GSTIN, Split pay).
 * fields: [{ key, label, type?, placeholder?, options?, required?, min?, max?, step? }]
 */
export function FormModal({ open, title, subtitle, fields = [], initial = {}, submitLabel = "Save", danger = false, onSubmit, onCancel }) {
  const [values, setValues] = useState(initial);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (open) { setValues(initial); setErr(""); }
  }, [open, initial]);

  useEffect(() => {
    if (!open) return;
    const onKey = e => { if (e.key === "Escape") onCancel(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onCancel]);

  if (!open) return null;

  const submit = e => {
    e.preventDefault();
    const res = onSubmit(values);
    if (res && typeof res === "string") setErr(res);
  };

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="fm-title" onClick={onCancel}>
      <form className="glass-modal card" onSubmit={submit} onClick={e => e.stopPropagation()}>
        <div className="gm-head">
          <div>
            <h3 id="fm-title">{title}</h3>
            {subtitle && <p className="gm-sub">{subtitle}</p>}
          </div>
          <button type="button" className="topbar-icon-btn" onClick={onCancel} aria-label="Close"><PiX /></button>
        </div>
        {err && <p className="notice bad" role="alert">{err}</p>}
        <div className="gm-fields">
          {fields.map(f => (
            <div className="field" key={f.key}>
              <label htmlFor={`fm-${f.key}`}>{f.label}</label>
              {f.type === "select" ? (
                <select
                  id={`fm-${f.key}`}
                  className="input"
                  value={values[f.key] ?? ""}
                  onChange={e => setValues(v => ({ ...v, [f.key]: e.target.value }))}
                  required={f.required}
                >
                  {f.options.map(([val, lbl]) => <option key={val} value={val}>{lbl}</option>)}
                </select>
              ) : f.type === "textarea" ? (
                <textarea
                  id={`fm-${f.key}`}
                  className="input"
                  rows={3}
                  placeholder={f.placeholder}
                  maxLength={f.maxLength}
                  value={values[f.key] ?? ""}
                  onChange={e => setValues(v => ({ ...v, [f.key]: e.target.value }))}
                  required={f.required}
                />
              ) : f.type === "checkbox" ? (
                <label className="check">
                  <input
                    id={`fm-${f.key}`}
                    type="checkbox"
                    checked={Boolean(values[f.key])}
                    onChange={e => setValues(v => ({ ...v, [f.key]: e.target.checked }))}
                  />{" "}{f.placeholder || f.label}
                </label>
              ) : (
                <input
                  id={`fm-${f.key}`}
                  className="input"
                  type={f.type || "text"}
                  placeholder={f.placeholder}
                  min={f.min}
                  max={f.max}
                  step={f.step}
                  maxLength={f.maxLength}
                  value={values[f.key] ?? ""}
                  onChange={e => setValues(v => ({ ...v, [f.key]: e.target.value }))}
                  required={f.required}
                  autoFocus={fields[0]?.key === f.key}
                />
              )}
            </div>
          ))}
        </div>
        <div className="gm-actions">
          <button type="button" className="btn ghost small" onClick={onCancel}>Cancel</button>
          <button type="submit" className={`btn small${danger ? " danger" : ""}`}>{submitLabel}</button>
        </div>
      </form>
    </div>
  );
}
