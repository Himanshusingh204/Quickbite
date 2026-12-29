/** QR and printing: the menu, a counter poster with the menu's QR code, and the table cards. */
import { useEffect, useState } from "react";
import { PiBookOpenText, PiQrCode, PiStorefront } from "react-icons/pi";
import { api } from "../lib/api.js";
import { useApp } from "../store/AppStore.jsx";
import { printOnly } from "./print.js";

const PAGES = [["/menu", "Menu"], ["/contact", "Book a table"], ["/", "Home page"]];

export function PrintHub({ go }) {
  const { settings } = useApp();
  const [path, setPath] = useState("/menu");
  const [code, setCode] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => { api(`/qr?v=2&path=${encodeURIComponent(path)}`).then(c => { setCode(c); setError(""); }).catch(e => setError(e.message)); }, [path]);
  const heading = { "/menu": "Scan for our menu", "/contact": "Scan to book a table", "/": "Scan to visit us online" }[path];
  return (
    <section className="hub">
      <article className="hub-card">
        <PiBookOpenText aria-hidden="true" />
        <h2>Printed menu</h2>
        <p>Your dishes by section, with your shop name and logo. Choose photos, columns and page breaks on the next screen.</p>
        <a className="btn" href="/print-menu" target="_blank" rel="noreferrer">Open menu to print</a>
      </article>
      <article className="hub-card">
        <PiQrCode aria-hidden="true" />
        <h2>Table QR cards</h2>
        <p>One card for each table. Guests scan it and order from their seat.</p>
        <button type="button" className="btn" onClick={() => go("tables")}>Manage tables and print</button>
      </article>
      <article className="hub-card wide">
        <div>
          <PiStorefront aria-hidden="true" />
          <h2>Counter poster</h2>
          <p>A poster with a QR code for your window or counter.</p>
          <label className="field"><span>The code opens</span>
            <select className="input" value={path} onChange={e => setPath(e.target.value)}>{PAGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          </label>
          {error && <p className="notice bad" role="alert">{error}</p>}
          <div className="row-actions">
            <button type="button" className="btn" disabled={!code} onClick={() => printOnly(document.getElementById("poster"))}>Print poster</button>
            {code && <a className="btn ghost" href={code.qr} download="qr-code.png">Download code</a>}
          </div>
        </div>
        <div className="poster" id="poster">
          <img className="poster-logo" src={settings.logo_url || "/brand/mark.png"} alt="" />
          <h3>{settings.name}</h3>
          <p>{heading}</p>
          {code && <img className="poster-qr" src={code.qr} alt={`QR code for ${code.url}`} />}
          <small>{code?.url}</small>
        </div>
      </article>
    </section>
  );
}
