/** Get the app: install from the browser, download a shortcut, or download any installer the owner has added. */
import { useEffect, useState, useSyncExternalStore } from "react";
import { PiAppleLogo, PiWindowsLogo, PiLinuxLogo, PiAndroidLogo, PiDeviceMobile, PiDownloadSimple, PiCheckCircle, PiAppWindow, PiQrCode, PiPrinter, PiMonitor, PiBellRinging, PiReceipt, PiWarningCircle } from "react-icons/pi";
import { api, API_URL } from "../lib/api.js";
import { install, installOffer, subscribeInstall } from "../lib/install.js";
import { Link } from "../lib/router.jsx";
import { useApp } from "../store/AppStore.jsx";

const esc = v => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
/** A one-line web page that opens the dashboard. Browsers block .url and .desktop downloads, but not this. */
const shortcutPage = (name, url) => `<!doctype html><meta charset="utf-8"><title>${esc(name)}</title><meta http-equiv="refresh" content="0; url=${esc(url)}"><a href="${esc(url)}">Open ${esc(name)}</a>\n`;
const COMPUTERS = ["windows", "mac", "linux"];

const DEVICES = [
  { id: "windows", label: "Windows", Icon: PiWindowsLogo, files: /\.(exe|msi)$/i, steps: ["Open this page in Edge or Chrome.", "Press Install app, or use the browser menu and choose Install.", "It opens in its own window and can be pinned to the taskbar."] },
  { id: "mac", label: "Mac", Icon: PiAppleLogo, files: /\.dmg$/i, steps: ["Open this page in Chrome or Edge. In Safari, choose File, then Add to Dock.", "Press Install app.", "Find it in your Applications and keep it in the Dock."] },
  { id: "linux", label: "Linux", Icon: PiLinuxLogo, files: /\.(appimage|deb)$/i, steps: ["Open this page in Chrome or Chromium.", "Press Install app.", "It appears in your application menu."] },
  { id: "android", label: "Android", Icon: PiAndroidLogo, files: /\.apk$/i, steps: ["Open this page in Chrome on your phone.", "Press Install app, or open the menu and choose Add to Home screen.", "Open it from your home screen like any app."] },
  { id: "ios", label: "iPhone", Icon: PiDeviceMobile, files: /(?!)/, steps: ["Open this page in Safari.", "Tap the Share button.", "Choose Add to Home Screen, then Add."] },
];

function detect() {
  const ua = navigator.userAgent.toLowerCase();
  if (/iphone|ipad|ipod/.test(ua)) return "ios";
  if (ua.includes("android")) return "android";
  if (ua.includes("mac")) return "mac";
  return ua.includes("linux") ? "linux" : "windows";
}

/** What to do when the browser gives us no install button of our own (Firefox, Safari, or already installed). */
function byHand(wanted) {
  const ua = navigator.userAgent;
  if (wanted !== detect()) return `Open this page on the ${DEVICES.find(d => d.id === wanted).label} device, then press Install app there.`;
  if (window.matchMedia("(display-mode: standalone)").matches) return "You are already using the installed app.";
  if (wanted === "ios") return "Tap the Share button, then Add to Home Screen.";
  if (/firefox/i.test(ua)) return wanted === "android" ? "Open the Firefox menu, then tap Install or Add to Home screen." : "Firefox cannot install it from here. Use the desktop shortcut, or open this page in Chrome or Edge.";
  if (wanted === "mac" && !/chrome|chromium|edg/i.test(ua)) return "In Safari, choose File, then Add to Dock.";
  return "Open the browser menu and choose Install or Add to Home screen. If you installed it before, open it from your apps.";
}

