/** Accessible modal showing a scannable QR code for the menu or a specific dish (generated safely by /api/qr). */
import { useEffect, useState } from "react";
import { PiX, PiDownloadSimple, PiCopy, PiCheck } from "react-icons/pi";
import { api } from "../lib/api.js";

export function QrModal({ path = "/menu", title = "Menu QR Code", onClose }) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    api(`/qr?v=2&path=${encodeURIComponent(path)}`)
      .then(setData)
      .catch(e => setErr(e.message));
  }, [path]);

  useEffect(() => {
    const onKey = e => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const copy = async () => {
    if (!data?.url) return;
    try { await navigator.clipboard.writeText(data.url); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* ignore */ }
  };

  return (
    <div className="qr-modal-backdrop" role="presentation" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="qr-modal" role="dialog" aria-modal="true" aria-label={title}>
        <button type="button" className="qr-modal-close" onClick={onClose} aria-label="Close QR dialog"><PiX /></button>
        <h2>{title}</h2>
        <p>Scan with any phone camera to open this page instantly.</p>
        {err && <p className="notice bad">{err}</p>}
        {!err && !data && <div className="qr-wait skeleton" aria-busy="true" />}
        {data && (
          <>
            <img src={data.qr} alt={`QR code for ${title}`} width="240" height="240" />
            <code className="qr-url">{data.url}</code>
            <div className="qr-modal-actions">
              <a className="btn marigold small" href={data.qr} download={`${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`}>
                <PiDownloadSimple aria-hidden="true" /> Download PNG
              </a>
              <button type="button" className="btn ghost small" onClick={copy}>
                {copied ? <PiCheck aria-hidden="true" /> : <PiCopy aria-hidden="true" />} {copied ? "Copied" : "Copy link"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