export default function Download() {
  const { settings } = useApp();
  const [selected, setSelected] = useState(detect);
  const [files, setFiles] = useState([]);
  const [code, setCode] = useState(null);
  const [done, setDone] = useState("");
  const [got, setGot] = useState(""); // the same, for the tiles further down
  const offer = useSyncExternalStore(subscribeInstall, installOffer);
  // browsers only install from a trusted secure address (or localhost); a home-made certificate is refused
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return setBlocked(true);
    if (import.meta.env.PROD) navigator.serviceWorker.register("/sw.js").catch(() => setBlocked(true));
  }, []);
  const device = DEVICES.find(d => d.id === selected);
  const getApp = async () => {
    if (!offer || selected !== detect()) return setDone(byHand(selected));
    if (await install()) setDone("Installed. Look for it with your other apps.");
  };
  const own = files.filter(f => device.files.test(f.name));

  useEffect(() => {
    api("/downloads").then(list => setFiles(Array.isArray(list) ? list : [])).catch(() => setFiles([]));
    // A code that says "localhost" would not open on a phone, so it is not shown
    api("/qr?v=2&path=/menu").then(c => { if (!/\/\/(localhost|127\.)/.test(c.url)) setCode(c); }).catch(() => {});
  }, []);

  const shortcut = say => {
    const name = `${settings.name.replace(/[^\p{L}\p{N} _-]/gu, "") || "Restaurant"} dashboard.html`;
    const body = shortcutPage(settings.name, `${window.location.origin}/admin`);
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([body], { type: "text/html" }));
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    say(`${name} is in your downloads. Move it to your desktop.`);
  };

  return (
    <div className="get">
      <section className="get-hero">
        <div className="wrap get-hero-grid">
          <div className="get-say">
            <h1>Your restaurant, on every screen</h1>
            <p>Install {settings.name} on the counter computer and the phones you already use.</p>
            <div className="get-actions">
              {offer
                ? <button type="button" className="btn marigold" onClick={async () => { if (await install()) setDone("Installed. Look for it with your other apps."); }}><PiAppWindow aria-hidden="true" /> Install app</button>
                : <a className="btn marigold" href="#devices"><PiDownloadSimple aria-hidden="true" /> Get the app</a>}
              <Link className="btn ghost" to="/admin">Open dashboard</Link>
            </div>
          </div>
          <div className="get-shots">
            <img className="get-desk" src="/screens/desktop.jpg" width="1280" height="800" alt="The dashboard's dish list on a computer" />
            <img className="get-phone" src="/screens/phone.jpg" width="390" height="780" alt="The menu on a phone" />
          </div>
        </div>
      </section>

      <section className="wrap pad" id="devices" aria-labelledby="get-title">
        <h2 id="get-title">Choose your device</h2>
        {blocked && <p className="get-blocked" role="note"><PiWarningCircle aria-hidden="true" /> <span>This address is not trusted by your browser, so <b>Install app</b> is switched off here. It works on the computer running the shop at <b>localhost</b>, and on any device once the site is hosted online. The downloads below work now.</span></p>}
        <div className="get-tabs" role="tablist" aria-label="Device">
          {DEVICES.map(({ id, label, Icon }) => (
            <button type="button" key={id} role="tab" aria-selected={selected === id} onClick={() => { setSelected(id); setDone(""); }}><Icon aria-hidden="true" /> {label}</button>
          ))}
        </div>
        <div className="get-panel" role="tabpanel" key={selected}>
          <ol>{device.steps.map(step => <li key={step}>{step}</li>)}</ol>
          <div className="get-files">
            <button type="button" className="btn" onClick={getApp}><PiAppWindow aria-hidden="true" /> Install app</button>
            {own.map(f => (
              <a key={f.name} className="btn" href={`${API_URL.replace(/\/api$/, "")}/downloads/${encodeURIComponent(f.name)}`} download onClick={() => setDone(`Downloading ${f.name}.`)}>
                <PiDownloadSimple aria-hidden="true" /> {f.name} ({f.mb} MB)
              </a>
            ))}
            {COMPUTERS.includes(selected) && <button type="button" className="btn ghost" onClick={() => shortcut(setDone)}><PiDownloadSimple aria-hidden="true" /> Download desktop shortcut</button>}
            <p className="get-done" role="status">{done && <><PiCheckCircle aria-hidden="true" /> {done}</>}</p>
          </div>
        </div>
      </section>

      <section className="wrap pad get-now" aria-labelledby="get-now-title">
        <h2 id="get-now-title">Ready to use right now</h2>
        <div className="get-bento">
          <article className="get-tile is-big">
            <PiQrCode aria-hidden="true" />
            <h3>Menu QR code</h3>
            <p>Stick it on the window or the counter. Guests scan it and see the menu.</p>
            {code
              ? <><img src={code.qr} alt="QR code that opens the menu" width="180" height="180" /><a className="btn marigold" href={code.qr} download="menu-qr.png" onClick={() => setGot("menu-qr.png is in your downloads.")}><PiDownloadSimple aria-hidden="true" /> Download QR image</a></>
              : <Link className="btn marigold" to="/menu">Open the menu</Link>}
          </article>
          <article className="get-tile">
            <PiPrinter aria-hidden="true" />
            <h3>Printed menu or PDF</h3>
            <p>Your dishes and prices, laid out for paper. Choose Save as PDF to keep a copy.</p>
            <Link className="btn" to="/print-menu">Open printable menu</Link>
          </article>
          <article className="get-tile">
            <PiMonitor aria-hidden="true" />
            <h3>Dashboard shortcut</h3>
            <p>One file for the counter computer. Double-click it to open the dashboard.</p>
            <button type="button" className="btn" onClick={() => shortcut(setGot)}><PiDownloadSimple aria-hidden="true" /> Download shortcut</button>
          </article>
        </div>
        <p className="get-done" role="status">{got && <><PiCheckCircle aria-hidden="true" /> {got}</>}</p>
      </section>

      <section className="get-why">
        <div className="wrap get-why-grid">
          <img src="/screens/phone.jpg" width="390" height="780" alt="The menu as a guest sees it on a phone" loading="lazy" />
          <ul>
            <li><PiQrCode aria-hidden="true" /><h3>Scan and order</h3><p>Each table has its own code. The order goes straight to the kitchen board.</p></li>
            <li><PiBellRinging aria-hidden="true" /><h3>Live kitchen board</h3><p>New orders and table calls appear with a sound, on any screen you sign in on.</p></li>
            <li><PiReceipt aria-hidden="true" /><h3>Bills and receipts</h3><p>Print kitchen tickets and bills. Guests keep a receipt on their phone.</p></li>
          </ul>
        </div>
      </section>
    </div>
  );
}
